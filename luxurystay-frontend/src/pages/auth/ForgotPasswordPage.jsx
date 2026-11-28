import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { toast } from "react-hot-toast";

import { forgotPassword } from "../../api/authApi";
import styles from "./ForgotPassword.module.css";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      toast.error("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      const response = await forgotPassword(normalizedEmail);

      toast.success(
        response?.data?.message ||
          "If an eligible account exists, a reset link will be sent."
      );

      setSubmitted(true);
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          "Unable to send reset link. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <Link to="/login" className={styles.backLink}>
          <ArrowLeft size={16} />
          <span>Back to login</span>
        </Link>

        <div className={styles.headRow}>
          <div className={styles.iconWrapper}>
            {submitted ? <ShieldCheck size={24} /> : <Mail size={24} />}
          </div>

          <span className={styles.eyebrow}>ACCOUNT RECOVERY</span>
        </div>

        <h1 className={styles.title}>
          {submitted ? "Check your inbox" : "Forgot your password?"}
        </h1>

        <p className={styles.description}>
          {submitted
            ? "If an eligible account exists with this email, you will receive a password reset link. Please check your inbox."
            : "No worries. Enter the email address linked to your LuxuryStay account and we will send you a secure password reset link."}
        </p>

        {!submitted ? (
          <form onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label htmlFor="email">Email address</label>

              <div className={styles.inputWrapper}>
                <Mail size={18} strokeWidth={1.6} />

                <input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading}
            >
              {loading ? "Sending link..." : "Send reset link"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className={styles.submitButton}
            onClick={() => {
              setSubmitted(false);
              setEmail("");
            }}
          >
            Send to another email
          </button>
        )}

        <div className={styles.bottomText}>
          Remember your password?<Link to="/login">Sign in</Link>
        </div>

        <div className={styles.securityNote}>
          <ShieldCheck size={15} />
          <span>Your account security is our priority.</span>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;