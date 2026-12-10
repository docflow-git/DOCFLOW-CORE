package ae.docflow.keycloak.emailotp;

/**
 * Which never-verified accounts the daily cleanup deletes. No Keycloak types, so it can be unit tested.
 *
 * <ul>
 *   <li>Self-registered: deleted {@value #SIGNUP_GRACE_HOURS} hours after creation. Stops someone from holding another
 *       person's email address by registering it and never verifying.</li>
 *   <li>Created by Core's deprecated CRM invite (POST /v1/internal/users/invite): pending UPDATE_PASSWORD and no
 *       password yet. Deleted {@value #INVITE_GRACE_HOURS} hours after creation, when the emailed set-password link
 *       (72 hours) has expired and the account can no longer be used.</li>
 * </ul>
 */
public final class CleanupPolicy {

    public static final long SIGNUP_GRACE_HOURS = 24;
    public static final long INVITE_GRACE_HOURS = 72;

    private CleanupPolicy() {
    }

    /**
     * @param createdAtMillis   user creation time; null when unknown (never deleted)
     * @param emailVerified     the user's email_verified
     * @param serviceAccount    a client's service account user (never deleted)
     * @param pendingCoreInvite UPDATE_PASSWORD pending and no password credential (Core CRM invite)
     */
    public static boolean shouldDelete(Long createdAtMillis, long nowMillis, boolean emailVerified, boolean serviceAccount,
                                       boolean pendingCoreInvite) {
        if (emailVerified || serviceAccount || createdAtMillis == null) return false;
        long graceHours = pendingCoreInvite ? INVITE_GRACE_HOURS : SIGNUP_GRACE_HOURS;
        return nowMillis - createdAtMillis >= graceHours * 3_600_000L;
    }
}
