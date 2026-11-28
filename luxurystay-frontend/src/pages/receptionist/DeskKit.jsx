import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, RefreshCw, Search, X } from "lucide-react";
import { initials } from "./receptionUtils";
import styles from "./DeskKit.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

export function Page({ children }) {
  return <div className={styles.page}>{children}</div>;
}

export function PageHeader(props) {
  return <Masthead {...props} />;
}

export function StatCard({ icon: Icon, label, value, hint, tone = "gold", index = 0 }) {
  return (
    <article className={styles.stat} data-tone={tone} style={{ "--i": index }}>
      <span className={styles.statIcon}>{Icon && <Icon size={20} strokeWidth={1.6} />}</span>
      <div>
        <p className={styles.statLabel}>{label}</p>
        <strong className={styles.statValue}>{value}</strong>
        {hint && <small className={styles.statHint}>{hint}</small>}
      </div>
    </article>
  );
}

export function Badge({ tone = "muted", children }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <i />
      {children}
    </span>
  );
}

export function Avatar({ name, size = 40 }) {
  return (
    <span className={styles.avatar} style={{ "--size": `${size}px` }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Person({ name, sub }) {
  return (
    <div className={styles.person}>
      <Avatar name={name} size={38} />
      <div>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

export function Spinner({ label = "Loading" }) {
  return (
    <div className={styles.spinnerWrap} role="status" aria-label={label}>
      <span className={styles.spinner} />
    </div>
  );
}

export function Skeleton({ rows = 5 }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ "--i": i }} />
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>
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
    <div className={styles.errorBox} role="alert">
      <AlertTriangle size={22} strokeWidth={1.5} />
      <div>
        <strong>Something went wrong</strong>
        <p>{message || "The information could not be loaded."}</p>
      </div>
      {onRetry && (
        <Btn variant="ghost" size="sm" icon={RefreshCw} onClick={onRetry}>
          Try again
        </Btn>
      )}
    </div>
  );
}

export function Notice({ tone = "info", icon: Icon = AlertTriangle, children }) {
  return (
    <div className={styles.notice} data-tone={tone} role="note">
      <Icon size={17} strokeWidth={1.6} />
      <div>{children}</div>
    </div>
  );
}

export function Btn({ variant = "gold", size = "md", icon: Icon, loading = false, children, className = "", ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      className={`${styles.btn} ${className}`}
      data-variant={variant}
      data-size={size}
    >
      {loading ? <span className={styles.btnSpin} /> : Icon ? <Icon size={size === "sm" ? 14 : 16} strokeWidth={1.8} /> : null}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, required, span, children }) {
  const id = useId();
  return (
    <div className={styles.field} data-span={span} data-invalid={error ? "true" : undefined}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && <b aria-hidden="true"> *</b>}
        </label>
      )}
      {typeof children === "function" ? children(id) : children}
      {error ? <small className={styles.fieldError}>{error}</small> : hint ? <small className={styles.hint}>{hint}</small> : null}
    </div>
  );
}

export function Input({ className = "", ...props }) {
  return <input {...props} className={`${styles.control} ${className}`} />;
}

export function Select({ className = "", children, ...props }) {
  return (
    <select {...props} className={`${styles.control} ${styles.select} ${className}`}>
      {children}
    </select>
  );
}

export function Textarea({ className = "", rows = 3, ...props }) {
  return <textarea rows={rows} {...props} className={`${styles.control} ${styles.textarea} ${className}`} />;
}

export function FormGrid({ children }) {
  return <div className={styles.formGrid}>{children}</div>;
}

export function SearchBox({ value, onChange, placeholder = "Search…", label = "Search" }) {
  return (
    <label className={styles.search}>
      <Search size={16} strokeWidth={1.6} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
    </label>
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
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <em>{option.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          className={styles.tab}
          data-active={value === tab.value}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
          {tab.count !== undefined && <em>{tab.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, pages, total, onPage, noun = "records" }) {
  if (!total) return null;
  return (
    <nav className={styles.pager} aria-label="Pagination">
      <span>
        {total} {noun}
      </span>
      {pages > 1 && (
        <div>
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          <strong>
            {page} / {pages}
          </strong>
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </nav>
  );
}

export function Modal({ open, title, subtitle, onClose, children, footer, size = "md" }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose?.();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <section className={styles.modal} data-size={size} role="dialog" aria-modal="true" aria-label={title}>
        <header className={styles.modalHead}>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className={styles.modalBody}>{children}</div>
        {footer && <footer className={styles.modalFoot}>{footer}</footer>}
      </section>
    </div>,
    document.body
  );
}

export function Confirm({ open, title, text, confirmLabel = "Confirm", cancelLabel = "Keep", tone = "danger", busy, onConfirm, onCancel, children }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={busy ? undefined : onCancel}
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Btn>
          <Btn variant={tone} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Btn>
        </>
      }
    >
      {text && <p className={styles.confirmText}>{text}</p>}
      {children}
    </Modal>
  );
}

export function Facts({ items }) {
  return (
    <dl className={styles.facts}>
      {items
        .filter(Boolean)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? "–"}</dd>
          </div>
        ))}
    </dl>
  );
}
