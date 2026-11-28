import { Link } from "react-router-dom";

import styles from "./Logo.module.css";

export default function Logo({
  size,
  to,
  className = "",
  onClick,
  ...rest
}) {
  const classes = `${styles.logo} ${className}`.trim();
  const style = size ? { "--logo-size": size } : undefined;

  const content = (
    <>
      <span className={styles.lux}>Luxury</span>
      <span className={styles.stay}>
        S
        <span className={styles.t}>
          t
          <svg className={styles.moon} viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"
              style={{ fill: "var(--logo-moon)" }}
            />
            <path
              d="M6.6 13.6q1.5 1.7 3 0"
              fill="none"
              strokeWidth="1.1"
              strokeLinecap="round"
              style={{ stroke: "var(--logo-eye)" }}
            />
            <circle
              cx="6.2"
              cy="16.6"
              r="1.25"
              opacity=".75"
              style={{ fill: "var(--logo-cheek)" }}
            />
          </svg>
          <svg className={styles.zz} viewBox="0 0 24 24" aria-hidden="true">
            <g
              fill="none"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ stroke: "var(--logo-star)" }}
            >
              <path d="M3 11h7l-7 8.5h7" />
              <path d="M14 2.5h5.5L14 9h5.5" />
            </g>
          </svg>
        </span>
        a
        <span className={styles.y}>
          y
          <svg className={`${styles.tag} ${styles.tagBack}`} viewBox="0 0 30 55" aria-hidden="true">
            <path
              d="M15 1.8A4.6 5.3 0 0 1 15 12.4"
              fill="none"
              strokeWidth="1.5"
              strokeLinecap="round"
              style={{ stroke: "var(--logo-tagline)" }}
            />
          </svg>

          <svg className={styles.tag} viewBox="0 0 30 55" aria-hidden="true">
            <path
              d="M15 1.8A4.6 5.3 0 0 0 15 12.4"
              fill="none"
              strokeWidth="1.5"
              strokeLinecap="round"
              style={{ stroke: "var(--logo-tagline)" }}
            />
            <path
              d="M15 12.4 24 18.4V48a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V18.4Z"
              strokeWidth="1.6"
              strokeLinejoin="round"
              style={{
                fill: "var(--logo-tagfill)",
                stroke: "var(--logo-tagline)",
              }}
            />
            <circle
              cx="15"
              cy="20.5"
              r="1.7"
              strokeWidth=".8"
              style={{
                fill: "var(--logo-hole)",
                stroke: "var(--logo-tagline)",
              }}
            />
            <g
              fill="none"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ stroke: "var(--logo-tagkey)" }}
            >
              <circle cx="15" cy="31" r="3.6" />
              <path d="M15 34.6V45.5M15 40.5h4M15 44.5h3" />
            </g>
          </svg>

          <svg className={styles.tw} viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 0C12.8 7.2 16.8 11.2 24 12 16.8 12.8 12.8 16.8 12 24 11.2 16.8 7.2 12.8 0 12 7.2 11.2 11.2 7.2 12 0Z"
            />
          </svg>
        </span>
      </span>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={classes}
        style={style}
        aria-label="LuxuryStay"
        onClick={onClick}
        {...rest}
      >
        {content}
      </Link>
    );
  }

  return (
    <span className={classes} style={style} role="img" aria-label="LuxuryStay" {...rest}>
      {content}
    </span>
  );
}
