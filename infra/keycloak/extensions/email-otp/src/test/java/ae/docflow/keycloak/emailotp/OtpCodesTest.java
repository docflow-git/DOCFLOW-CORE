package ae.docflow.keycloak.emailotp;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OtpCodesTest {

    static final String EMAIL = "Alice@Example.com";
    static final long T0 = 1_000_000;

    /** In-memory stand-in for the login session's auth notes. */
    static final class MapNotes implements OtpCodes.Notes {
        final Map<String, String> map = new HashMap<>();

        public String get(String k) {
            return map.get(k);
        }

        public void set(String k, String v) {
            map.put(k, v);
        }

        public void remove(String k) {
            map.remove(k);
        }
    }

    MapNotes notes;
    OtpCodes codes;

    @BeforeEach
    void setUp() {
        notes = new MapNotes();
        codes = new OtpCodes();
    }

    static String wrong(String code) {
        return code.equals("000000") ? "111111" : "000000";
    }

    @Test
    void issuesSixDigitCode() {
        for (int i = 0; i < 200; i++) {
            String code = codes.issue(new MapNotes(), EMAIL, T0);
            assertTrue(code.matches("\\d{6}"), code);
        }
    }

    @Test
    void correctCodeIsAcceptedOnceAndClearsState() {
        String code = codes.issue(notes, EMAIL, T0);
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(notes, EMAIL, code, T0 + 5));
        assertTrue(notes.map.isEmpty(), "all code state is removed after success: " + notes.map);
        assertEquals(OtpCodes.Result.NO_CODE, OtpCodes.verify(notes, EMAIL, code, T0 + 6), "a code works once");
    }

    @Test
    void acceptsSpacesAndDashesAndEmailCase() {
        String code = codes.issue(notes, EMAIL, T0);
        String typed = code.substring(0, 3) + " - " + code.substring(3);
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(notes, "alice@example.COM", typed, T0));
    }

    @Test
    void wrongCodeIsRejectedAndCounted() {
        String code = codes.issue(notes, EMAIL, T0);
        assertEquals(OtpCodes.Result.WRONG, OtpCodes.verify(notes, EMAIL, wrong(code), T0));
        assertEquals(4, OtpCodes.attemptsLeft(notes));
        assertEquals(OtpCodes.Result.WRONG, OtpCodes.verify(notes, EMAIL, "abc", T0));
        assertEquals(3, OtpCodes.attemptsLeft(notes));
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(notes, EMAIL, code, T0), "right code still works after a wrong one");
    }

    @Test
    void expiredCodeIsRejected() {
        String code = codes.issue(notes, EMAIL, T0);
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(copy(notes), EMAIL, code, T0 + OtpCodes.TTL_SECONDS), "valid at exactly 10 minutes");
        assertEquals(OtpCodes.Result.EXPIRED, OtpCodes.verify(notes, EMAIL, code, T0 + OtpCodes.TTL_SECONDS + 1));
        assertEquals(OtpCodes.Result.NO_CODE, OtpCodes.verify(notes, EMAIL, code, T0 + OtpCodes.TTL_SECONDS + 2), "expired code is dropped");
    }

    @Test
    void fiveWrongAttemptsDropTheCode() {
        String code = codes.issue(notes, EMAIL, T0);
        for (int i = 1; i < OtpCodes.MAX_ATTEMPTS; i++) {
            assertEquals(OtpCodes.Result.WRONG, OtpCodes.verify(notes, EMAIL, wrong(code), T0 + i));
        }
        assertEquals(OtpCodes.Result.LOCKED, OtpCodes.verify(notes, EMAIL, wrong(code), T0 + 10));
        assertEquals(OtpCodes.Result.NO_CODE, OtpCodes.verify(notes, EMAIL, code, T0 + 11), "even the right code fails: a new one is required");
        assertNull(notes.get(OtpCodes.HASH));

        String next = codes.issue(notes, EMAIL, T0 + 120);
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(notes, EMAIL, next, T0 + 121), "a new code works");
    }

    @Test
    void resendCooldownIsSixtySeconds() {
        assertEquals(0, OtpCodes.resendWaitSeconds(notes, T0), "first code can be sent at once");
        codes.issue(notes, EMAIL, T0);
        assertEquals(60, OtpCodes.resendWaitSeconds(notes, T0));
        assertEquals(1, OtpCodes.resendWaitSeconds(notes, T0 + 59));
        assertEquals(0, OtpCodes.resendWaitSeconds(notes, T0 + 60));
    }

    @Test
    void cooldownSurvivesTooManyAttempts() {
        String code = codes.issue(notes, EMAIL, T0);
        for (int i = 0; i < OtpCodes.MAX_ATTEMPTS; i++) OtpCodes.verify(notes, EMAIL, wrong(code), T0 + 1);
        assertTrue(OtpCodes.resendWaitSeconds(notes, T0 + 2) > 0, "locking the code must not reset the resend cooldown");
    }

    @Test
    void newCodeReplacesOldOne() {
        String first = codes.issue(notes, EMAIL, T0);
        String second = codes.issue(notes, EMAIL, T0 + 60);
        if (!first.equals(second)) {
            assertEquals(OtpCodes.Result.WRONG, OtpCodes.verify(notes, EMAIL, first, T0 + 61));
        }
        assertEquals(OtpCodes.Result.VALID, OtpCodes.verify(notes, EMAIL, second, T0 + 62));
    }

    @Test
    void codeIsBoundToTheAddressItWasSentTo() {
        String code = codes.issue(notes, EMAIL, T0);
        assertEquals(OtpCodes.Result.NO_CODE, OtpCodes.verify(notes, "other@example.com", code, T0));
        assertFalse(OtpCodes.hasActiveCode(notes, "other@example.com", T0));
        assertTrue(OtpCodes.hasActiveCode(notes, EMAIL, T0));
    }

    @Test
    void codeIsNeverStoredInPlainText() {
        for (int i = 0; i < 50; i++) {
            MapNotes n = new MapNotes();
            String code = codes.issue(n, EMAIL, T0);
            for (Map.Entry<String, String> e : n.map.entrySet()) {
                if (e.getKey().equals(OtpCodes.EXPIRES_AT) || e.getKey().equals(OtpCodes.SENT_AT)) continue; // numbers derived from time only
                assertFalse(e.getValue().contains(code), e.getKey() + " contains the code");
            }
            String hash = n.get(OtpCodes.HASH);
            assertNotNull(hash);
            assertEquals(44, hash.length(), "base64 of a 32-byte SHA-256");
            assertEquals(OtpCodes.hash(n.get(OtpCodes.SALT), code), hash);
        }
    }

    @Test
    void sameCodeGetsDifferentHashes() {
        MapNotes a = new MapNotes();
        MapNotes b = new MapNotes();
        a.set(OtpCodes.SALT, "AAAAAAAAAAAAAAAAAAAAAA==");
        b.set(OtpCodes.SALT, "AQEBAQEBAQEBAQEBAQEBAQ==");
        assertFalse(OtpCodes.hash(a.get(OtpCodes.SALT), "123456").equals(OtpCodes.hash(b.get(OtpCodes.SALT), "123456")), "salted");
    }

    private static MapNotes copy(MapNotes n) {
        MapNotes c = new MapNotes();
        c.map.putAll(n.map);
        return c;
    }
}
