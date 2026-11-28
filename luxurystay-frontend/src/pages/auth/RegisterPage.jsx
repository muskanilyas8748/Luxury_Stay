import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  User,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { getDashboardPath } from "../../app/roleConfig";
import { ROLES } from "../../utils/constants";
import styles from "./Auth.module.css";

const INITIAL = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirm: "",
  terms: false,
};

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const STRENGTH = [
  { label: "Too short", tone: "#d77873" },
  { label: "Weak", tone: "#d77873" },
  { label: "Fair", tone: "#d6a65e" },
  { label: "Good", tone: "#bba36d" },
  { label: "Strong", tone: "#85aa8c" },
];

const readError = (error) =>
  error?.message ||
  error?.response?.data?.message ||
  "We could not create your account. Please try again.";

function Field({
  id,
  label,
  optional,
  icon: Icon,
  value,
  onChange,
  type = "text",
  placeholder,
  error,
  rightElement,
  autoComplete,
}) {
  return (
    <div className={styles.field}>
      <label className={styles.fieldLabel} htmlFor={id}>
        <span>{label}</span>
        {optional && <span className={styles.optional}>Optional</span>}
      </label>

      <div className={`${styles.control} ${error ? styles.controlError : ""}`}>
        <Icon className={styles.fieldIcon} size={18} strokeWidth={1.6} />

        <input
          id={id}
          className={styles.input}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />

        {rightElement}
      </div>

      {error && (
        <p className={styles.fieldError} id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordToggle({ visible, onToggle }) {
  return (
    <button
      type="button"
      className={styles.passwordToggle}
      onClick={onToggle}
      aria-label={visible ? "Hide password" : "Show password"}
    >
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    register,
    resendVerification,
    isAuthenticated,
    role,
    actionLoading,
  } = useAuth();

  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);
  const [resendMessage, setResendMessage] = useState("");

  const from =
    typeof location.state?.from === "string" ? location.state.from : null;

  const passwordScore = useMemo(() => {
    const password = form.password;
    let score = 0;

    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (password.length < 8) return Math.min(score, 1);

    return score;
  }, [form.password]);

  useEffect(() => {
    document.title = "Create Account | LuxuryStay";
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
    const value =
      field === "terms" ? event.target.checked : event.target.value;

    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
    setFormError("");
  };

  const validate = () => {
    const next = {};

    if (form.name.trim().length < 2) {
      next.name = "Enter your full name.";
    }

    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = "Enter a valid email address.";
    }

    if (form.phone.trim() && form.phone.replace(/\D/g, "").length < 7) {
      next.phone = "Enter a valid phone number.";
    }

    if (form.password.length < 8 || form.password.length > 128) {
      next.password = "Use 8 to 128 characters.";
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      next.password = "Include at least one letter and one number.";
    }

    if (form.confirm !== form.password) {
      next.confirm = "Passwords do not match.";
    }

    if (!form.terms) {
      next.terms = "Accept the terms to continue.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting || actionLoading) return;

    setFormError("");

    if (!validate()) return;

    setSubmitting(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      };

      if (form.phone.trim()) {
        payload.phone = form.phone.trim();
      }

      const response = await register(payload);
      const emailSent = response?.emailSent !== false;

      setRegistrationResult({
        email: payload.email,
        emailSent,
        message: response?.message || "",
      });

      toast.success(
        emailSent
          ? "Account created."
          : "Account created. The verification email needs attention."
      );
    } catch (error) {
      const message = readError(error);
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!registrationResult?.email || resending) return;

    setResending(true);
    setResendMessage("");

    try {
      await resendVerification(registrationResult.email);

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

  const handleBackToRegister = () => {
    setRegistrationResult(null);
    setForm(INITIAL);
    setErrors({});
    setFormError("");
    setResendMessage("");
  };

  const busy = submitting || actionLoading;


  if (registrationResult) {
    return (
      <div className={styles.successPanel}>
        <div className={styles.successIcon}>
          <CheckCircle2 size={30} strokeWidth={1.5} />
        </div>

        <h2 className={styles.title}>Check your inbox</h2>

        <p className={styles.successDescription}>
          Your account is ready. Open the link we sent to verify your email
          address.
        </p>

        <div className={styles.emailDisplay}>
          <Mail size={18} />
          <span>{registrationResult.email}</span>
        </div>

        {registrationResult.emailSent ? (
          <div className={styles.successNotice}>
            <CheckCircle2 size={17} />
            <span>Verification email sent.</span>
          </div>
        ) : (
          <div className={styles.warningNotice}>
            <span>
              Your account was created, but we could not send the verification
              email. Request another below.
            </span>
          </div>
        )}

        {resendMessage && (
          <p className={styles.resendMessage}>{resendMessage}</p>
        )}

        <button
          type="button"
          className={styles.submitButton}
          onClick={handleResend}
          disabled={resending}
        >
          {resending ? (
            <>
              <span className={styles.spinner} />
              Sending...
            </>
          ) : (
            <>
              <RefreshCw size={16} />
              Resend verification email
            </>
          )}
        </button>

        <button
          type="button"
          className={styles.textButton}
          onClick={handleBackToRegister}
        >
          Use another email address
        </button>

        <div className={styles.cardBottom}>
          <p>
            Already verified?
            <Link
              to="/login"
              state={{ registered: true }}
              className={styles.switchLink}
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }


  const strength = STRENGTH[passwordScore];

  return (
    <div className={styles.registerCompact} data-auth-compact="true">
      <header className={styles.header}>
        <h2 className={styles.title}>Create your account</h2>
        <p className={styles.subtitle}>
          Book faster and keep every stay in one place.
        </p>
      </header>

      {formError && (
        <div className={styles.formAlert} role="alert">
          <span className={styles.alertIcon}>!</span>
          <p>{formError}</p>
        </div>
      )}

      <form
        className={`${styles.form} ${styles.formCompact}`}
        onSubmit={handleSubmit}
        noValidate
      >
        <Field
          id="register-name"
          label="Full name"
          icon={User}
          value={form.name}
          onChange={update("name")}
          placeholder="Your full name"
          error={errors.name}
          autoComplete="name"
        />

        <Field
          id="register-email"
          label="Email address"
          icon={Mail}
          type="email"
          value={form.email}
          onChange={update("email")}
          placeholder="you@example.com"
          error={errors.email}
          autoComplete="email"
        />

        <Field
          id="register-phone"
          label="Phone number"
          optional
          icon={Phone}
          type="tel"
          value={form.phone}
          onChange={update("phone")}
          placeholder="+92 300 1234567"
          error={errors.phone}
          autoComplete="tel"
        />

        <div className={styles.passwordGroup}>
          <Field
            id="register-password"
            label="Password"
            icon={Lock}
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={update("password")}
            placeholder="Min. 8 characters"
            error={errors.password}
            autoComplete="new-password"
            rightElement={
              <PasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
              />
            }
          />

          {form.password && (
            <div className={styles.passwordStrength}>
              <div className={styles.strengthBars}>
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    style={{
                      background:
                        index < passwordScore
                          ? strength.tone
                          : "rgba(255,255,255,0.12)",
                    }}
                  />
                ))}
              </div>

              <span
                className={styles.strengthLabel}
                style={{ color: strength.tone }}
              >
                {strength.label}
              </span>
            </div>
          )}
        </div>

        <Field
          id="register-confirm"
          label="Confirm password"
          icon={Lock}
          type={showConfirm ? "text" : "password"}
          value={form.confirm}
          onChange={update("confirm")}
          placeholder="Repeat your password"
          error={errors.confirm}
          autoComplete="new-password"
          rightElement={
            <PasswordToggle
              visible={showConfirm}
              onToggle={() => setShowConfirm((value) => !value)}
            />
          }
        />

        <div className={styles.termsCell}>
          <label className={styles.termsLabel}>
            <input
              type="checkbox"
              checked={form.terms}
              onChange={update("terms")}
            />

            <span className={styles.customCheckbox}>
              <Check size={12} />
            </span>

            <span>
              I agree to the{" "}
              <Link to="/terms" className={styles.inlineLink}>
                Terms, Conditions
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className={styles.inlineLink}>
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {errors.terms && <p className={styles.fieldError}>{errors.terms}</p>}
        </div>

        <button type="submit" className={styles.submitButton} disabled={busy}>
          {busy ? (
            <>
              <span className={styles.spinner} />
              Creating account...
            </>
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <div className={styles.cardBottom}>
        <p>
          Already have an account?
          <Link to="/login" className={styles.switchLink}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}