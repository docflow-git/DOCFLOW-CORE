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
    createAccountTitle: "Create your account",
    createAccountSubtitle: "It takes less than a minute.",
    firstNameLabel: "First name",
    lastNameLabel: "Last name",
    confirmPasswordLabel: "Confirm password",
    passwordHint: "At least {0} characters, with an uppercase letter, a lowercase letter and a number.",
    emailPlaceholder: "name@company.com",
    passwordPlaceholder: "Enter your password",
    newPasswordPlaceholder: "Create a password",
    confirmPasswordPlaceholder: "Repeat your password",
    firstNamePlaceholder: "First name",
    lastNamePlaceholder: "Last name",
    passwordHintGeneric: "At least 10 characters, with an uppercase letter, a lowercase letter and a number.",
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

    // Verify email
    verifyEmailTitle: "Check your email",
    verifyEmailSentTo: "We sent a verification link to",
    verifyEmailExpiry: "The link expires after a short time. If it has expired, ask for a new one.",
    verifyEmailNotReceived: "Didn't get it? Check your spam folder or",
    verifyEmailResend: "resend the email",
    verifyEmailWait: "Please wait {0} seconds before requesting another email.",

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
