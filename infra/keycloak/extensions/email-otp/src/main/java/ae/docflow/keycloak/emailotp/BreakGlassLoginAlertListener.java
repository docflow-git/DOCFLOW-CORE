package ae.docflow.keycloak.emailotp;

import org.jboss.logging.Logger;
import org.keycloak.Config;
import org.keycloak.email.EmailSenderProvider;
import org.keycloak.events.Event;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.EventListenerProviderFactory;
import org.keycloak.events.admin.AdminEvent;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;

/**
 * Event listener "docflow-breakglass-alert": every login (and failed login) of the break-glass account is logged at WARN
 * with the marker BREAK-GLASS (for log-based alert rules) and, when DOCFLOW_SECURITY_ALERT_EMAIL is set, emailed through
 * the realm's SMTP settings: every successful login, failed ones at most once per 5 minutes per account. Enable it per realm with eventsListeners: ["jboss-logging", "docflow-breakglass-alert"].
 * It never blocks or changes the login: any failure to alert is only logged.
 */
public class BreakGlassLoginAlertListener implements EventListenerProvider {

    static final String ID = "docflow-breakglass-alert";
    private static final Logger LOG = Logger.getLogger(BreakGlassLoginAlertListener.class);

    private final KeycloakSession session;
    private final BreakGlassAlert alert;

    BreakGlassLoginAlertListener(KeycloakSession session, BreakGlassAlert alert) {
        this.session = session;
        this.alert = alert;
    }

    @Override
    public void onEvent(Event event) {
        if (!alert.enabled() || !BreakGlassAlert.WATCHED_TYPES.contains(event.getType())) return;
        try {
            RealmModel realm = session.realms().getRealm(event.getRealmId());
            if (realm == null) return;
            String username = username(realm, event);
            if (!alert.shouldAlert(realm.getName(), event.getType(), username)) return;

            String error = event.getError();
            LOG.warnf("BREAK-GLASS %s realm=%s user=%s ip=%s client=%s%s", event.getType(), realm.getName(), username,
                event.getIpAddress(), event.getClientId(), error == null ? "" : " error=" + error);
            if (!alert.shouldEmail(event.getType(), username, System.currentTimeMillis())) return;

            session.getProvider(EmailSenderProvider.class).send(realm.getSmtpConfig(), alert.alertEmail,
                BreakGlassAlert.subject(event.getType(), realm.getName()),
                BreakGlassAlert.body(event.getType(), realm.getName(), username, event.getIpAddress(), event.getClientId(), error, event.getTime()),
                null);
        } catch (Exception e) {
            LOG.errorf(e, "BREAK-GLASS alert could not be sent for event %s", event.getType());
        }
    }

    /** The account's username: from the user when the event has one, else what was typed on the login form. */
    private String username(RealmModel realm, Event event) {
        if (event.getUserId() != null) {
            UserModel user = session.users().getUserById(realm, event.getUserId());
            if (user != null) return user.getUsername();
        }
        return event.getDetails() == null ? null : event.getDetails().get("username");
    }

    @Override
    public void onEvent(AdminEvent event, boolean includeRepresentation) {
    }

    @Override
    public void close() {
    }

    public static class Factory implements EventListenerProviderFactory {
        private BreakGlassAlert alert;

        @Override
        public EventListenerProvider create(KeycloakSession session) {
            return new BreakGlassLoginAlertListener(session, alert);
        }

        @Override
        public void init(Config.Scope config) {
            alert = BreakGlassAlert.fromEnv();
            if (alert.enabled()) {
                LOG.infof("Break-glass alert on for %d account(s) in realm %s, email: %s", alert.usernames.size(), alert.realm,
                    alert.alertEmail == null ? "off (log only)" : "on");
            }
        }

        @Override
        public void postInit(KeycloakSessionFactory factory) {
        }

        @Override
        public void close() {
        }

        @Override
        public String getId() {
            return ID;
        }
    }
}
