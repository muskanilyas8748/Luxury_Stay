import { forwardRef } from "react";
import styles from "./Button.module.css";

const Button = forwardRef(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    disabled = false,
    leftIcon,
    rightIcon,
    iconOnly = false,
    fullWidth = false,
    type = "button",
    className = "",
    children,
    ...rest
  },
  ref
) {
  const classes = [
    styles.btn,
    styles[variant],
    styles[size],
    iconOnly && styles.iconOnly,
    fullWidth && styles.full,
    loading && styles.loading,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <span className={styles.shine} aria-hidden="true" />
      <span className={styles.content}>
        {loading ? (
          <span className={styles.spinner} aria-hidden="true" />
        ) : (
          leftIcon && <span className={styles.icon}>{leftIcon}</span>
        )}
        {children != null && children !== false && <span className={styles.label}>{children}</span>}
        {!loading && rightIcon && <span className={`${styles.icon} ${styles.iconRight}`}>{rightIcon}</span>}
      </span>
    </button>
  );
});

export default Button;