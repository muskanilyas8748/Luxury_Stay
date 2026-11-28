import { useEffect, useState } from "react";
import { AlertTriangle, Inbox, RefreshCw, Search } from "lucide-react";
import Button from "../../components/common/Button/Button";
import styles from "./Extras.module.css";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export function useCountUp(target, duration = 1000) {
  const [value, setValue] = useState(0);
  const [reduced] = useState(reducedMotion);

  useEffect(() => {
    if (reduced || !Number.isFinite(target)) return undefined;
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduced]);

  return reduced || !Number.isFinite(target) ? target : value;
}

export function Page({ children }) {
  return <div className={styles.page}>{children}</div>;
}

export function Panel({ title, subtitle, action, children, flush = false }) {
  return (
    <section className={styles.panel}>
      {(title || action) && (
        <header className={styles.panelHead}>
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? styles.panelFlush : styles.panelBody}>{children}</div>
    </section>
  );
}

export function StatGrid({ children }) {
  return <div className={styles.statGrid}>{children}</div>;
}

export function Stat({ icon: Icon, label, value, hint, tone = "gold", index = 0, suffix = "" }) {
  const numeric = typeof value === "number";
  const counted = useCountUp(numeric ? value : NaN);
  return (
    <article className={styles.stat} data-tone={tone} style={{ "--i": index }}>
      {Icon && (
        <span className={styles.statIcon}>
          <Icon size={19} strokeWidth={1.5} />
        </span>
      )}
      <p className={styles.statValue}>
        {numeric ? counted.toLocaleString("en-US") : (value ?? "–")}
        {numeric && suffix}
      </p>
      <p className={styles.statLabel}>{label}</p>
      {hint && <p className={styles.statHint}>{hint}</p>}
    </article>
  );
}

export function Pill({ tone = "muted", children }) {
  return (
    <span className={styles.pill} data-tone={tone}>
      <i /> {children}
    </span>
  );
}

export function Chips({ options, value, onChange, label = "Filter" }) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.chip}
          data-active={value === option.value}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && option.count !== null && <small>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className={styles.search}>
      <Search size={16} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function SelectBox({ value, onChange, options, label }) {
  return (
    <select className={styles.select} value={value} aria-label={label} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function Toolbar({ children }) {
  return <div className={styles.toolbar}>{children}</div>;
}

export function EmptyState({ icon: Icon = Inbox, title = "Nothing here yet", text, action }) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>
        <Icon size={26} strokeWidth={1.4} />
      </span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.state} role="alert">
      <span className={styles.stateIcon} data-tone="bad">
        <AlertTriangle size={26} strokeWidth={1.4} />
      </span>
      <h3>Something went wrong</h3>
      <p>{message || "We could not load this page."}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" leftIcon={<RefreshCw size={15} />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }) {
  return (
    <div className={styles.skeleton} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ "--i": i }} />
      ))}
    </div>
  );
}

export function FormBanner({ children }) {
  if (!children) return null;
  return (
    <p className={styles.banner} role="alert">
      <AlertTriangle size={16} /> {children}
    </p>
  );
}

export function Field({ label, hint, required, span = "half", children }) {
  return (
    <label className={styles.field} data-span={span}>
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function FormGrid({ id, onSubmit, children }) {
  return (
    <form id={id} className={styles.formGrid} onSubmit={onSubmit} noValidate>
      {children}
    </form>
  );
}

export const initialOf = (name) => String(name ?? "?").trim().charAt(0).toUpperCase() || "?";

export const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const isoDay = (date = new Date()) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const addDaysIso = (iso, days) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

export const mondayOf = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDaysIso(iso, dow === 0 ? -6 : 1 - dow);
};

export const dayParts = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: date.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
    day: d,
    month: date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
    long: date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
  };
};

export const errorMessage = (error) => (typeof error === "string" ? error : error?.message || "Something went wrong.");
