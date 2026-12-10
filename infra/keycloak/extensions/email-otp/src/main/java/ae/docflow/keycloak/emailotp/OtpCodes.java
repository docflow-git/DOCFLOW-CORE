package ae.docflow.keycloak.emailotp;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * The email code itself, with no Keycloak types so it can be unit tested.
 *
 * <p>State lives in {@link Notes} (the Keycloak login session's auth notes in production). The code is never stored:
 * only a random salt and SHA-256(salt || code). Rules:
 * <ul>
 *   <li>6 digits, valid {@value #TTL_SECONDS} seconds;</li>
 *   <li>{@value #MAX_ATTEMPTS} wrong tries, then the code is dropped and a new one is required;</li>
 *   <li>a new code at most once every {@value #RESEND_COOLDOWN_SECONDS} seconds.</li>
 * </ul>
 */
public final class OtpCodes {

    public static final int CODE_LENGTH = 6;
    public static final long TTL_SECONDS = 10 * 60;
    public static final int MAX_ATTEMPTS = 5;
    public static final long RESEND_COOLDOWN_SECONDS = 60;

    static final String HASH = "docflow.otp.hash";
    static final String SALT = "docflow.otp.salt";
    static final String EXPIRES_AT = "docflow.otp.expiresAt";
    static final String ATTEMPTS = "docflow.otp.attempts";
    static final String SENT_AT = "docflow.otp.sentAt";
    /** The address the current code was sent to. A code is only valid for that address. */
    static final String SENT_TO = "docflow.otp.sentTo";

    /** Where the state is kept. Production: AuthenticationSessionModel auth notes. */
    public interface Notes {
        String get(String key);

        void set(String key, String value);

        void remove(String key);
    }

    public enum Result {
        /** Correct code. All code state is cleared. */
        VALID,
        /** Wrong code, more tries left. */
        WRONG,
        /** Wrong code and that was the last try: the code is dropped, a new one is needed. */
        LOCKED,
        /** The code is older than {@link #TTL_SECONDS}. */
        EXPIRED,
        /** No usable code (never sent, already used, dropped after too many tries, or sent to another address). */
        NO_CODE
    }

    private final SecureRandom random;

    public OtpCodes() {
        this(new SecureRandom());
    }

    OtpCodes(SecureRandom random) {
        this.random = random;
    }

    /** Seconds until a new code may be sent; 0 when allowed now. */
    public static long resendWaitSeconds(Notes notes, long nowSeconds) {
        String sentAt = notes.get(SENT_AT);
        if (sentAt == null) return 0;
        long wait = parseLong(sentAt) + RESEND_COOLDOWN_SECONDS - nowSeconds;
        return Math.max(0, wait);
    }

    /** True when a code was sent to {@code email} and can still be tried (not used, not dropped, not expired). */
    public static boolean hasActiveCode(Notes notes, String email, long nowSeconds) {
        return notes.get(HASH) != null
                && sameEmail(notes.get(SENT_TO), email)
                && nowSeconds <= parseLong(notes.get(EXPIRES_AT));
    }

    /**
     * Creates a new code for {@code email} and stores only its hash. Returns the code so the caller can email it; the
     * caller must not keep it. Ignores the cooldown: check {@link #resendWaitSeconds} first where it applies.
     */
    public String issue(Notes notes, String email, long nowSeconds) {
        String code = String.format("%0" + CODE_LENGTH + "d", random.nextInt(1_000_000));
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        String saltB64 = Base64.getEncoder().encodeToString(salt);

        notes.set(SALT, saltB64);
        notes.set(HASH, hash(saltB64, code));
        notes.set(EXPIRES_AT, Long.toString(nowSeconds + TTL_SECONDS));
        notes.set(ATTEMPTS, "0");
        notes.set(SENT_AT, Long.toString(nowSeconds));
        notes.set(SENT_TO, normalizeEmail(email));
        return code;
    }

    /** Checks {@code input} against the stored code for {@code email}. */
    public static Result verify(Notes notes, String email, String input, long nowSeconds) {
        String storedHash = notes.get(HASH);
        String salt = notes.get(SALT);
        if (storedHash == null || salt == null || !sameEmail(notes.get(SENT_TO), email)) return Result.NO_CODE;
        if (nowSeconds > parseLong(notes.get(EXPIRES_AT))) {
            clearCode(notes);
            return Result.EXPIRED;
        }

        String cleaned = input == null ? "" : input.replaceAll("[\\s-]", "");
        boolean matches = cleaned.matches("\\d{" + CODE_LENGTH + "}")
                && MessageDigest.isEqual(
                        storedHash.getBytes(StandardCharsets.US_ASCII),
                        hash(salt, cleaned).getBytes(StandardCharsets.US_ASCII));
        if (matches) {
            clearAll(notes);
            return Result.VALID;
        }

        int attempts = (int) parseLong(notes.get(ATTEMPTS)) + 1;
        if (attempts >= MAX_ATTEMPTS) {
            clearCode(notes);
            return Result.LOCKED;
        }
        notes.set(ATTEMPTS, Integer.toString(attempts));
        return Result.WRONG;
    }

    /** Tries left on the current code (0 when there is none). */
    public static int attemptsLeft(Notes notes) {
        if (notes.get(HASH) == null) return 0;
        return MAX_ATTEMPTS - (int) parseLong(notes.get(ATTEMPTS));
    }

    /** Drops the code but keeps the send time, so the resend cooldown still applies. */
    static void clearCode(Notes notes) {
        notes.remove(HASH);
        notes.remove(SALT);
        notes.remove(EXPIRES_AT);
        notes.remove(ATTEMPTS);
    }

    static void clearAll(Notes notes) {
        clearCode(notes);
        notes.remove(SENT_AT);
        notes.remove(SENT_TO);
    }

    static String hash(String saltB64, String code) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            sha.update(Base64.getDecoder().decode(saltB64));
            sha.update(code.getBytes(StandardCharsets.US_ASCII));
            return Base64.getEncoder().encodeToString(sha.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private static boolean sameEmail(String a, String b) {
        return a != null && b != null && normalizeEmail(a).equals(normalizeEmail(b));
    }

    private static long parseLong(String v) {
        if (v == null) return 0;
        try {
            return Long.parseLong(v);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
