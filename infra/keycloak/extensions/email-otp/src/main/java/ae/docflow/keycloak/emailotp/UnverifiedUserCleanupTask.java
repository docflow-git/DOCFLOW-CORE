package ae.docflow.keycloak.emailotp;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jboss.logging.Logger;
import org.keycloak.common.util.Time;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.RealmModel;
import org.keycloak.models.RequiredActionProviderModel;
import org.keycloak.models.UserManager;
import org.keycloak.models.UserModel;
import org.keycloak.models.credential.PasswordCredentialModel;
import org.keycloak.services.scheduled.ClusterAwareScheduledTaskRunner;
import org.keycloak.timer.ScheduledTask;
import org.keycloak.timer.TimerProvider;

/**
 * Daily: deletes accounts whose email was never verified (rules in {@link CleanupPolicy}).
 *
 * <p>Runs inside Keycloak, only in realms where the VERIFY_EMAIL_OTP required action is enabled (today: docflow, not
 * docflow-admin). The cluster-aware runner makes sure only one node runs it per interval.
 *
 * <p>Env (optional): DOCFLOW_OTP_CLEANUP_INTERVAL_MINUTES (default 1440), DOCFLOW_OTP_CLEANUP_INITIAL_DELAY_SECONDS
 * (default 600).
 */
public class UnverifiedUserCleanupTask implements ScheduledTask {

    public static final String TASK_NAME = "docflow-unverified-user-cleanup";
    private static final Logger LOG = Logger.getLogger(UnverifiedUserCleanupTask.class);
    private static final int PAGE = 200;

    static void schedule(KeycloakSessionFactory factory) {
        long intervalMillis = envLong("DOCFLOW_OTP_CLEANUP_INTERVAL_MINUTES", 24 * 60) * 60_000L;
        long initialDelayMillis = envLong("DOCFLOW_OTP_CLEANUP_INITIAL_DELAY_SECONDS", 600) * 1000L;
        try (KeycloakSession session = factory.create()) {
            TimerProvider timer = session.getProvider(TimerProvider.class);
            timer.schedule(new ClusterAwareScheduledTaskRunner(factory, new UnverifiedUserCleanupTask(), intervalMillis),
                    initialDelayMillis, intervalMillis);
        }
        LOG.infof("Unverified user cleanup scheduled: first run in %d s, then every %d min", initialDelayMillis / 1000, intervalMillis / 60_000);
    }

    @Override
    public String getTaskName() {
        return TASK_NAME;
    }

    @Override
    public void run(KeycloakSession session) {
        long now = Time.currentTimeMillis();
        List<RealmModel> realms = session.realms().getRealmsStream().filter(UnverifiedUserCleanupTask::enabledIn).toList();
        for (RealmModel realm : realms) {
            session.getContext().setRealm(realm); // user queries need the session bound to the realm
            int deleted = cleanRealm(session, realm, now);
            if (deleted > 0) LOG.infof("Realm %s: deleted %d never-verified accounts", realm.getName(), deleted);
        }
    }

    private static boolean enabledIn(RealmModel realm) {
        RequiredActionProviderModel action = realm.getRequiredActionProviderByAlias(VerifyEmailOtpRequiredAction.ID);
        return action != null && action.isEnabled();
    }

    static int cleanRealm(KeycloakSession session, RealmModel realm, long nowMillis) {
        Map<String, String> query = new HashMap<>();
        query.put(UserModel.EMAIL_VERIFIED, "false");
        query.put(UserModel.INCLUDE_SERVICE_ACCOUNT, "false");

        // Collect first, then delete: deleting while paging would skip rows.
        List<UserModel> toDelete = new java.util.ArrayList<>();
        int first = 0;
        while (true) {
            List<UserModel> page = session.users().searchForUserStream(realm, query, first, PAGE).toList();
            for (UserModel user : page) {
                boolean pendingInvite = user.getRequiredActionsStream().anyMatch(UserModel.RequiredAction.UPDATE_PASSWORD.name()::equals)
                        && !user.credentialManager().isConfiguredFor(PasswordCredentialModel.TYPE);
                if (CleanupPolicy.shouldDelete(user.getCreatedTimestamp(), nowMillis, user.isEmailVerified(),
                        user.getServiceAccountClientLink() != null, pendingInvite)) {
                    toDelete.add(user);
                }
            }
            if (page.size() < PAGE) break;
            first += PAGE;
        }

        UserManager users = new UserManager(session);
        int deleted = 0;
        for (UserModel user : toDelete) {
            if (users.removeUser(realm, user)) deleted++;
        }
        return deleted;
    }

    private static long envLong(String name, long fallback) {
        String v = System.getenv(name);
        if (v == null || v.isBlank()) return fallback;
        try {
            return Math.max(1, Long.parseLong(v.trim()));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
