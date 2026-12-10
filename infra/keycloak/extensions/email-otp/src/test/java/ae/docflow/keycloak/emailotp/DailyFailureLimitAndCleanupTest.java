package ae.docflow.keycloak.emailotp;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class DailyFailureLimitAndCleanupTest {

    static final class MapStore implements DailyFailureLimit.Store {
        final Map<String, Map<String, String>> map = new HashMap<>();
        long lastLifespan;

        public Map<String, String> get(String key) {
            return map.get(key);
        }

        public void put(String key, long lifespanSeconds, Map<String, String> notes) {
            lastLifespan = lifespanSeconds;
            map.put(key, notes);
        }

        public void remove(String key) {
            map.remove(key);
        }
    }

    static final long T0 = 5_000_000;
    static final String KEY = DailyFailureLimit.key("realm", "user");

    @Test
    void blocksAfterTwentyWrongCodesInADay() {
        MapStore store = new MapStore();
        DailyFailureLimit limit = new DailyFailureLimit(store);
        for (int i = 0; i < DailyFailureLimit.MAX_FAILURES - 1; i++) {
            limit.recordFailure(KEY, T0 + i * 60); // the first failure (T0) starts the window
            assertFalse(limit.isBlocked(KEY, T0 + i * 60), "after " + (i + 1));
        }
        assertEquals(20, limit.recordFailure(KEY, T0 + 3600));
        assertTrue(limit.isBlocked(KEY, T0 + 3600));
        assertTrue(limit.isBlocked(KEY, T0 + DailyFailureLimit.WINDOW_SECONDS - 1));
        assertFalse(limit.isBlocked(KEY, T0 + DailyFailureLimit.WINDOW_SECONDS), "window ends 24h after the first failure");
    }

    @Test
    void storeEntryExpiresWithTheWindow() {
        MapStore store = new MapStore();
        DailyFailureLimit limit = new DailyFailureLimit(store);
        limit.recordFailure(KEY, T0);
        assertEquals(DailyFailureLimit.WINDOW_SECONDS, store.lastLifespan);
        limit.recordFailure(KEY, T0 + 1000);
        assertEquals(DailyFailureLimit.WINDOW_SECONDS - 1000, store.lastLifespan, "the window is not extended by later failures");
    }

    @Test
    void resetClearsTheCount() {
        MapStore store = new MapStore();
        DailyFailureLimit limit = new DailyFailureLimit(store);
        for (int i = 0; i < 20; i++) limit.recordFailure(KEY, T0);
        limit.reset(KEY);
        assertFalse(limit.isBlocked(KEY, T0));
    }

    @Test
    void storeNeverHoldsTheCode() {
        MapStore store = new MapStore();
        new DailyFailureLimit(store).recordFailure(KEY, T0);
        assertEquals(Map.of("count", "1", "windowStart", Long.toString(T0)), store.map.get(KEY));
    }

    // ---- cleanup -------------------------------------------------------------------------------------------------

    static final long H = 3_600_000L;
    static final long NOW = 100 * 24 * H;

    @Test
    void signupUnverifiedIsDeletedAfter24h() {
        assertFalse(CleanupPolicy.shouldDelete(NOW - 23 * H, NOW, false, false, false));
        assertTrue(CleanupPolicy.shouldDelete(NOW - 24 * H, NOW, false, false, false));
    }

    @Test
    void coreInviteWaitingForPasswordGets72h() {
        assertFalse(CleanupPolicy.shouldDelete(NOW - 48 * H, NOW, false, false, true));
        assertFalse(CleanupPolicy.shouldDelete(NOW - 71 * H, NOW, false, false, true));
        assertTrue(CleanupPolicy.shouldDelete(NOW - 72 * H, NOW, false, false, true));
    }

    @Test
    void verifiedServiceAccountsAndUnknownAgeAreKept() {
        assertFalse(CleanupPolicy.shouldDelete(NOW - 1000 * H, NOW, true, false, false));
        assertFalse(CleanupPolicy.shouldDelete(NOW - 1000 * H, NOW, false, true, false));
        assertFalse(CleanupPolicy.shouldDelete(null, NOW, false, false, false));
    }
}
