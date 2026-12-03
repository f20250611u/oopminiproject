package lumen;

import java.math.BigDecimal;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.fail;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

// DATABASE TESTS: Checks account storage, passwords, and user-owned rows.
class DatabaseTest {
    @TempDir
    Path tempDir;

    private Database database;
    private Path file;

    // TEST SETUP: Creates a fresh database for each test.
    @BeforeEach
    void setUp() throws SQLException {
        file = tempDir.resolve("lumen.db");
        database = new Database(file);
    }

    // PASSWORDS: Confirms account passwords are salted and verified.
    @Test
    void storesSaltedPasswordAndAuthenticates() throws SQLException, DuplicateAccountException {
        String userId = database.createUser("alice", "alice@example.test", "password1");
        assertEquals(userId, database.authenticate("ALICE@EXAMPLE.TEST", "password1"));
        assertTrue(database.authenticate("alice@example.test", "incorrect") == null);
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + file);
             var statement = connection.createStatement();
             var result = statement.executeQuery("SELECT passwordHash, salt FROM users WHERE id = '" + userId + "'")) {
            assertTrue(result.next());
            assertFalse(result.getString("passwordHash").equals("password1"));
            assertTrue(result.getString("salt").length() >= 20);
        }
    }

    // ACCOUNTS: Rejects usernames that differ only by letter case.
    @Test
    void rejectsDuplicateUsernamesRegardlessOfCase() throws SQLException, DuplicateAccountException {
        database.createUser("Alice", "alice@example.test", "password1");
        try {
            database.createUser("alice", "other@example.test", "password2");
            fail("Expected the duplicate username to be rejected.");
        } catch (DuplicateAccountException expected) {
            assertTrue(expected.getMessage().contains("already in use"));
        }
    }

    // PASSWORDS: Changes the password only when the old password is correct.
    @Test
    void changesPasswordOnlyWhenOldPasswordMatches() throws SQLException, DuplicateAccountException {
        String userId = database.createUser("alice", "alice@example.test", "password1");
        assertFalse(database.changePassword(userId, "wrongpass", "password2"));
        assertTrue(database.changePassword(userId, "password1", "password2"));
        assertTrue(database.authenticate("alice@example.test", "password1") == null);
        assertEquals(userId, database.authenticate("alice@example.test", "password2"));
    }

    // OWNERSHIP: Keeps each account's saved captures private.
    @Test
    void associatesEveryCaptureWithItsOwner() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        String otherId = database.createUser("bob", "bob@example.test", "password2");
        Item item = new Task("Call mom", "tomorrow", Priority.HIGH);
        database.saveCapture(ownerId, item, "Task", "tomorrow - high priority");
        database.saveCapture(otherId, new Task("Private task", "", Priority.LOW), "Task", "low priority");
        assertEquals(1, database.listCaptures(ownerId).size());
        assertEquals("Call mom", database.listCaptures(ownerId).get(0).getTitle());
        assertEquals(1, database.listCaptures(otherId).size());
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + file);
             var statement = connection.prepareStatement("SELECT user_id FROM captures WHERE id = ?")) {
            statement.setString(1, item.getId());
            try (var result = statement.executeQuery()) {
                assertTrue(result.next());
                assertEquals(ownerId, result.getString("user_id"));
            }
        }
    }

    // INSIGHTS: Loads only the signed-in user's weekly history and task state.
    @Test
    void storesAndScopesWeeklyInsightEntries() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        String otherId = database.createUser("bob", "bob@example.test", "password2");
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        for (int day = 0; day < 7; day++) {
            database.saveDailyCheckIn(ownerId, today.minusDays(day).toString(), 7 + day % 2, 3 + day % 2, day == 0);
        }
        database.saveEcoEntry(ownerId, today.toString(), "Meal", "local produce", 3);
        HashMap<String, Integer> counts = new HashMap<>();
        counts.put("Health", 12);
        database.saveBalanceCounts(ownerId, today.toString(), counts);
        database.addBudgetEntry(ownerId, new Expense("Rent", new BigDecimal("900"), "Housing",
                "USD", "monthly rent", "Expense", today.toString()));
        Task task = new Task("Call mom", "", Priority.MEDIUM);
        database.saveCapture(ownerId, task, "Task", "medium priority");

        Insights.WeeklyData data = database.weeklyInsights(ownerId);
        Map<?, ?> summary = Insights.analyze(database.loadInsightsData(ownerId), today);
        Map<String, Object> dashboard = new InsightsService(database).dashboard(ownerId, today);
        assertEquals(1, data.getOpenTasks());
        assertEquals(7, data.getSleepDays());
        assertEquals(1, data.getRestDays());
        assertEquals(1, data.getEcoTags().size());
        assertEquals(12, data.getBalanceCounts().get("Health"));
        assertEquals(0, database.weeklyInsights(otherId).getSleepDays());
        assertEquals(1, ((List<?>) ((Map<?, ?>) summary.get("budget")).get("currencies")).size());
        assertEquals(today.toString(), ((Map<?, ?>) ((List<?>) ((Map<?, ?>) summary.get("budget"))
                .get("entries")).get(0)).get("date"));
        assertEquals(7, ((Map<?, ?>) ((Map<?, ?>) summary.get("health")).get("last7Days")).get("count"));
        assertEquals(1, ((Map<?, ?>) summary.get("tasks")).get("total"));
        assertEquals(8, ((List<?>) ((Map<?, ?>) dashboard.get("summaryAndAreasToImprove")).get("modules")).size());
        assertTrue(((List<?>) ((Map<?, ?>) dashboard.get("summaryAndAreasToImprove")).get("summary")).size() >= 3);
        assertEquals(0, ((Map<?, ?>) Insights.analyze(database.loadInsightsData(otherId), today)
                .get("tasks")).get("total"));
        assertTrue(database.completeCapture(ownerId, task.getId()));
        assertEquals(0, database.weeklyInsights(ownerId).getOpenTasks());
    }

    @Test
    void editsSoftDeletesRestoresAndErasesOwnedRecords() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        String otherId = database.createUser("bob", "bob@example.test", "password2");
        String date = LocalDate.now(ZoneOffset.UTC).toString();
        Task task = new Task("Call mom", "", Priority.MEDIUM);
        database.saveCapture(ownerId, task, "Task", "medium priority");
        database.saveDailyCheckIn(ownerId, date, 7, 4, true);
        database.saveEcoEntry(ownerId, date, "Meal", "local food", 2);
        database.saveBalanceCounts(ownerId, date, new HashMap<>(Map.of("Health", 3)));

        assertEquals(4, database.listRecords(ownerId, false).size());
        assertTrue(database.listRecords(otherId, false).isEmpty());
        assertFalse(database.listCaptures(ownerId).get(0).getCreatedAt().isEmpty());
        assertTrue(database.updateRecord(ownerId, "capture", task.getId(),
                Map.of("title", "Call family", "details", "tomorrow")));
        assertEquals("Call family", database.listCaptures(ownerId).get(0).getTitle());
        assertTrue(database.updateRecord(ownerId, "daily", date,
                Map.of("date", date, "sleep", "8", "mood", "5", "restDay", "false")));
        assertTrue(database.updateRecord(ownerId, "balance", date,
                Map.of("date", date, "Health", "4", "Career", "0", "Finance", "0", "Relationships", "0",
                        "Growth", "0", "Fun", "0", "Environment", "0", "Rest", "0")));

        assertTrue(database.changeRecordState(ownerId, "capture", task.getId(), "delete"));
        assertEquals(0, database.listCaptures(ownerId).size());
        assertEquals(1, database.listRecords(ownerId, true).size());
        assertTrue(database.changeRecordState(ownerId, "capture", task.getId(), "restore"));
        assertEquals(1, database.listCaptures(ownerId).size());

        assertTrue(database.changeRecordState(ownerId, "eco",
                String.valueOf(database.listRecords(ownerId, false).stream()
                        .filter(record -> record.get("kind").equals("eco")).findFirst().get().get("id")), "delete"));
        assertEquals(1, database.listRecords(ownerId, true).size());
        assertTrue(database.changeRecordState(ownerId, "eco",
                String.valueOf(database.listRecords(ownerId, true).get(0).get("id")), "erase"));
        assertTrue(database.listRecords(ownerId, true).isEmpty());
    }

    @Test
    void savesEditsAndDeletesBudgetEntries() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        Expense entry = new Expense("Rent", new BigDecimal("1250.50"), "Housing",
                "AED", "monthly rent", "Expense", "2026-12-01");
        database.addBudgetEntry(ownerId, entry);
        Database.BudgetRecord saved = database.listBudgetEntries(ownerId).get(0);
        Map<String, Object> record = database.listRecords(ownerId, false).get(0);
        assertEquals("budget", record.get("kind"));
        assertEquals(saved.getId(), record.get("id"));
        assertEquals("Housing", record.get("category"));
        assertEquals("1250.50", record.get("amount"));
        assertEquals("AED", record.get("currency"));
        assertEquals("2026-12-01", record.get("date"));
        assertEquals(new BigDecimal("1250.50"), saved.getAmount());
        assertEquals("AED", saved.getCurrency());
        assertEquals("monthly rent", saved.getDescription());
        assertEquals("Expense", saved.getType());
        assertEquals("Housing", saved.getCategory());
        assertEquals("2026-12-01", saved.getDate());

        assertTrue(database.updateBudgetEntry(ownerId, saved.getId(),
                new Expense("Pay", new BigDecimal("3000"), "Salary", "USD",
                        "monthly pay", "Income", "2026-12-02")));
        assertEquals("USD", database.listBudgetEntries(ownerId).get(0).getCurrency());
        assertTrue(database.deleteBudgetEntry(ownerId, saved.getId()));
        assertTrue(database.listBudgetEntries(ownerId).isEmpty());
    }

    @Test
    void persistsBuddiesSharedProgressRoomsFocusSessionsAndNudgesPerUser() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        String otherId = database.createUser("bob", "bob@example.test", "password2");
        LocalDate today = LocalDate.now();
        Buddy buddy = new Buddy("Taylor", "active", today);
        database.saveBuddy(ownerId, buddy);
        assertTrue(database.updateBuddy(ownerId, buddy.getId(), "Taylor Lee", "pending"));
        assertEquals("pending", database.listBuddies(ownerId).get(0).get("status"));
        assertTrue(database.updateBuddy(ownerId, buddy.getId(), "Taylor", "active"));
        Habit habit = new Habit("Stretch", "daily");
        database.saveCapture(ownerId, habit, "Habit", "cadence=daily");

        assertTrue(database.saveSharedGoal(ownerId, buddy.getId(), habit.getId()));
        assertTrue(database.updatePartnerProgress(ownerId,
                String.valueOf(database.listSharedGoals(ownerId).get(0).get("id")), 45));
        assertEquals(45, database.listSharedGoals(ownerId).get(0).get("partnerProgress"));
        assertEquals(0, database.listBuddies(otherId).size());
        assertFalse(database.saveSharedGoal(otherId, buddy.getId(), habit.getId()));

        database.saveFocusRoom(ownerId, "Quiet corner", 30, 7, List.of(buddy.getId()));
        Map<String, Object> room = database.getFocusRoom(ownerId);
        assertEquals("Quiet corner", room.get("roomName"));
        assertEquals(30, room.get("focusMinutes"));
        assertEquals(7, room.get("breakMinutes"));
        assertEquals(true, room.get("configured"));
        assertEquals(List.of(buddy.getId()), room.get("memberIds"));

        Task task = new Task("Write draft", "", Priority.MEDIUM);
        database.saveCapture(ownerId, task, "Task", "medium priority");
        assertTrue(database.addFocusSession(ownerId, 30, task.getId(), task.getTitle(), today));
        assertEquals(1, database.listFocusSessions(ownerId, true, today).size());
        Map<?, ?> focus = (Map<?, ?>) Insights.analyze(database.loadInsightsData(ownerId), today).get("focus");
        assertEquals(30, focus.get("totalMinutes"));
        assertEquals(1, focus.get("totalSessions"));
        assertEquals(1, focus.get("thisWeekSessions"));
        Map<?, ?> dailyFocus = (Map<?, ?>) ((List<?>) focus.get("daily")).get(0);
        assertEquals(today.toString(), dailyFocus.get("date"));
        assertEquals(30, dailyFocus.get("minutes"));

        assertTrue(database.sendNudge(ownerId, buddy.getId(), buddy.getName(), "Time to focus?"));
        database.createStaleGoalNudges(ownerId, today.plusDays(3));
        database.createStaleGoalNudges(ownerId, today.plusDays(3));
        assertEquals(2, database.listNudges(ownerId, false, today).size());
        assertEquals(0, database.listNudges(otherId, false, today).size());
        List<Map<String, Object>> records = database.listRecords(ownerId, false);
        assertTrue(records.stream().anyMatch(record -> record.get("kind").equals("buddy")));
        assertTrue(records.stream().anyMatch(record -> record.get("kind").equals("shared_goal")));
        assertTrue(records.stream().anyMatch(record -> record.get("kind").equals("focus")));
        assertTrue(records.stream().anyMatch(record -> record.get("kind").equals("nudge")));
        String focusId = String.valueOf(database.listFocusSessions(ownerId, false, today).get(0).get("id"));
        assertTrue(database.changeRecordState(ownerId, "focus", focusId, "delete"));
        assertEquals(1, database.listRecords(ownerId, true).stream()
                .filter(record -> record.get("kind").equals("focus")).count());
        assertTrue(database.changeRecordState(ownerId, "focus", focusId, "restore"));
        assertTrue(database.changeRecordState(ownerId, "buddy", buddy.getId(), "delete"));
        assertTrue(database.listBuddies(ownerId).isEmpty());
        assertTrue(database.changeRecordState(ownerId, "buddy", buddy.getId(), "restore"));
    }

    @Test
    void validatesBuddyNamesAndStatuses() {
        assertThrows(IllegalArgumentException.class, () -> new Buddy("  ", "active", LocalDate.now()));
        assertThrows(IllegalArgumentException.class, () -> new Buddy("Taylor", "away", LocalDate.now()));
        assertEquals("Jordan", new Buddy(" Jordan ", "PENDING", LocalDate.now()).getName());
        assertEquals("pending", new Buddy("Jordan", "PENDING", LocalDate.now()).getStatus());
    }

    @Test
    void persistsDailySuggestionFeedback() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        LocalDate today = LocalDate.now();

        database.saveSuggestionFeedback(ownerId, today, "quick", "accepted");
        database.saveSuggestionFeedback(ownerId, today, "outdoor", "dismissed");
        assertEquals(Set.of("quick", "outdoor"), database.listHandledSuggestions(ownerId, today));
        assertEquals(1, database.suggestionFeedbackStats(ownerId).get("accepted"));
        assertEquals(1, database.suggestionFeedbackStats(ownerId).get("dismissed"));
    }

    @Test
    void migratesLegacyBudgetEntriesWithDefaults() throws Exception {
        String ownerId = database.createUser("alice", "alice@example.test", "password1");
        try (var connection = DriverManager.getConnection("jdbc:sqlite:" + file);
             var statement = connection.createStatement()) {
            statement.execute("DROP TABLE budget_entries");
            statement.execute("CREATE TABLE budget_entries(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,amount TEXT NOT NULL)");
            statement.execute("INSERT INTO budget_entries(id,user_id,amount) VALUES('legacy-1','" +
                    ownerId + "','42.5')");
        }

        Database migrated = new Database(file);
        Database.BudgetRecord legacy = migrated.listBudgetEntries(ownerId).get(0);
        assertEquals("AED", legacy.getCurrency());
        assertEquals("", legacy.getDescription());
        assertEquals("Expense", legacy.getType());
        assertEquals("Other", legacy.getCategory());
        assertFalse(legacy.getDate().isEmpty());
    }
}