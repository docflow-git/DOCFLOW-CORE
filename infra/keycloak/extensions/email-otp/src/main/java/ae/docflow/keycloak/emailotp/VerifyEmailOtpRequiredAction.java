package ae.docflow.keycloak.emailotp;

import jakarta.ws.rs.core.MultivaluedMap;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.jboss.logging.Logger;
import org.keycloak.Config;
import org.keycloak.authentication.RequiredActionContext;
import org.keycloak.authentication.RequiredActionFactory;
import org.keycloak.authentication.RequiredActionProvider;
import org.keycloak.common.util.Time;
import org.keycloak.email.EmailException;
import org.keycloak.email.EmailTemplateProvider;
import org.keycloak.events.Details;
import org.keycloak.events.Errors;
import org.keycloak.events.EventType;
import org.keycloak.forms.login.LoginFormsProvider;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.ModelDuplicateException;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;
import org.keycloak.models.utils.FormMessage;
import org.keycloak.protocol.oidc.OIDCLoginProtocol;
import org.keycloak.services.validation.Validation;
import org.keycloak.sessions.AuthenticationSessionModel;

/**
 * Required action VERIFY_EMAIL_OTP: the user types a 6-digit code we emailed instead of clicking a link.
 *
 * <p>Added by {@link #evaluateTriggers} to every user whose email is not verified (new sign-ups and older accounts), so
 * no token is issued until the code is entered. On success the email is marked verified and the login continues to
 * the client's redirect_uri. Code rules: {@link OtpCodes}; per-user daily cap: {@link DailyFailureLimit}.
 *
 * <p>Page: {@code login-email-otp.ftl} (rendered by the DocFlow Keycloakify theme). Form field {@code action}:
 * {@code verify} (default, with {@code code}), {@code resend}, or {@code change-email} (with {@code email}; not on invites).
 */
public class VerifyEmailOtpRequiredAction implements RequiredActionProvider, RequiredActionFactory {

    public static final String ID = "VERIFY_EMAIL_OTP";
    public static final String PAGE = "login-email-otp.ftl";
    public static final String EMAIL_TEMPLATE = "email-otp.ftl";

    /** How many times the address may be changed on the code page in one login session. */
    static final int MAX_EMAIL_CHANGES = 3;
    static final String EMAIL_CHANGES = "docflow.otp.emailChanges";

    private static final Logger LOG = Logger.getLogger(VerifyEmailOtpRequiredAction.class);
    private static final OtpCodes CODES = new OtpCodes();

    // ---- factory -------------------------------------------------------------------------------------------------

    @Override
    public String getId() {
        return ID;
    }

    @Override
    public String getDisplayText() {
        return "Verify email with a code (DocFlow)";
    }

    @Override
    public RequiredActionProvider create(KeycloakSession session) {
        return this;
    }

    @Override
    public void init(Config.Scope config) {
    }

    @Override
    public void postInit(KeycloakSessionFactory factory) {
        UnverifiedUserCleanupTask.schedule(factory);
    }

    @Override
    public void close() {
    }

    // ---- provider ------------------------------------------------------------------------------------------------

    @Override
    public void evaluateTriggers(RequiredActionContext context) {
        UserModel user = context.getUser();
        if (needsVerification(user)) user.addRequiredAction(ID);
    }

    static boolean needsVerification(UserModel user) {
        return user.getEmail() != null && !user.getEmail().isBlank() && !user.isEmailVerified()
                && user.getServiceAccountClientLink() == null;
    }

    @Override
    public void requiredActionChallenge(RequiredActionContext context) {
        UserModel user = context.getUser();
        if (!needsVerification(user)) {
            context.success();
            return;
        }
        AuthenticationSessionModel authSession = context.getAuthenticationSession();
        OtpCodes.Notes notes = notes(authSession);
        long now = Time.currentTime();

        // First visit for this address: send a code. A reload must not send another one.
        if (notes.get(OtpCodes.SENT_AT) == null || !Objects.equals(notes.get(OtpCodes.SENT_TO), OtpCodes.normalizeEmail(user.getEmail()))) {
            if (limit(context).isBlocked(limitKey(context), now)) {
                context.challenge(page(context, now).setError("emailOtpTooManyFailures").createForm(PAGE));
                return;
            }
            boolean sent = send(context, notes, now);
            LoginFormsProvider form = page(context, now);
            if (!sent) form.setError("emailOtpSendFailed");
            context.challenge(form.createForm(PAGE));
            return;
        }
        context.challenge(page(context, now).createForm(PAGE));
    }

    @Override
    public void processAction(RequiredActionContext context) {
        MultivaluedMap<String, String> form = context.getHttpRequest().getDecodedFormParameters();
        String action = form.getFirst("action");
        if ("resend".equals(action)) {
            resend(context);
        } else if ("change-email".equals(action)) {
            changeEmail(context, form.getFirst("email"));
        } else {
            verify(context, form.getFirst("code"));
        }
    }

    private void verify(RequiredActionContext context, String input) {
        UserModel user = context.getUser();
        AuthenticationSessionModel authSession = context.getAuthenticationSession();
        OtpCodes.Notes notes = notes(authSession);
        long now = Time.currentTime();
        DailyFailureLimit limit = limit(context);
        String key = limitKey(context);

        if (limit.isBlocked(key, now)) {
            context.challenge(page(context, now).setError("emailOtpTooManyFailures").createForm(PAGE));
            return;
        }

        OtpCodes.Result result = OtpCodes.verify(notes, user.getEmail(), input, now);
        switch (result) {
            case VALID -> {
                user.setEmailVerified(true);
                user.removeRequiredAction(ID);
                authSession.removeRequiredAction(ID);
                authSession.removeAuthNote(EMAIL_CHANGES);
                limit.reset(key);
                context.getEvent().event(EventType.VERIFY_EMAIL).detail(Details.EMAIL, user.getEmail()).success();
                context.success();
            }
            case WRONG, LOCKED -> {
                limit.recordFailure(key, now);
                context.getEvent().event(EventType.VERIFY_EMAIL_ERROR).detail(Details.EMAIL, user.getEmail()).error(Errors.INVALID_CODE);
                LoginFormsProvider form = page(context, now);
                if (limit.isBlocked(key, now)) form.setError("emailOtpTooManyFailures");
                else if (result == OtpCodes.Result.LOCKED) form.setError("emailOtpTooManyAttempts");
                else form.addError(new FormMessage("code", "emailOtpWrong", OtpCodes.attemptsLeft(notes)));
                context.challenge(form.createForm(PAGE));
            }
            case EXPIRED -> context.challenge(page(context, now).setError("emailOtpExpired").createForm(PAGE));
            case NO_CODE -> context.challenge(page(context, now).setError("emailOtpNoCode").createForm(PAGE));
        }
    }

    private void resend(RequiredActionContext context) {
        OtpCodes.Notes notes = notes(context.getAuthenticationSession());
        long now = Time.currentTime();
        if (limit(context).isBlocked(limitKey(context), now)) {
            context.challenge(page(context, now).setError("emailOtpTooManyFailures").createForm(PAGE));
            return;
        }
        long wait = OtpCodes.resendWaitSeconds(notes, now);
        if (wait > 0) {
            context.challenge(page(context, now).setError("emailOtpResendWait", wait).createForm(PAGE));
            return;
        }
        boolean sent = send(context, notes, now);
        LoginFormsProvider form = page(context, now);
        if (sent) form.setSuccess("emailOtpResent");
        else form.setError("emailOtpSendFailed");
        context.challenge(form.createForm(PAGE));
    }

    private void changeEmail(RequiredActionContext context, String rawEmail) {
        KeycloakSession session = context.getSession();
        RealmModel realm = context.getRealm();
        UserModel user = context.getUser();
        AuthenticationSessionModel authSession = context.getAuthenticationSession();
        long now = Time.currentTime();

        if (fromInvite(authSession)) {
            // The address came from an invite: the page does not offer this, so ignore a hand-made request.
            context.challenge(page(context, now).createForm(PAGE));
            return;
        }
        if (limit(context).isBlocked(limitKey(context), now)) {
            context.challenge(page(context, now).setError("emailOtpTooManyFailures").createForm(PAGE));
            return;
        }
        int changes = parseInt(authSession.getAuthNote(EMAIL_CHANGES));
        if (changes >= MAX_EMAIL_CHANGES) {
            context.challenge(page(context, now).setError("emailOtpTooManyEmailChanges").createForm(PAGE));
            return;
        }

        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(java.util.Locale.ROOT);
        String fieldError = null;
        if (email.isEmpty() || email.length() > 254 || !Validation.isEmailValid(email)) fieldError = "invalidEmailMessage";
        else if (email.equalsIgnoreCase(user.getEmail())) fieldError = "emailOtpSameEmail";
        else if (session.users().getUserByEmail(realm, email) != null
                || (realm.isRegistrationEmailAsUsername() && session.users().getUserByUsername(realm, email) != null)) fieldError = "emailExistsMessage";

        if (fieldError == null) {
            try {
                user.setEmail(email);
                if (realm.isRegistrationEmailAsUsername()) user.setUsername(email);
                user.setEmailVerified(false);
            } catch (ModelDuplicateException e) {
                fieldError = "emailExistsMessage";
            }
        }
        if (fieldError != null) {
            context.challenge(page(context, now).addError(new FormMessage("email", fieldError)).setAttribute("otpChangingEmail", true).createForm(PAGE));
            return;
        }

        authSession.setAuthNote(EMAIL_CHANGES, Integer.toString(changes + 1));
        context.getEvent().event(EventType.UPDATE_EMAIL).detail(Details.UPDATED_EMAIL, email).success();
        // A new address gets a code right away: the cooldown protects one address, and changes are capped above.
        OtpCodes.Notes notes = notes(authSession);
        boolean sent = send(context, notes, now);
        LoginFormsProvider form = page(context, now);
        if (!sent) form.setError("emailOtpSendFailed");
        context.challenge(form.createForm(PAGE));
    }

    /** Issues a new code and emails it. The code exists only in this method and in the email. */
    private boolean send(RequiredActionContext context, OtpCodes.Notes notes, long now) {
        UserModel user = context.getUser();
        String code = CODES.issue(notes, user.getEmail(), now);
        // Mutable: Keycloak's email template provider adds its own attributes (user, realm, ...) to this map.
        Map<String, Object> attributes = new java.util.HashMap<>();
        attributes.put("code", code);
        attributes.put("ttlMinutes", OtpCodes.TTL_SECONDS / 60);
        attributes.put("email", user.getEmail());
        try {
            context.getSession().getProvider(EmailTemplateProvider.class)
                    .setRealm(context.getRealm())
                    .setUser(user)
                    .setAuthenticationSession(context.getAuthenticationSession())
                    .send("emailOtpSubject", new java.util.ArrayList<>(List.of(code)), EMAIL_TEMPLATE, attributes);
            context.getEvent().clone().event(EventType.SEND_VERIFY_EMAIL).detail(Details.EMAIL, user.getEmail()).success();
            return true;
        } catch (EmailException e) {
            LOG.errorf(e, "Could not send the email code to user %s", user.getId());
            OtpCodes.clearCode(notes);
            context.getEvent().clone().event(EventType.SEND_VERIFY_EMAIL).detail(Details.EMAIL, user.getEmail()).error(Errors.EMAIL_SEND_FAILED);
            return false;
        }
    }

    private LoginFormsProvider page(RequiredActionContext context, long now) {
        AuthenticationSessionModel authSession = context.getAuthenticationSession();
        OtpCodes.Notes notes = notes(authSession);
        boolean invite = fromInvite(authSession);
        return context.form()
                .setAttribute("otpEmail", context.getUser().getEmail())
                .setAttribute("otpCodeLength", OtpCodes.CODE_LENGTH)
                .setAttribute("otpResendIn", OtpCodes.resendWaitSeconds(notes, now))
                .setAttribute("otpResendCooldown", OtpCodes.RESEND_COOLDOWN_SECONDS)
                .setAttribute("otpFromInvite", invite)
                .setAttribute("otpCanChangeEmail", !invite && parseInt(authSession.getAuthNote(EMAIL_CHANGES)) < MAX_EMAIL_CHANGES);
    }

    /**
     * True when the address came from a product invite (login_hint on the authorization request). Not the same as "the
     * login_hint client note is set": Keycloak sets that note to the username after every registration, so registration
     * records the original value in {@link InviteEmailFormAction#INVITE_EMAIL_NOTE} first.
     */
    static boolean fromInvite(AuthenticationSessionModel authSession) {
        if (authSession.getAuthNote(InviteEmailFormAction.INVITE_EMAIL_NOTE) != null) return true;
        if ("true".equals(authSession.getAuthNote(InviteEmailFormAction.REGISTERED_NOTE))) return false;
        String hint = authSession.getClientNote(OIDCLoginProtocol.LOGIN_HINT_PARAM);
        return hint != null && !hint.isBlank();
    }

    private static DailyFailureLimit limit(RequiredActionContext context) {
        var store = context.getSession().singleUseObjects();
        return new DailyFailureLimit(new DailyFailureLimit.Store() {
            @Override
            public Map<String, String> get(String key) {
                return store.get(key);
            }

            @Override
            public void put(String key, long lifespanSeconds, Map<String, String> notes) {
                store.put(key, lifespanSeconds, notes);
            }

            @Override
            public void remove(String key) {
                store.remove(key);
            }
        });
    }

    private static String limitKey(RequiredActionContext context) {
        return DailyFailureLimit.key(context.getRealm().getId(), context.getUser().getId());
    }

    static OtpCodes.Notes notes(AuthenticationSessionModel authSession) {
        return new OtpCodes.Notes() {
            @Override
            public String get(String key) {
                return authSession.getAuthNote(key);
            }

            @Override
            public void set(String key, String value) {
                authSession.setAuthNote(key, value);
            }

            @Override
            public void remove(String key) {
                authSession.removeAuthNote(key);
            }
        };
    }

    private static int parseInt(String v) {
        try {
            return v == null ? 0 : Integer.parseInt(v);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
