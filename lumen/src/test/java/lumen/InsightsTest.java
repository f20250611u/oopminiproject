package lumen;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

// INSIGHTS TESTS: Checks weekly scores, correlations, and balance areas.
class InsightsTest {
    // SUSTAINABLE PACE: Checks risk bands and missing sleep data.
    @Test
    void scoresSustainablePace() {
        assertTrue(Insights.sustainablePace(0, 7, 2, 7).startsWith("Low"));
        assertTrue(Insights.sustainablePace(6, 7, 2, 7).startsWith("Medium"));
        assertTrue(Insights.sustainablePace(12, 7, 2, 7).startsWith("High"));
        assertTrue(Insights.sustainablePace(0, 0, 0, 0).contains("Add sleep check-ins"));
    }

    // ECO SCORE: Averages tags and gives a weekly suggestion.
    @Test
    void summarizesEcoTags() {
        assertTrue(Insights.ecoSummary(Arrays.asList(1, 3)).contains("2.0/3"));
        assertTrue(Insights.ecoSummary(new ArrayList<Integer>()).contains("No eco entries"));
    }

    // CORRELATION: Requires seven pairs and describes positive correlation.
    @Test
    void describesSleepMoodCorrelation() {
        assertTrue(Insights.sleepMoodCorrelation(
                Arrays.asList(1d, 2d, 3d, 4d, 5d, 6d, 7d),
                Arrays.asList(1d, 2d, 3d, 4d, 5d, 6d, 7d)).contains("better mood"));
        assertTrue(Insights.sleepMoodCorrelation(
                Arrays.asList(1d, 2d, 3d), Arrays.asList(1d, 2d, 3d)).contains("at least 7 days"));
    }

    // BALANCE WHEEL: Returns all areas and clamps their scores to zero through ten.
    @Test
    void scoresEightBalanceAreas() {
        HashMap<String, Integer> counts = new HashMap<>();
        counts.put("Health", 12);
        counts.put("Finance", -2);
        HashMap<String, Integer> scores = Insights.balanceWheel(counts);
        assertEquals(8, scores.size());
        assertEquals(10, scores.get("Health"));
        assertEquals(0, scores.get("Finance"));
        assertEquals(0, scores.get("Career"));
    }

    @SuppressWarnings("unchecked")
    @Test
    void summarizesPersistedModuleDataAndEmptyModules() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Insights.AnalyticsData data = new Insights.AnalyticsData(
                List.of(
                        new Insights.BudgetValue(new BigDecimal("1000"), "USD", "Income", "Salary", "monthly pay",
                                today.minusDays(2).toString()),
                        new Insights.BudgetValue(new BigDecimal("125"), "USD", "Expense", "Trips", "saving for a trip",
                                today.minusDays(1).toString()),
                        new Insights.BudgetValue(new BigDecimal("50"), "EUR", "Income", "Work", "pay",
                                today.minusDays(20).toString())
                ),
                List.of(
                        new Insights.CaptureValue("Task", "Finish report", "", today.toString(), true),
                        new Insights.CaptureValue("Task", "Book trip", "today - medium priority",
                                today.minusDays(10).toString(), false),
                        new Insights.CaptureValue("Note", "Trip ideas", "places", today.toString(), false),
                        new Insights.CaptureValue("Habit", "Stretch", "daily", today.toString(), false)
                ),
                List.of(
                        new Insights.HealthValue(today, 8, 4),
                        new Insights.HealthValue(today.minusDays(8), 6, 3)
                ),
                List.of(
                        new Insights.EcoValue(today, "Meal", "Lunch", 3),
                        new Insights.EcoValue(today.minusDays(8), "Purchase", "Bottle", 1)
                ));

        Map<String, Object> summary = Insights.analyze(data, today);
        Map<?, ?> budget = (Map<?, ?>) summary.get("budget");
        Map<?, ?> usd = ((List<Map<?, ?>>) budget.get("currencies")).stream()
                .filter(row -> row.get("currency").equals("USD")).findFirst().orElseThrow();
        assertEquals(new BigDecimal("1000"), usd.get("income"));
        assertEquals(new BigDecimal("125"), usd.get("expenses"));
        assertEquals(new BigDecimal("875"), usd.get("savings"));
        assertEquals(today.minusDays(2).toString(),
                ((Map<?, ?>) ((List<?>) budget.get("entries")).get(0)).get("date"));
        assertTrue(((List<Map<?, ?>>) budget.get("keywords")).stream()
                .anyMatch(row -> row.get("name").equals("trip") && row.get("expenses").equals(new BigDecimal("125"))));

        Map<?, ?> notes = (Map<?, ?>) summary.get("notes");
        assertEquals(1, notes.get("total"));
        assertEquals(1, notes.get("thisWeek"));
        Map<?, ?> health = (Map<?, ?>) summary.get("health");
        assertEquals(1, ((Map<?, ?>) health.get("last7Days")).get("count"));
        assertEquals(1, ((Map<?, ?>) health.get("previous7Days")).get("count"));
        Map<?, ?> meals = (Map<?, ?>) summary.get("meals");
        assertEquals(1, meals.get("total"));
        assertEquals(1, meals.get("thisWeek"));
        assertEquals("2026-11-30",
                ((Map<?, ?>) ((List<?>) meals.get("perWeek")).get(0)).get("week"));

        Map<?, ?> tasks = (Map<?, ?>) summary.get("tasks");
        assertEquals(2, tasks.get("total"));
        assertEquals(1, tasks.get("completed"));
        assertEquals(1, tasks.get("pending"));
        assertEquals(1, tasks.get("overdue"));
        assertEquals(50.0, tasks.get("completionPercent"));
        List<?> taskEntries = (List<?>) tasks.get("entries");
        assertEquals("completed", ((Map<?, ?>) taskEntries.get(0)).get("status"));
        assertEquals("overdue", ((Map<?, ?>) taskEntries.get(1)).get("status"));
        assertEquals(today.minusDays(10).toString(), ((Map<?, ?>) taskEntries.get(1)).get("date"));
        Map<?, ?> eco = (Map<?, ?>) summary.get("ecologicalFootprint");
        assertEquals(1, ((Map<?, ?>) eco.get("thisWeek")).get("count"));
        assertEquals(1, ((Map<?, ?>) eco.get("lastWeek")).get("count"));
        assertEquals("No data yet", ((Map<?, ?>) summary.get("goals")).get("status"));
        assertEquals("No data yet", ((Map<?, ?>) ((List<?>) ((Map<?, ?>) summary.get("habits")).get("habits"))
                .get(0)).get("status"));

        Map<String, Object> empty = Insights.analyze(
                new Insights.AnalyticsData(List.of(), List.of(), List.of(), List.of()), today);
        assertTrue(((List<?>) ((Map<?, ?>) empty.get("budget")).get("currencies")).isEmpty());
        assertEquals(0, ((Map<?, ?>) empty.get("tasks")).get("total"));
        assertEquals(0, ((Map<?, ?>) empty.get("notes")).get("total"));
        assertEquals("No data yet", ((Map<?, ?>) empty.get("habits")).get("status"));
    }

    @SuppressWarnings("unchecked")
    @Test
    void analyzesSavedMealTypesGoalProgressAndHabitCheckIns() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Insights.AnalyticsData data = new Insights.AnalyticsData(List.of(), List.of(
                new Insights.CaptureValue("Meal", "Oatmeal", "mealType=Breakfast; date=" + today, today.toString(), false),
                new Insights.CaptureValue("Meal", "Salad", "mealType=Lunch; date=" + today, today.toString(), false),
                new Insights.CaptureValue("Goal", "Read more", "progress=35; updated=" + today, today.toString(), false),
                new Insights.CaptureValue("Habit", "Stretch", "cadence=daily", "2026-11-28", false),
                new Insights.CaptureValue("Habit check-in", "Stretch", "date=2026-11-30", today.toString(), false),
                new Insights.CaptureValue("Habit check-in", "Stretch", "date=" + today, today.toString(), false)
        ), List.of(), List.of());

        Map<String, Object> summary = Insights.analyze(data, today);
        Map<?, ?> meals = (Map<?, ?>) summary.get("meals");
        assertEquals(2, meals.get("total"));
        assertEquals(2, ((List<?>) meals.get("perMealType")).size());
        Map<?, ?> goal = (Map<?, ?>) ((List<?>) ((Map<?, ?>) summary.get("goals")).get("goals")).get(0);
        assertEquals(35.0, goal.get("progressPercent"));
        assertEquals(today.toString(), goal.get("updatedAt"));
        Map<?, ?> habit = (Map<?, ?>) ((List<?>) ((Map<?, ?>) summary.get("habits")).get("habits")).get(0);
        assertEquals(2, habit.get("streak"));
        assertEquals(50.0, habit.get("completionRate"));
    }

    @SuppressWarnings("unchecked")
    @Test
    void assessesModulesAndBuildsDataDrivenSummary() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Insights.AnalyticsData data = new Insights.AnalyticsData(
                List.of(
                        new Insights.BudgetValue(new BigDecimal("1000"), "USD", "Income", "Trips", "trip fund",
                                today.toString()),
                        new Insights.BudgetValue(new BigDecimal("700"), "USD", "Expense", "Dining", "dining out",
                                today.toString())
                ),
                List.of(
                        new Insights.CaptureValue("Task", "Finished task", "", today.toString(), true),
                        new Insights.CaptureValue("Task", "Overdue task", "today", today.minusDays(10).toString(), false),
                        new Insights.CaptureValue("Note", "Old journal", "", today.minusDays(10).toString(), false),
                        new Insights.CaptureValue("Habit", "Stretch", "daily", today.toString(), false)
                ),
                List.of(
                        new Insights.HealthValue(today, 5, 2),
                        new Insights.HealthValue(today.minusDays(8), 8, 4)
                ),
                List.of(
                        new Insights.EcoValue(today, "Meal", "Lunch", 1),
                        new Insights.EcoValue(today.minusDays(8), "Purchase", "Bottle", 3)
                ));

        Map<String, Object> assessment = InsightsService.assess(Insights.analyze(data, today), today);
        List<Map<?, ?>> modules = (List<Map<?, ?>>) assessment.get("modules");
        assertEquals("Needs attention", status(modules, "Budget"));
        assertEquals("Needs attention", status(modules, "Tasks"));
        assertEquals("Needs attention", status(modules, "Health"));
        assertEquals("Good", status(modules, "Meals"));
        assertEquals("Needs attention", status(modules, "Notes"));
        assertEquals("Needs attention", status(modules, "Ecological Footprint"));
        assertEquals("No data", status(modules, "Goals"));
        assertEquals("No data", status(modules, "Habits"));
        assertTrue(((List<String>) assessment.get("summary")).size() >= 3);
        assertTrue(((List<String>) assessment.get("summary")).size() <= 5);
        assertTrue(((List<String>) assessment.get("strengths")).stream().anyMatch(value -> value.contains("Meal")));
        List<Map<?, ?>> areas = (List<Map<?, ?>>) assessment.get("areasToImprove");
        assertTrue(areas.stream().anyMatch(value -> value.get("module").equals("Tasks") &&
                ((String) value.get("suggestion")).contains("overdue")));
        assertTrue(areas.stream().anyMatch(value -> value.get("module").equals("Health") &&
                ((String) value.get("suggestion")).contains("sleep dropped")));
    }

    @SuppressWarnings("unchecked")
    @Test
    void marksEmptyModulesAsNoDataWithoutInventingMetrics() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Map<String, Object> data = Insights.analyze(
                new Insights.AnalyticsData(List.of(), List.of(), List.of(), List.of()), today);
        Map<String, Object> assessment = InsightsService.assess(data, today);
        List<Map<?, ?>> modules = (List<Map<?, ?>>) assessment.get("modules");
        assertEquals(8, modules.size());
        assertTrue(modules.stream().allMatch(module -> module.get("status").equals("No data")));
        assertEquals(4, ((List<?>) assessment.get("summary")).size());
        assertTrue(((List<?>) assessment.get("strengths")).isEmpty());
    }

    @SuppressWarnings("unchecked")
    @Test
    void summarizesExpenseOnlyBudgetsAndRecentNotesAccurately() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Insights.AnalyticsData data = new Insights.AnalyticsData(
                List.of(new Insights.BudgetValue(new BigDecimal("25"), "USD", "Expense", "Dining", "",
                        today.toString())),
                List.of(new Insights.CaptureValue("Note", "Journal", "", today.toString(), false)),
                List.of(), List.of());
        Map<String, Object> assessment = InsightsService.assess(Insights.analyze(data, today), today);
        List<String> summary = (List<String>) assessment.get("summary");
        assertTrue(summary.stream().anyMatch(value -> value.contains("recorded income was USD 0.0")));
        assertEquals("Good", status((List<Map<?, ?>>) assessment.get("modules"), "Notes"));
    }

    private String status(List<Map<?, ?>> modules, String name) {
        return modules.stream().filter(module -> name.equals(module.get("name")))
                .map(module -> (String) module.get("status")).findFirst().orElseThrow();
    }
}