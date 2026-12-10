package ae.docflow.keycloak.emailotp;

import java.util.HashMap;
import java.util.Map;

/**
 * At most {@value #MAX_FAILURES} wrong codes per user in a {@value #WINDOW_SECONDS}-second window, across login sessions
 * and resends. Without it, 5 tries per code plus a new code every minute would allow about 7,200 guesses a day.
 *
 * <p>The count is kept in Keycloak's single-use object store (shared by every node, expires by itself), never on the
 * user and never with the code. The window starts at the first wrong code.
 */
public final class DailyFailureLimit {

    public static final int MAX_FAILURES = 20;
    public static final long WINDOW_SECONDS = 24 * 3600;

    static final String COUNT = "count";
    static final String WINDOW_START = "windowStart";

    /** The parts of SingleUseObjectProvider this needs. */
    public interface Store {
        Map<String, String> get(String key);

        void put(String key, long lifespanSeconds, Map<String, String> notes);

        void remove(String key);
    }

    private final Store store;

    public DailyFailureLimit(Store store) {
        this.store = store;
    }

    public static String key(String realmId, String userId) {
        return "docflow-email-otp-failures:" + realmId + ":" + userId;
    }

    /** True when this user may not try or request codes until the window ends. */
    public boolean isBlocked(String key, long nowSeconds) {
        return count(key, nowSeconds) >= MAX_FAILURES;
    }

    /** Counts one wrong code. Returns the new count. */
    public int recordFailure(String key, long nowSeconds) {
        Map<String, String> current = store.get(key);
        long start = nowSeconds;
        int count = 0;
        if (current != null && inWindow(current, nowSeconds)) {
            start = parse(current.get(WINDOW_START));
            count = (int) parse(current.get(COUNT));
        }
        count++;
        Map<String, String> next = new HashMap<>();
        next.put(WINDOW_START, Long.toString(start));
        next.put(COUNT, Integer.toString(count));
        // Keep it until the window ends (at least one second).
        store.put(key, Math.max(1, start + WINDOW_SECONDS - nowSeconds), next);
        return count;
    }

    /** Called after a correct code. */
    public void reset(String key) {
        store.remove(key);
    }

    int count(String key, long nowSeconds) {
        Map<String, String> current = store.get(key);
        if (current == null || !inWindow(current, nowSeconds)) return 0;
        return (int) parse(current.get(COUNT));
    }

    private static boolean inWindow(Map<String, String> notes, long nowSeconds) {
        return nowSeconds < parse(notes.get(WINDOW_START)) + WINDOW_SECONDS;
    }

    private static long parse(String v) {
        if (v == null) return 0;
        try {
            return Long.parseLong(v);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
