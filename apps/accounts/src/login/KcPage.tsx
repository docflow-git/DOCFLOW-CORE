import { Suspense, lazy, useEffect } from "react";
import type { ClassKey } from "keycloakify/login";
import DefaultPage from "keycloakify/login/DefaultPage";
import DefaultTemplate from "keycloakify/login/Template";
import type { KcContext } from "./KcContext";
import { useI18n } from "./i18n";
import { loadGtm } from "./analytics";
import "../index.css";

const UserProfileFormFields = lazy(() => import("keycloakify/login/UserProfileFormFields"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const LoginResetPassword = lazy(() => import("./pages/LoginResetPassword"));
const LoginUpdatePassword = lazy(() => import("./pages/LoginUpdatePassword"));
const LoginConfigTotp = lazy(() => import("./pages/LoginConfigTotp"));
const LoginOtp = lazy(() => import("./pages/LoginOtp"));
const LoginPageExpired = lazy(() => import("./pages/LoginPageExpired"));
const LogoutConfirm = lazy(() => import("./pages/LogoutConfirm"));
const LoginEmailOtp = lazy(() => import("./pages/LoginEmailOtp"));
const ErrorPage = lazy(() => import("./pages/Error"));
const InfoPage = lazy(() => import("./pages/Info"));

export default function KcPage(props: { kcContext: KcContext }) {
  const { kcContext } = props;
  const { i18n } = useI18n({ kcContext });
  useEffect(() => loadGtm(kcContext.properties.DOCFLOW_GTM_ID), []);

  return (
    <Suspense>
      {(() => {
        switch (kcContext.pageId) {
          case "login.ftl":
            return <Login kcContext={kcContext} i18n={i18n} />;
          case "register.ftl":
            return <Register kcContext={kcContext} i18n={i18n} />;
          case "login-reset-password.ftl":
            return <LoginResetPassword kcContext={kcContext} i18n={i18n} />;
          case "login-update-password.ftl":
            return <LoginUpdatePassword kcContext={kcContext} i18n={i18n} />;
          case "login-config-totp.ftl":
            return <LoginConfigTotp kcContext={kcContext} i18n={i18n} />;
          case "login-otp.ftl":
            return <LoginOtp kcContext={kcContext} i18n={i18n} />;
          case "login-page-expired.ftl":
            return <LoginPageExpired kcContext={kcContext} i18n={i18n} />;
          case "logout-confirm.ftl":
            return <LogoutConfirm kcContext={kcContext} i18n={i18n} />;
          case "login-email-otp.ftl":
            // Our required action VERIFY_EMAIL_OTP (the realm's built-in link-based "Verify email" is off).
            return <LoginEmailOtp kcContext={kcContext} i18n={i18n} />;
          case "error.ftl":
            return <ErrorPage kcContext={kcContext} i18n={i18n} />;
          case "info.ftl":
            return <InfoPage kcContext={kcContext} i18n={i18n} />;
          default:
            // Everything else (forgot password, MFA, ...) keeps the stock Keycloakify page for now.
            return (
              <DefaultPage
                kcContext={kcContext}
                i18n={i18n}
                classes={classes}
                Template={DefaultTemplate}
                doUseDefaultCss={true}
                UserProfileFormFields={UserProfileFormFields}
                doMakeUserConfirmPassword={true}
              />
            );
        }
      })()}
    </Suspense>
  );
}

const classes = {} satisfies { [key in ClassKey]?: string };
