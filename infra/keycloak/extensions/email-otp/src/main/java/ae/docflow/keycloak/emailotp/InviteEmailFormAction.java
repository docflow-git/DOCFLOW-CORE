package ae.docflow.keycloak.emailotp;

import jakarta.ws.rs.core.MultivaluedMap;
import java.util.List;
import java.util.Locale;
import org.keycloak.Config;
import org.keycloak.authentication.FormAction;
import org.keycloak.authentication.FormActionFactory;
import org.keycloak.authentication.FormContext;
import org.keycloak.authentication.ValidationContext;
import org.keycloak.authentication.forms.RegistrationPage;
import org.keycloak.events.Errors;
import org.keycloak.forms.login.LoginFormsProvider;
import org.keycloak.models.AuthenticationExecutionModel.Requirement;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;
import org.keycloak.models.utils.FormMessage;
import org.keycloak.protocol.oidc.OIDCLoginProtocol;
import org.keycloak.provider.ProviderConfigProperty;
import org.keycloak.sessions.AuthenticationSessionModel;

/**
 * Registration form step "docflow-invite-email". When the authorization request had a login_hint (a product invite),
 * it:
 * <ul>
 *   <li>remembers that address in the login session (Keycloak itself overwrites the login_hint note with the username
 *       after registration, so it cannot be used later to tell an invite apart);</li>
 *   <li>passes {@code inviteEmail} to the register page, which shows the email read-only;</li>
 *   <li>rejects a different address. This is a UX guard only: products still check the email on their own server.</li>
 * </ul>
 * Keycloak 26.8 already prefills the email from login_hint (FreeMarkerLoginFormsProvider#createRegistration).
 */
public class InviteEmailFormAction implements FormAction, FormActionFactory {

    public static final String ID = "docflow-invite-email";
    /** Auth note: the invited address (lower case). */
    public static final String INVITE_EMAIL_NOTE = "docflow.inviteEmail";
    /** Auth note: this login session created the user through the registration form. */
    public static final String REGISTERED_NOTE = "docflow.registered";

    // ---- form action ---------------------------------------------------------------------------------------------

    @Override
    public void buildPage(FormContext context, LoginFormsProvider form) {
        String invite = inviteEmail(context.getAuthenticationSession());
        if (invite != null) form.setAttribute("inviteEmail", invite);
    }

    @Override
    public void validate(ValidationContext context) {
        String invite = inviteEmail(context.getAuthenticationSession());
        MultivaluedMap<String, String> formData = context.getHttpRequest().getDecodedFormParameters();
        String email = formData.getFirst(RegistrationPage.FIELD_EMAIL);
        if (invite != null && (email == null || !invite.equalsIgnoreCase(email.trim()))) {
            context.error(Errors.INVALID_REGISTRATION);
            formData.putSingle(RegistrationPage.FIELD_EMAIL, invite);
            context.validationError(formData, List.of(new FormMessage(RegistrationPage.FIELD_EMAIL, "inviteEmailMismatch")));
            return;
        }
        context.success();
    }

    @Override
    public void success(FormContext context) {
        context.getAuthenticationSession().setAuthNote(REGISTERED_NOTE, "true");
    }

    /**
     * The invited address: recorded on the first call while the login_hint note still holds the value from the
     * authorization request (registration has not run yet), then read from our own note.
     */
    static String inviteEmail(AuthenticationSessionModel authSession) {
        String recorded = authSession.getAuthNote(INVITE_EMAIL_NOTE);
        if (recorded != null) return recorded;
        if ("true".equals(authSession.getAuthNote(REGISTERED_NOTE))) return null;
        String hint = authSession.getClientNote(OIDCLoginProtocol.LOGIN_HINT_PARAM);
        if (hint == null || hint.isBlank()) return null;
        String normalized = hint.trim().toLowerCase(Locale.ROOT);
        authSession.setAuthNote(INVITE_EMAIL_NOTE, normalized);
        return normalized;
    }

    @Override
    public boolean requiresUser() {
        return false;
    }

    @Override
    public boolean configuredFor(KeycloakSession session, RealmModel realm, UserModel user) {
        return true;
    }

    @Override
    public void setRequiredActions(KeycloakSession session, RealmModel realm, UserModel user) {
    }

    // ---- factory -------------------------------------------------------------------------------------------------

    @Override
    public String getId() {
        return ID;
    }

    @Override
    public String getDisplayType() {
        return "DocFlow invite email";
    }

    @Override
    public String getHelpText() {
        return "When the request has a login_hint (product invite), the email is fixed to that address.";
    }

    @Override
    public String getReferenceCategory() {
        return null;
    }

    @Override
    public boolean isConfigurable() {
        return false;
    }

    @Override
    public Requirement[] getRequirementChoices() {
        return new Requirement[] {Requirement.REQUIRED, Requirement.DISABLED};
    }

    @Override
    public boolean isUserSetupAllowed() {
        return false;
    }

    @Override
    public List<ProviderConfigProperty> getConfigProperties() {
        return List.of();
    }

    @Override
    public FormAction create(KeycloakSession session) {
        return this;
    }

    @Override
    public void init(Config.Scope config) {
    }

    @Override
    public void postInit(KeycloakSessionFactory factory) {
    }

    @Override
    public void close() {
    }
}
