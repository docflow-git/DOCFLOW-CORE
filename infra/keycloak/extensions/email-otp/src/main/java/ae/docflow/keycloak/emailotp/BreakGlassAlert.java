package ae.docflow.keycloak.emailotp;

import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.keycloak.events.EventType;

/**
 * Which login events of the break-glass account raise an alert. Plain logic, no Keycloak session: unit-tested.
 *
 * Configuration (environment, like the rest of this extension):
 *   DOCFLOW_BREAKGLASS_USERNAMES   comma-separated usernames/emails to watch (empty = the alert is off)
 *   DOCFLOW_BREAKGLASS_REALM       realm to watch (default docflow-admin)
 *   DOCFLOW_SECURITY_ALERT_EMAIL   where the alert email goes (empty = log only)
 */
public final class BreakGlassAlert {

    /** A successful login and a failed one (someone trying the break-glass password is worth knowing about too). */
    static final Set<EventType> WATCHED_TYPES = Set.of(EventType.LOGIN, EventType.LOGIN_ERROR);

    /** Failed sign-ins of one account are emailed at most once per window (every attempt is still logged). */
    static final long FAILED_EMAIL_WINDOW_MS = 5 * 60_000;

    final Set<String> usernames;
    final String realm;
    final String alertEmail;
    private final Map<String, Long> lastFailedEmail = new ConcurrentHashMap<>();

    BreakGlassAlert(String usernamesCsv, String realm, String alertEmail) {
        this.usernames = parseUsernames(usernamesCsv);
        this.realm = realm == null || realm.isBlank() ? "docflow-admin" : realm.trim();
        this.alertEmail = alertEmail == null || alertEmail.isBlank() ? null : alertEmail.trim();
    }

    static BreakGlassAlert fromEnv() {
        return new BreakGlassAlert(System.getenv("DOCFLOW_BREAKGLASS_USERNAMES"), System.getenv("DOCFLOW_BREAKGLASS_REALM"),
            System.getenv("DOCFLOW_SECURITY_ALERT_EMAIL"));
    }

    static Set<String> parseUsernames(String csv) {
        if (csv == null) return Set.of();
        return Arrays.stream(csv.split(",")).map(s -> s.trim().toLowerCase(Locale.ROOT)).filter(s -> !s.isEmpty())
            .collect(Collectors.toUnmodifiableSet());
    }

    boolean enabled() {
        return !usernames.isEmpty();
    }

    /** True when this event (realm name, type, username as typed or resolved) must raise an alert. */
    boolean shouldAlert(String realmName, EventType type, String username) {
        return enabled() && realm.equals(realmName) && WATCHED_TYPES.contains(type) && username != null
            && usernames.contains(username.trim().toLowerCase(Locale.ROOT));
    }

    /**
     * Whether to email this alert now. A successful login is always emailed. A failed one at most once per account per
     * FAILED_EMAIL_WINDOW_MS on this node, so someone hammering the break-glass username cannot flood the security inbox.
     */
    boolean shouldEmail(EventType type, String username, long now) {
        if (alertEmail == null) return false;
        if (type == EventType.LOGIN) return true;
        String key = username.trim().toLowerCase(Locale.ROOT);
        boolean[] send = {false};
        lastFailedEmail.compute(key, (k, last) -> {
            if (last == null || now - last >= FAILED_EMAIL_WINDOW_MS) { send[0] = true; return now; }
            return last;
        });
        return send[0];
    }

    static String subject(EventType type, String realmName) {
        return (type == EventType.LOGIN ? "[DocFlow] Break-glass account signed in" : "[DocFlow] Failed break-glass sign-in")
            + " (" + realmName + ")";
    }

    static String body(EventType type, String realmName, String username, String ip, String clientId, String error, long time) {
        return String.join("\n",
            type == EventType.LOGIN
                ? "The break-glass account has just signed in. If this was not a planned emergency, treat it as an incident now."
                : "Someone tried to sign in with the break-glass account and failed.",
            "",
            "Account:  " + username,
            "Realm:    " + realmName,
            "Event:    " + type + (error == null ? "" : " (" + error + ")"),
            "Client:   " + (clientId == null ? "-" : clientId),
            "IP:       " + (ip == null ? "-" : ip),
            "Time:     " + java.time.Instant.ofEpochMilli(time),
            "",
            "After a planned use: record why in the incident ticket and rotate the password and the TOTP secret",
            "(infra/keycloak/README.md, \"Break-glass account\").");
    }
}
