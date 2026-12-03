package lumen;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SuggestionServiceTest {
    private final SuggestionService service = new SuggestionService();
    private final LocalDate today = LocalDate.of(2026, 12, 3);

    @Test
    void reportsTheNextGapAndSkipsGapsShorterThanFifteenMinutes() {
        List<Database.CaptureRecord> captures = List.of(
                event("08:00", 30),
                event("08:40", 30),
                event("09:10", 15));

        Map<String, Object> result = service.suggest(captures, today.atTime(8, 0), Set.of());

        Map<?, ?> gap = (Map<?, ?>) result.get("gap");
        assertEquals("09:25", gap.get("start"));
        assertEquals(755, gap.get("minutes"));
        assertFalse((Boolean) gap.get("current"));
    }

    @Test
    void suggestsPlannedOutdoorActivityForLongGapsAndHonorsDismissals() {
        Database.CaptureRecord walk = new Database.CaptureRecord(
                "walk", "HealthEntry", "Morning walk", "", false, today + "T07:00:00Z");
        List<Database.CaptureRecord> captures = List.of(walk, event("10:30", 30));

        Map<String, Object> result = service.suggest(captures, today.atTime(10, 0), Set.of());
        List<?> suggestions = (List<?>) result.get("suggestions");
        assertTrue(suggestions.stream().anyMatch(value ->
                ((Map<?, ?>) value).get("id").equals("outdoor")));
        assertTrue(((String) ((Map<?, ?>) suggestions.get(0)).get("reason")).contains("Gap: 30 min"));

        Map<String, Object> dismissed = service.suggest(captures, today.atTime(10, 0), Set.of("outdoor"));
        assertFalse(((List<?>) dismissed.get("suggestions")).stream().anyMatch(value ->
                ((Map<?, ?>) value).get("id").equals("outdoor")));
    }

    @Test
    void suggestionsUseCalendarDataWithoutWeatherFields() {
        Map<String, Object> result = service.suggest(List.of(), today.atTime(10, 0), Set.of());
        List<?> suggestions = (List<?>) result.get("suggestions");

        assertTrue(suggestions.stream().anyMatch(value ->
                ((Map<?, ?>) value).get("id").equals("focus")));
        assertFalse(suggestions.stream().anyMatch(value ->
                ((Map<?, ?>) value).get("id").equals("indoor")));
        assertEquals(Set.of("gap", "suggestions"), result.keySet());
    }

    @Test
    void createsShortGapSuggestions() {
        List<Database.CaptureRecord> captures = List.of(event("10:30", 30));
        Map<String, Object> result = service.suggest(captures, today.atTime(10, 0), Set.of());

        assertEquals(30, ((Map<?, ?>) result.get("gap")).get("minutes"));
        assertTrue(((List<?>) result.get("suggestions")).stream().anyMatch(value ->
                ((Map<?, ?>) value).get("id").equals("quick")));
    }

    @Test
    void suggestsSavedMealPlansNearMealTime() {
        Database.CaptureRecord plannedTask = new Database.CaptureRecord(
                "task", "Task", "Prep lunch", "", false, today + "T07:00:00Z");

        Map<String, Object> result = service.suggest(List.of(plannedTask), today.atTime(12, 0), Set.of());
        List<?> suggestions = (List<?>) result.get("suggestions");

        Map<?, ?> meal = suggestions.stream().map(value -> (Map<?, ?>) value)
                .filter(value -> value.get("id").equals("meal")).findFirst().orElseThrow();
        assertTrue(((String) meal.get("title")).contains("Prep lunch"));
        assertTrue(((String) meal.get("reason")).contains("Gap:"));
    }

    private Database.CaptureRecord event(String time, int duration) {
        return new Database.CaptureRecord("event-" + time, "Event", "Event",
                "when=" + today + "T" + time + "; duration=" + duration, false,
                LocalDateTime.of(today, java.time.LocalTime.MIDNIGHT).toString());
    }
}
