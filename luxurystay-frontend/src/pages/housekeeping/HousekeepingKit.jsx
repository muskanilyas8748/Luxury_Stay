import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, RefreshCw, Search, X } from "lucide-react";
import { toneStyle } from "./housekeepingUtils";
import styles from "./HousekeepingKit.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

export function Spinner({ size = 16 }) {
  return <span className={styles.spinner} style={{ "--s": `${size}px` }} aria-hidden="true" />;
}

export function Button({ variant = "primary", size = "md", icon: Icon, loading = false, children, className = "", ...rest }) {
  return (
    <button
      type="button"
      className={`${styles.btn} ${className}`}
      data-variant={variant}
      data-size={size}
      disabled={rest.disabled || loading}
      {...rest}
    >
      {loading ? <Spinner size={15} /> : Icon ? <Icon size={size === "sm" ? 14 : 16} strokeWidth={1.8} /> : null}
      {children}
    </button>
  );
}

export function Pill({ tone = "muted", dot = false, children }) {
  return (
    <span className={styles.pill} style={toneStyle(tone)} data-dot={dot || undefined}>
      {children}
    </span>
  );
}

export function PageHero(props) {
  return <Masthead {...props} />;
}

export function StatTile({ icon: Icon, label, value, hint, tone = "gold", index = 0, loading = false }) {
  return (
    <article className={styles.stat} style={{ ...toneStyle(tone), "--i": index }}>
      <span className={styles.statIcon}>{Icon && <Icon size={20} strokeWidth={1.6} />}</span>
      <div>
        <p className={styles.statLabel}>{label}</p>
        <strong className={styles.statValue}>{loading ? "–" : value}</strong>
        {hint && <small className={styles.statHint}>{hint}</small>}
      </div>
    </article>
  );
}

export function Segmented({ label, value, onChange, options }) {
  return (
    <div className={styles.segmented} role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          data-active={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, label }) {
  return (
    <label className={styles.search}>
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function RefreshButton({ onClick, loading }) {
  return (
    <Button variant="soft" icon={RefreshCw} onClick={onClick} loading={loading}>
      Refresh
    </Button>
  );
}

export function EmptyBlock({ icon: Icon, title, text, action }) {
  return (
    <div className={styles.empty}>
      <span>{Icon && <Icon size={28} strokeWidth={1.3} />}</span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }) {
  return (
    <div className={styles.error} role="alert">
      <AlertTriangle size={22} strokeWidth={1.5} />
      <div>
        <h3>We could not load this page</h3>
        <p>{message || "Something went wrong. Please try again."}</p>
      </div>
      {onRetry && (
        <Button variant="soft" icon={RefreshCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Notice({ tone = "warn", children }) {
  return (
    <p className={styles.notice} style={toneStyle(tone)} role="status">
      <AlertTriangle size={15} /> {children}
    </p>
  );
}

export function SkeletonGrid({ count = 3, height = 220 }) {
  return (
    <div className={styles.skeletons} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, n) => (
        <span key={n} style={{ "--h": `${height}px`, "--i": n }} />
      ))}
    </div>
  );
}

export function LiveDot({ at }) {
  return (
    <span className={styles.live} title="This page refreshes by itself every 30 seconds">
      <i /> Live
      {at ? ` · ${new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}
    </span>
  );
}

export function Sheet({ open, onClose, title, subtitle, icon: Icon, size = "md", busy = false, children, footer }) {
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  const panelRef = useRef(null);

  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape" && !busyRef.current) closeRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.scrim}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.();
      }}
    >
      <section ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={styles.sheet} data-size={size}>
        <header className={styles.sheetHead}>
          {Icon && (
            <span className={styles.sheetIcon}>
              <Icon size={20} strokeWidth={1.5} />
            </span>
          )}
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className={styles.sheetClose} onClick={onClose} disabled={busy} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className={styles.sheetBody}>{children}</div>
        {footer && <footer className={styles.sheetFoot}>{footer}</footer>}
      </section>
    </div>,
    document.body
  );
}

export function Field({ label, hint, error, required, children }) {
  return (
    <label className={styles.field} data-invalid={Boolean(error) || undefined}>
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {children}
      {error ? <small role="alert">{error}</small> : hint ? <small data-hint="true">{hint}</small> : null}
    </label>
  );
}