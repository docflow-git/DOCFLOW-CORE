package ae.docflow.keycloak.emailotp;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import org.junit.jupiter.api.Test;
import org.keycloak.events.EventType;

class BreakGlassAlertTest {

    private final BreakGlassAlert alert = new BreakGlassAlert(" BreakGlass@DocFlow.ae , second@docflow.ae,,", null, " security@docflow.ae ");

    @Test
    void parsesTheListTrimmedAndCaseInsensitive() {
        assertEquals(Set.of("breakglass@docflow.ae", "second@docflow.ae"), alert.usernames);
        assertEquals("docflow-admin", alert.realm);
        assertEquals("security@docflow.ae", alert.alertEmail);
    }

    @Test
    void alertsOnLoginAndFailedLoginOfAWatchedAccountInTheAdminRealm() {
        assertTrue(alert.shouldAlert("docflow-admin", EventType.LOGIN, "breakglass@docflow.ae"));
        assertTrue(alert.shouldAlert("docflow-admin", EventType.LOGIN_ERROR, "  BREAKGLASS@docflow.ae "));
        assertTrue(alert.shouldAlert("docflow-admin", EventType.LOGIN, "second@docflow.ae"));
    }

    @Test
    void ignoresOtherAccountsRealmsAndEvents() {
        assertFalse(alert.shouldAlert("docflow-admin", EventType.LOGIN, "ops@docflow.ae"));
        assertFalse(alert.shouldAlert("docflow", EventType.LOGIN, "breakglass@docflow.ae"));
        assertFalse(alert.shouldAlert("docflow-admin", EventType.CODE_TO_TOKEN, "breakglass@docflow.ae"));
        assertFalse(alert.shouldAlert("docflow-admin", EventType.LOGOUT, "breakglass@docflow.ae"));
        assertFalse(alert.shouldAlert("docflow-admin", EventType.LOGIN, null));
    }

    @Test
    void isOffWithoutUsernamesAndLogOnlyWithoutEmail() {
        BreakGlassAlert off = new BreakGlassAlert("  ", "docflow-admin", "security@docflow.ae");
        assertFalse(off.enabled());
        assertFalse(off.shouldAlert("docflow-admin", EventType.LOGIN, "breakglass@docflow.ae"));
        assertNull(new BreakGlassAlert("a@b.c", "docflow-admin", "").alertEmail);
    }

    @Test
    void theEmailSaysWhatHappened() {
        assertTrue(BreakGlassAlert.subject(EventType.LOGIN, "docflow-admin").contains("signed in"));
        assertTrue(BreakGlassAlert.subject(EventType.LOGIN_ERROR, "docflow-admin").contains("Failed"));
        String body = BreakGlassAlert.body(EventType.LOGIN_ERROR, "docflow-admin", "breakglass@docflow.ae", "10.0.0.1", "core-admin", "invalid_user_credentials", 0L);
        assertTrue(body.contains("breakglass@docflow.ae") && body.contains("10.0.0.1") && body.contains("invalid_user_credentials") && body.contains("1970-01-01T00:00:00Z"));
    }

    @Test
    void emailsEverySuccessfulLoginButThrottlesFailedOnes() {
        BreakGlassAlert a = new BreakGlassAlert("breakglass@docflow.ae", null, "security@docflow.ae");
        long t = 1_000_000L;
        assertTrue(a.shouldEmail(EventType.LOGIN_ERROR, "breakglass@docflow.ae", t));
        assertFalse(a.shouldEmail(EventType.LOGIN_ERROR, "BREAKGLASS@docflow.ae", t + 1_000));
        assertFalse(a.shouldEmail(EventType.LOGIN_ERROR, "breakglass@docflow.ae", t + BreakGlassAlert.FAILED_EMAIL_WINDOW_MS - 1));
        assertTrue(a.shouldEmail(EventType.LOGIN, "breakglass@docflow.ae", t + 2_000));
        assertTrue(a.shouldEmail(EventType.LOGIN, "breakglass@docflow.ae", t + 3_000));
        assertTrue(a.shouldEmail(EventType.LOGIN_ERROR, "breakglass@docflow.ae", t + BreakGlassAlert.FAILED_EMAIL_WINDOW_MS));
        assertFalse(new BreakGlassAlert("breakglass@docflow.ae", null, null).shouldEmail(EventType.LOGIN, "breakglass@docflow.ae", t));
    }
}
