import { i18nBuilder } from "keycloakify/login";
import type { ThemeName } from "../kc.gen";

/**
 * Theme strings (English only for now; add a locale object next to `en` to enable another language). Keys that share a name with a Keycloak message override it.
 * Voice: short, clear, sentence case, no exclamation marks.
 */
const { useI18n, ofTypeI18n } = i18nBuilder
  .withThemeName<ThemeName>()
  .withCustomTranslations({
    en: {
    // Layout
    brandHeadline: "One account for every DocFlow product",
    brandSubline: "Sign in once and move between your DocFlow tools without signing in again.",
    brandProducts: "KYB · E-invoicing · Suite · Workspace",
    brandSlide2Title: "KYB, e-invoicing and more",
    brandSlide2Body: "Every DocFlow product works with the same account and the same organisations.",
    brandSlide3Title: "Secure by default",
    brandSlide3Body: "Your email is confirmed with a one-time code, and your sessions are yours to manage.",
    slidesLabel: "Highlights",
    backToWebsite: "Back to website",
    closeLabel: "Close",
    // Staff (docflow-admin realm)
    adminBadge: "Admin",
    adminBrandHeadline: "DocFlow Admin",
    adminBrandSubline: "Manage products, plans, customers and billing in one place.",
    adminBrandNote: "Staff access only. Activity is logged.",
    adminSignInSubtitle: "Sign in with your DocFlow staff account.",
    footerCopyright: "© DocFlow",
    footerPrivacy: "Privacy",
    footerTerms: "Terms",
    languageSwitchLabel: "Language",
    showPassword: "Show password",
    hidePassword: "Hide password",
    backToSignIn: "Back to sign in",

    // Sign in
    signInTitle: "Sign in",
    signInSubtitle: "Use your DocFlow account to continue.",
    emailLabel: "Email",
    passwordLabel: "Password",
    rememberMeLabel: "Remember me",
    forgotPasswordLink: "Forgot password?",
    signInButton: "Sign in",
    signingInButton: "Signing in",
    newToDocflow: "New to DocFlow?",
    createAccountLink: "Create account",

    // Create account
    createAccountTitle: "Create an account",
    createAccountSubtitle: "It takes less than a minute.",
    createAccountInviteSubtitle: "Create your account to accept the invitation, or",
    signInInsteadLink: "sign in",
    fullNameLabel: "Full name",
    fullNamePlaceholder: "Your full name",
    fullNameRequired: "Enter your full name.",
    fullNameNotEmail: "Enter your name, not an email address.",
    inviteEmailLockedHint: "This is the email you were invited with.",
    firstNameLabel: "First name",
    lastNameLabel: "Last name",
    confirmPasswordLabel: "Confirm password",
    passwordRulesLabel: "Password rules",
    passwordRulesButton: "Show password rules",
    passwordRulesTitle: "Your password needs",
    pwStrong: "Strong password",
    pwRulesProgress: "{0} of {1} rules met",
    passwordRulesNotMet: "Your password doesn't meet all the rules below.",
    pwRuleLength: "At least {0} characters",
    pwRuleUpper: "{0} uppercase letter",
    pwRuleLower: "{0} lowercase letter",
    pwRuleDigit: "{0} number",
    pwRuleSpecial: "{0} special character",
    pwRuleNotEmail: "Not your email",
    pwRuleMet: "done",
    passwordHintGeneric: "At least 10 characters, with an uppercase letter, a lowercase letter and a number.",
    termsAcceptanceRequired: "Accept the terms to create your account.",
    emailPlaceholder: "name@company.com",
    passwordPlaceholder: "Enter your password",
    newPasswordPlaceholder: "Create a password",
    confirmPasswordPlaceholder: "Repeat your password",
    firstNamePlaceholder: "First name",
    lastNamePlaceholder: "Last name",
    termsAgreeBefore: "I agree to the",
    termsAgreeAnd: "and",
    termsLinkLabel: "Terms",
    privacyLinkLabel: "Privacy policy",
    termsRequired: "Accept the terms to create your account.",
    createAccountButton: "Create account",
    creatingAccountButton: "Creating account",
    alreadyHaveAccount: "Already have an account?",
    signInLink: "Sign in",

    // Forgot password
    resetPasswordTitle: "Forgot your password?",
    resetPasswordSubtitle: "Enter your email and we'll send you a link to reset it.",
    resetPasswordButton: "Send reset link",
    resetPasswordSending: "Sending",

    // Verify email with a code (required action VERIFY_EMAIL_OTP)
    emailOtpTitle: "Check your email",
    emailOtpSentTo: "Enter the 6-digit code we sent to",
    emailOtpCodeLabel: "Verification code",
    emailOtpDigitLabel: "Digit {0} of {1}",
    emailOtpExpiryHint: "The code expires in 10 minutes.",
    emailOtpVerifyButton: "Verify email",
    emailOtpVerifying: "Verifying",
    emailOtpNotReceived: "Didn't get it? Check spam or",
    emailOtpResendButton: "resend the code",
    emailOtpResendIn: "resend in {0}",
    emailOtpUseDifferentEmail: "Use a different email",
    emailOtpNewEmailLabel: "New email",
    emailOtpSendToNewEmail: "Send code",
    // Messages set by the extension (resolved by Keycloak on the server)
    emailOtpWrong: "That code isn't right. {0} tries left.",
    emailOtpTooManyAttempts: "Too many wrong tries. Request a new code.",
    emailOtpTooManyFailures: "Too many wrong codes today. Try again in 24 hours or contact support.",
    emailOtpExpired: "This code has expired. Request a new one.",
    emailOtpNoCode: "Request a new code to continue.",
    emailOtpResent: "We sent you a new code.",
    emailOtpResendWait: "Wait {0} seconds before requesting another code.",
    emailOtpSendFailed: "We couldn't send the email. Try again in a moment.",
    emailOtpSameEmail: "This is the address the code was sent to.",
    emailOtpTooManyEmailChanges: "You've changed your email too many times. Sign in again to start over.",
    inviteEmailMismatch: "Use the email address you were invited with.",

    // Error and info pages
    errorPageTitle: "Something went wrong",
    infoPageTitle: "Notice",
    continueButton: "Continue",
    backToApplication: "Back to application",

    // Keycloak messages we override
    invalidUserMessage: "Incorrect email or password.",
    accountTemporarilyDisabledMessage: "This account is temporarily locked. Try again later or contact support.",
    missingPasswordMessage: "Enter your password.",
    missingEmailMessage: "Enter your email.",
    missingFirstNameMessage: "Enter your first name.",
    missingLastNameMessage: "Enter your last name.",
    invalidEmailMessage: "Enter a valid email address.",
    emailExistsMessage: "An account with this email already exists.",
    usernameExistsMessage: "An account with this email already exists.",
    notMatchPasswordMessage: "Passwords don't match.",
    expiredCodeMessage: "Your session expired. Sign in again.",
    emailVerifiedMessage: "Your email is verified.",
    invalidPasswordMinLengthMessage: "Password must be at least {0} characters.",
    invalidPasswordMinUpperCaseCharsMessage: "Password needs at least {0} uppercase letter.",
    invalidPasswordMinDigitsMessage: "Password needs at least {0} number.",
    invalidPasswordMinLowerCaseCharsMessage: "Password needs at least {0} lowercase letter.",
    invalidPasswordNotUsernameMessage: "Password can't be the same as your email.",
    invalidPasswordNotEmailMessage: "Password can't be the same as your email.",
    // Set new password
    updatePasswordTitle: "Set a new password",
    updatePasswordSubtitle: "Choose a password you don't use anywhere else.",
    newPasswordLabel: "New password",
    updatePasswordButton: "Save new password",
    updatePasswordSaving: "Saving",
    logoutOtherSessionsLabel: "Sign out from other devices",
    cancelButton: "Cancel",

    // Two-step verification setup
    totpSetupTitle: "Set up 2-step verification",
    totpSetupSubtitle: "Protect your account with a code from an authenticator app.",
    totpStepInstall: "Install an authenticator app",
    totpStepInstallHint: "Use one of these apps, or any app that supports one-time codes:",
    totpStepScan: "Scan this QR code",
    totpStepScanHint: "Open the app and scan the code below.",
    totpQrAlt: "QR code to add DocFlow to your authenticator app",
    totpCantScan: "Can't scan the code?",
    totpScanInstead: "Scan the QR code instead",
    totpManualHint: "Enter this key in your app. Choose time-based codes if it asks.",
    totpStepVerify: "Enter the 6-digit code",
    totpCodeLabel: "Code from your app",
    totpCodePlaceholder: "123456",
    totpDeviceLabel: "Device name (optional)",
    totpDevicePlaceholder: "For example, My phone",
    totpSaveButton: "Turn on 2-step verification",
    totpSaving: "Verifying",

    // Enter code
    otpTitle: "Enter your code",
    otpSubtitle: "Open your authenticator app and enter the 6-digit code.",
    otpCodeLabel: "Authentication code",
    otpDeviceLabel: "Device",
    otpButton: "Verify",
    otpVerifying: "Verifying",

    // Page expired
    pageExpiredTitle: "This page has expired",
    pageExpiredBody: "Your session timed out or the page was opened twice. You can start again or continue where you left off.",
    pageExpiredRestart: "Restart sign in",
    pageExpiredContinue: "Continue",

    // Sign out
    logoutConfirmTitle: "Sign out?",
    logoutConfirmBody: "You will need to sign in again to use DocFlow.",
    logoutConfirmButton: "Sign out",
    logoutBackLink: "Back",
    }
  })
  .build();

type I18n = typeof ofTypeI18n;

export { useI18n, type I18n };
