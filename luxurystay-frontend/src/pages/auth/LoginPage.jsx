import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { getDashboardPath } from "../../app/roleConfig";
import { ROLES } from "../../utils/constants";
import styles from "./Auth.module.css";

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const readError = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "We could not sign you in. Please try again.";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    login,
    resendVerification,
    isAuthenticated,
    role,
    actionLoading,
  } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  const from =
    typeof location.state?.from === "string" ? location.state.from : null;

  const justRegistered = Boolean(location.state?.registered);
  const busy = submitting || actionLoading;

  useEffect(() => {
    document.title = "Sign In | LuxuryStay";
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(
        role === ROLES.GUEST && from ? from : getDashboardPath(role),
        { replace: true }
      );
    }
  }, [isAuthenticated, role, from, navigate]);

  const update = (field) => (event) => {
    setForm((previous) => ({
      ...previous,
      [field]: event.target.value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));

    setFormError("");
    setEmailNotVerified(false);
    setResendMessage("");
  };

  const validate = () => {
    const next = {};

    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = "Enter a valid email address.";
    }

    if (!form.password) {
      next.password = "Enter your password.";
    }

    setErrors(next);

    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (busy) return;

    setFormError("");
    setEmailNotVerified(false);
    setResendMessage("");

    if (!validate()) return;

    setSubmitting(true);

    try {
      await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      toast.success("Welcome back.");
    } catch (error) {
      const message = readError(error);

      setFormError(message);

      if (error?.emailNotVerified) {
        setEmailNotVerified(true);
      }

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const email = form.email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(email) || resending) return;

    setResending(true);
    setResendMessage("");

    try {
      await resendVerification(email);

      setResendMessage(
        "If your account needs verification, a new email has been sent."
      );

      toast.success("Verification email requested.");
    } catch (error) {
      const message = readError(error);

      setResendMessage(message);
      toast.error(message);
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <header className={styles.header}>
        <h2 className={styles.title}>Welcome back!</h2>

        <p className={styles.subtitle}>
          Sign in to manage your stays and bookings.
        </p>
      </header>

      {justRegistered && (
        <div className={styles.successNotice} role="status">
          <CheckCircle2 size={18} />
          <span>Account created. Verify your email, then sign in.</span>
        </div>
      )}

      {formError && (
        <div className={styles.formAlert} role="alert">
          <span className={styles.alertIcon}>!</span>
          <p>{formError}</p>
        </div>
      )}

      {emailNotVerified && (
        <div className={styles.verificationBox}>
          <div className={styles.verificationHeading}>
            <Mail size={19} />

            <div>
              <strong>Verify your email to continue</strong>
              <p>We sent a link to your inbox when you registered.</p>
            </div>
          </div>

          {resendMessage && (
            <p className={styles.resendMessage} role="status">
              {resendMessage}
            </p>
          )}

          <button
            type="button"
            className={styles.resendButton}
            onClick={handleResend}
            disabled={resending || !EMAIL_REGEX.test(form.email.trim())}
          >
            {resending ? (
              <>
                <span className={styles.spinner} />
                Sending...
              </>
            ) : (
              <>
                <RefreshCw size={15} />
                Resend verification email
              </>
            )}
          </button>
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="login-email">
            Email address
          </label>

          <div
            className={`${styles.control} ${
              errors.email ? styles.controlError : ""
            }`}
          >
            <Mail className={styles.fieldIcon} size={18} strokeWidth={1.6} />

            <input
              id="login-email"
              className={styles.input}
              type="email"
              value={form.email}
              onChange={update("email")}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
            />
          </div>

          {errors.email && (
            <p className={styles.fieldError} id="login-email-error">
              {errors.email}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="login-password">
            Password
          </label>

          <div
            className={`${styles.control} ${
              errors.password ? styles.controlError : ""
            }`}
          >
            <Lock className={styles.fieldIcon} size={18} strokeWidth={1.6} />

            <input
              id="login-password"
              className={styles.input}
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={update("password")}
              placeholder="Enter your password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
            />

            <button
              type="button"
              className={styles.passwordToggle}
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {errors.password && (
            <p className={styles.fieldError} id="login-password-error">
              {errors.password}
            </p>
          )}
        </div>

        <div className={styles.forgotRow}>
          <Link to="/forgot-password" className={styles.inlineLink}>
            Forgot password?
          </Link>
        </div>

        <button type="submit" className={styles.submitButton} disabled={busy}>
          {busy ? (
            <>
              <span className={styles.spinner} />
              Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <div className={styles.secureNote}>
        <Lock size={14} />
        <span>Your account and personal details are protected.</span>
      </div>

      <div className={styles.cardBottom}>
        <p>
          New to LuxuryStay?
          <Link to="/register" className={styles.switchLink}>
            Create an account
          </Link>
        </p>
      </div>
    </>
  );
}