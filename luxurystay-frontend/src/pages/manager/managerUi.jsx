import { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, Inbox, RefreshCw, Search, Star, UserCheck } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { managerApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import Pagination from "../../components/common/Pagination/Pagination";
import { errorText, idOf, initialOf, titleCase } from "./managerHelpers";
import styles from "./managerUi.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function useCountUp(target) {
  const [value, setValue] = useState(0);
  const [reduced] = useState(prefersReducedMotion);

  useEffect(() => {
    if (reduced || !Number.isFinite(target)) return undefined;
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / 1000);
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  return reduced ? target : value;
}

export function Page({ children }) {
  return <div className={styles.page}>{children}</div>;
}

export function PageHeader(props) {
  return <Masthead {...props} />;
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

export function StatCard({ icon: Icon, label, value, hint, tone = "gold", index = 0 }) {
  const isNumber = typeof value === "number" && Number.isFinite(value);
  const counted = useCountUp(isNumber ? value : NaN);
  const shown = isNumber ? counted.toLocaleString("en-US") : (value ?? "–");

  return (
    <article className={styles.stat} data-tone={tone} style={{ "--i": index }}>
      {Icon && (
        <span className={styles.statIcon}>
          <Icon size={20} strokeWidth={1.5} />
        </span>
      )}
      <p className={styles.statValue}>{shown}</p>
      <p className={styles.statLabel}>{label}</p>
      {hint && <p className={styles.statHint}>{hint}</p>}
    </article>
  );
}

export function Badge({ tone = "muted", children }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <i /> {children}
    </span>
  );
}

export function Avatar({ name, size = 40 }) {
  return (
    <span className={styles.avatar} style={{ "--s": `${size}px` }} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}

export function Person({ name, sub }) {
  return (
    <div className={styles.person}>
      <Avatar name={name} />
      <div>
        <strong>{name || "–"}</strong>
        {sub ? <span>{sub}</span> : null}
      </div>
    </div>
  );
}

export function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

export function Stars({ value = 0, size = 15 }) {
  const rating = Math.round(Number(value) || 0);
  return (
    <span className={styles.stars} role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={1.5} data-on={n <= rating} />
      ))}
    </span>
  );
}

export function IconButton({ icon: Icon, label, onClick, tone = "default", disabled = false }) {
  return (
    <button
      type="button"
      className={styles.iconBtn}
      data-tone={tone}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      <Icon size={16} strokeWidth={1.6} />
    </button>
  );
}

export function DetailList({ rows }) {
  return (
    <dl className={styles.details}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value === undefined || value === null || value === "" ? "–" : value}</dd>
        </div>
      ))}
    </dl>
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
          {option.count !== undefined && <small>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className={styles.search}>
      <Search size={17} strokeWidth={1.6} aria-hidden="true" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

export function SelectBox({ value, onChange, options, label }) {
  return (
    <label className={styles.selectBox}>
      {label && <span>{label}</span>}
      <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toolbar({ children }) {
  return <div className={styles.toolbar}>{children}</div>;
}

export function EmptyState({ title = "Nothing here", text = "Items that match these filters will show up here.", icon: Icon = Inbox }) {
  return (
    <div className={styles.state}>
      <span className={styles.stateIcon}>
        <Icon size={26} strokeWidth={1.3} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.state} data-error="true" role="alert">
      <span className={styles.stateIcon}>
        <AlertTriangle size={26} strokeWidth={1.3} />
      </span>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          <RefreshCw size={15} /> Try again
        </button>
      )}
    </div>
  );
}

function TableSkeleton({ rows = 6 }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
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

export function DataTable({
  columns,
  rows,
  loading,
  error,
  hasData,
  onRetry,
  page = 1,
  pages = 1,
  total,
  limit = 10,
  onPage,
  actions,
  emptyTitle,
  emptyText,
}) {
  if (loading && !hasData) return <TableSkeleton />;
  if (error && !hasData) return <ErrorState message={errorText(error)} onRetry={onRetry} />;
  if (rows.length === 0) return <EmptyState title={emptyTitle} text={emptyText} />;

  return (
    <>
      <div className={styles.tableWrap} data-dim={loading ? "true" : undefined}>
        <table className={styles.table}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} style={{ textAlign: column.align }}>
                  {column.label}
                </th>
              ))}
              {actions && <th className={styles.actionsHead}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={idOf(row) ?? index} style={{ "--i": index }}>
                {columns.map((column) => (
                  <td key={column.key} data-label={column.label} style={{ textAlign: column.align }}>
                    {column.render(row)}
                  </td>
                ))}
                {actions && (
                  <td className={styles.actionsCell} data-label="Actions">
                    <div>{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onPage && pages > 0 && (
        <div className={styles.pager}>
          <Pagination page={page} totalPages={pages} totalItems={total} limit={limit} limits={[limit]} onPageChange={onPage} />
        </div>
      )}
    </>
  );
}

export function FormGrid({ children, id, onSubmit }) {
  if (!onSubmit) {
    return <div className={styles.formGrid}>{children}</div>;
  }
  return (
    <form id={id} className={styles.formGrid} onSubmit={onSubmit} noValidate>
      {children}
    </form>
  );
}

export function Field({
  label,
  type = "text",
  value,
  onChange,
  options = [],
  placeholder,
  hint,
  required = false,
  disabled = false,
  span = "half",
  emptyLabel,
  rows = 3,
  min,
  max,
  step,
  maxLength,
}) {
  const id = useId();
  const common = {
    id,
    value: value ?? "",
    disabled,
    required,
    onChange: (event) => onChange(event.target.value),
  };

  return (
    <div className={styles.field} data-span={span}>
      <label htmlFor={id}>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </label>
      {type === "select" ? (
        <select {...common}>
          {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea {...common} rows={rows} placeholder={placeholder} maxLength={maxLength} />
      ) : (
        <input {...common} type={type} placeholder={placeholder} min={min} max={max} step={step} maxLength={maxLength} />
      )}
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function AssignModal({ title, subtitle, roles, currentId, onSubmit, onClose }) {
  const staff = useFetch(() => managerApi.staff({ isActive: "true" }), []);
  const [selected, setSelected] = useState(currentId ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const options = useMemo(
    () =>
      (staff.data?.staff ?? [])
        .filter((member) => roles.includes(member.role))
        .map((member) => ({
          value: idOf(member),
          label: `${member.name} · ${titleCase(member.role)} · ${member.openWork?.total ?? 0} open`,
        })),
    [staff.data, roles]
  );

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!selected) return setFormError("Choose a staff member first.");
    setSaving(true);
    setFormError("");
    try {
      await onSubmit(selected);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title={title}
      subtitle={subtitle}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="assign-form" loading={saving} disabled={staff.loading || options.length === 0} leftIcon={<UserCheck size={16} />}>
            Assign
          </Button>
        </>
      }
    >
      <FormGrid id="assign-form" onSubmit={submit}>
        <FormBanner>{formError || (staff.error ? errorText(staff.error) : "")}</FormBanner>
        {!staff.loading && !staff.error && options.length === 0 && <p className={styles.banner}>No active staff members are available for this kind of work.</p>}
        <Field
          label="Staff member"
          type="select"
          required
          span="full"
          value={selected}
          onChange={(value) => {
            setSelected(value);
            setFormError("");
          }}
          emptyLabel={staff.loading ? "Loading staff…" : "Select staff"}
          options={options}
          hint="The number shows how many open jobs the person already has."
        />
      </FormGrid>
    </Modal>
  );
}
