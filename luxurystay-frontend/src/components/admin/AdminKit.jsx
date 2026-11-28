import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { toList } from "../../api/adminApi";
import { idOf } from "./adminUtils";
import styles from "./AdminKit.module.css";
import Masthead from "../common/Masthead/Masthead";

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
      const progress = Math.min(1, (now - start) / 1100);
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
      {String(name ?? "?").trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function Person({ name, sub, initial }) {
  return (
    <div className={styles.person}>
      <Avatar name={initial ?? name} />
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

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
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
      <p>{message || "We could not load this data."}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-pill" onClick={onRetry}>
          <RefreshCw size={16} /> Try again
        </button>
      )}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children, footer, size = "md" }) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add("no-scroll");
    const onKey = (event) => {
      if (event.key === "Escape") closeRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("no-scroll");
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={styles.modal} data-size={size} role="dialog" aria-modal="true" aria-label={title}>
        <header className={styles.modalHead}>
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className={styles.iconBtn} onClick={() => onClose?.()} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className={styles.modalBody}>{children}</div>
        {footer && <footer className={styles.modalFoot}>{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = "Delete", busy, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      title={title}
      size="sm"
      onClose={busy ? undefined : onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-pill" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn-primary btn-pill ${styles.danger}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Trash2 size={16} />} {confirmLabel}
          </button>
        </>
      }
    >
      <p className={styles.confirmText}>{text}</p>
    </Modal>
  );
}

export function FieldInput({ field, value, onChange, error }) {
  const id = `field-${field.name}`;
  const common = {
    id,
    name: field.name,
    disabled: field.disabled,
    placeholder: field.placeholder,
    "aria-invalid": Boolean(error),
  };

  let control;
  if (field.type === "textarea") {
    control = (
      <textarea rows={field.rows ?? 4} value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...common} />
    );
  } else if (field.type === "select") {
    control = (
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} {...common}>
        {field.emptyLabel !== undefined && <option value="">{field.emptyLabel}</option>}
        {(field.options ?? []).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (field.type === "switch") {
    control = (
      <label className={styles.switch}>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} {...common} />
        <span aria-hidden="true" />
        <em>{field.switchLabel}</em>
      </label>
    );
  } else {
    control = (
      <input
        type={field.type ?? "text"}
        value={value ?? ""}
        min={field.min}
        max={field.max}
        step={field.step}
        autoComplete={field.autoComplete ?? "off"}
        onChange={(e) => onChange(e.target.value)}
        {...common}
      />
    );
  }

  return (
    <div className={styles.field} data-span={field.span} data-error={Boolean(error)}>
      {field.type === "switch" ? (
        <span className={styles.fieldLabel}>{field.label}</span>
      ) : (
        <label htmlFor={id} className={styles.fieldLabel}>
          {field.label}
          {field.required && <b> *</b>}
        </label>
      )}
      {control}
      {error ? (
        <small className={styles.fieldError} role="alert">
          {error}
        </small>
      ) : (
        field.hint && <small className={styles.fieldHint}>{field.hint}</small>
      )}
    </div>
  );
}

const PAGE_SIZE = 8;

export function CrudPage({
  eyebrow,
  title,
  accent,
  subtitle,
  singular,
  api,
  listKey,
  columns,
  fields,
  toForm,
  toPayload,
  validate,
  filters = [],
  searchText,
  canDelete = () => true,
  modalSize = "md",
  emptyText,
}) {
  const { data, loading, error, refetch } = useFetch(() => api.list(), []);
  const rows = useMemo(() => toList(data, listKey), [data, listKey]);
  const noun = singular.toLowerCase();

  const [search, setSearch] = useState("");
  const [active, setActive] = useState({});
  const [page, setPage] = useState(1);

  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const isEdit = Boolean(editor?.row);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (query && !String(searchText?.(row) ?? "").toLowerCase().includes(query)) return false;
      return filters.every((filter) => {
        const value = active[filter.key] ?? "all";
        return value === "all" || filter.match(row, value);
      });
    });
  }, [rows, search, active, filters, searchText]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const from = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(from, from + PAGE_SIZE);

  const openEditor = (row = null) => {
    setEditor({ row });
    setForm(toForm(row));
    setErrors({});
    setFormError("");
  };
  const closeEditor = () => {
    if (!saving) setEditor(null);
  };
  const setField = (name) => (value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
    setFormError("");
  };

  const visibleFields = fields.filter((field) => !field.when || field.when(form, isEdit));

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const found = {};
    for (const field of visibleFields) {
      const value = form[field.name];
      if (field.required && (value === undefined || value === null || String(value).trim() === "")) {
        found[field.name] = `${field.label} is required.`;
      }
    }
    Object.assign(found, validate?.(form, isEdit) ?? {});
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");
    try {
      const payload = toPayload(form, isEdit);
      if (isEdit) await api.update(idOf(editor.row), payload);
      else await api.create(payload);
      toast.success(isEdit ? `${singular} updated.` : `${singular} created.`);
      setEditor(null);
      refetch?.();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    setRemoving(true);
    try {
      await api.remove(idOf(target));
      toast.success(`${singular} deleted.`);
      setTarget(null);
      refetch?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const createButton = (
    <button type="button" className="btn btn-primary btn-pill" onClick={() => openEditor()}>
      <Plus size={16} /> Add {noun}
    </button>
  );

  return (
    <Page>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        accent={accent}
        subtitle={subtitle}
        actions={
          <>
            <button type="button" className="btn btn-secondary btn-pill" onClick={() => refetch?.()}>
              <RefreshCw size={16} /> Refresh
            </button>
            {createButton}
          </>
        }
      />

      <section className={styles.card}>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              placeholder={`Search ${noun}s`}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label={`Search ${noun}s`}
            />
          </label>
          {filters.map((filter) => (
            <Chips
              key={filter.key}
              label={filter.label}
              options={filter.options}
              value={active[filter.key] ?? "all"}
              onChange={(value) => {
                setActive((prev) => ({ ...prev, [filter.key]: value }));
                setPage(1);
              }}
            />
          ))}
        </div>

        {loading && (
          <div className={styles.skeletons} aria-busy="true">
            {[0, 1, 2, 3, 4].map((n) => (
              <span key={n} />
            ))}
          </div>
        )}

        {!loading && error && <ErrorState message={getErrorMessage(error)} onRetry={() => refetch?.()} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            title={`No ${noun}s yet`}
            text={emptyText ?? `Add your first ${noun} to get started.`}
            action={createButton}
          />
        )}

        {!loading && !error && rows.length > 0 && filtered.length === 0 && (
          <EmptyState title="No matches" text="Try a different search or filter." />
        )}

        {!loading && !error && visible.length > 0 && (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                    <th className={styles.actionsHead}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, index) => (
                    <tr key={idOf(row) ?? `row-${from + index}`} style={{ "--i": index }}>
                      {columns.map((column) => (
                        <td key={column.key}>{column.render(row)}</td>
                      ))}
                      <td className={styles.actionsCell}>
                        <button type="button" className={styles.iconBtn} onClick={() => openEditor(row)} aria-label="Edit">
                          <Pencil size={16} />
                        </button>
                        {canDelete(row) && (
                          <button
                            type="button"
                            className={`${styles.iconBtn} ${styles.iconDanger}`}
                            onClick={() => setTarget(row)}
                            aria-label="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className={styles.pager}>
              <p>
                Showing {from + 1}–{Math.min(from + PAGE_SIZE, filtered.length)} of {filtered.length}
              </p>
              <div>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setPage(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={18} />
                </button>
                <span>
                  {safePage} / {pageCount}
                </span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setPage(safePage + 1)}
                  disabled={safePage >= pageCount}
                  aria-label="Next page"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </footer>
          </>
        )}
      </section>

      <Modal
        open={Boolean(editor)}
        size={modalSize}
        title={isEdit ? `Edit ${noun}` : `New ${noun}`}
        subtitle={isEdit ? "Update the details and save." : "Fill in the details below."}
        onClose={closeEditor}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-pill" onClick={closeEditor} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="crud-form" className="btn btn-primary btn-pill" disabled={saving}>
              {saving ? <Spinner /> : null} {isEdit ? "Save changes" : `Create ${noun}`}
            </button>
          </>
        }
      >
        <form id="crud-form" className={styles.formGrid} onSubmit={submit} noValidate>
          {formError && (
            <p className={styles.banner} role="alert">
              <AlertTriangle size={16} /> {formError}
            </p>
          )}
          {visibleFields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              value={form[field.name]}
              onChange={setField(field.name)}
              error={errors[field.name]}
            />
          ))}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(target)}
        title={`Delete this ${noun}?`}
        text="This action cannot be undone."
        busy={removing}
        onConfirm={confirmRemove}
        onCancel={() => setTarget(null)}
      />
    </Page>
  );
}