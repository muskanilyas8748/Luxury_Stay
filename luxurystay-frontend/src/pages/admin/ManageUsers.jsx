import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  UserX,
  Users,
  X,
  Mail,
  Phone,
  CalendarDays,
  SlidersHorizontal,
  LockKeyhole,
  CheckCircle2,
  CircleDot,
  Sparkles,
  Fingerprint,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { USER_ROLES, usersApi } from "../../api/adminPanelApi";
import {
  formatDate,
  idOf,
  titleCase,
} from "../../components/admin/adminUtils";
import {
  errorText,
  useListQuery,
} from "./adminHelpers";

import styles from "./ManageUsers.module.css";

const PAGE_SIZE = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STAFF_PASSWORD_ROLES = [
  "manager",
  "receptionist",
  "housekeeping",
  "maintenance",
];

const ROLE_TONE = {
  admin: "gold",
  manager: "info",
  receptionist: "ok",
  housekeeping: "warn",
  maintenance: "brown",
  guest: "muted",
};

const ROLE_OPTIONS = USER_ROLES.map((value) => ({
  value,
  label: titleCase(value),
}));

const GROUP_LABELS = {
  reports: "Reports",
  settings: "Settings",
  notifications: "Notifications",
  rooms: "Rooms",
  room_types: "Room types",
  feedback: "Feedback",
  guests: "Guests",
  reservations: "Reservations",
  stays: "Stays",
  invoices: "Invoices",
  payments: "Payments",
  housekeeping: "Housekeeping",
  maintenance: "Maintenance",
  services: "Guest service requests",
  service_catalog: "Service catalogue",
};

const sameId = (a, b) =>
  a != null &&
  b != null &&
  String(a) === String(b);

const initials = (name) =>
  String(name ?? "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 1)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";


function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

function Badge({ tone = "muted", children }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <i />
      {children}
    </span>
  );
}

function Person({ name, sub, tone = "muted" }) {
  return (
    <div className={styles.person}>
      <span className={styles.avatar} data-tone={tone}>
        {initials(name)}
        <span className={styles.avatarDot} />
      </span>

      <div className={styles.personInfo}>
        <strong>{name || "Unnamed user"}</strong>
        <small>
          <Mail size={12} />
          {sub || "No email provided"}
        </small>
      </div>
    </div>
  );
}

function FormBanner({ children }) {
  if (!children) return null;

  return (
    <div className={styles.banner} role="alert">
      <AlertTriangle size={17} />
      <span>{children}</span>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.state} data-kind="error">
      <span className={styles.stateIcon}>
        <AlertTriangle size={25} />
      </span>

      <h3>Something went wrong</h3>
      <p>{message}</p>

      {onRetry && (
        <button
          type="button"
          className={styles.btnGhost}
          onClick={onRetry}
        >
          <RefreshCw size={15} />
          Try again
        </button>
      )}
    </div>
  );
}

function EmptyState({
  icon: Icon = Users,
  title,
  text,
  action,
}) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyArtwork}>
        <span className={styles.emptyRing} />
        <Icon size={30} strokeWidth={1.4} />
        <Sparkles className={styles.emptySparkle} size={15} />
      </div>

      <span className={styles.emptyEyebrow}>
        PEOPLE DIRECTORY
      </span>

      <h3>{title}</h3>
      <p>{text}</p>

      {action}
    </div>
  );
}

function TableSkeleton({ rows = 6 }) {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ "--i": i }}>
          <span />
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className={styles.searchBox}>
      <Search size={18} />

      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </label>
  );
}

function Chips({
  label,
  value,
  onChange,
  options,
  variant = "chips",
}) {
  return (
    <div
      className={styles.chips}
      data-variant={variant}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-on={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function PagerBar({ page, pages, total, limit, onPage }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const end = Math.min(pages, start + 4);

  const numbers = [];

  for (let n = start; n <= end; n += 1) {
    numbers.push(n);
  }

  return (
    <nav className={styles.pager} aria-label="Pagination">
      <div className={styles.pagerInfo}>
        <span className={styles.pagerLabel}>
          DIRECTORY RECORDS
        </span>

        <span>
          Showing <strong>{from}–{to}</strong> of{" "}
          <strong>{total}</strong> users
        </span>
      </div>

      {pages > 1 && (
        <div className={styles.pagerControls}>
          <button
            type="button"
            onClick={() => onPage(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={17} />
          </button>

          {numbers.map((n) => (
            <button
              key={n}
              type="button"
              data-on={n === page}
              aria-current={n === page ? "page" : undefined}
              onClick={() => onPage(n)}
            >
              {n}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onPage(page + 1)}
            disabled={page >= pages}
            aria-label="Next page"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </nav>
  );
}


function Field({ field, value, onChange, error }) {
  const [reveal, setReveal] = useState(false);

  const {
    name,
    label,
    type = "text",
    required,
    hint,
    options = [],
    disabled,
    autoComplete,
    span,
    switchLabel,
  } = field;

  const id = `user-field-${name}`;
  const isPassword = type === "password";

  return (
    <div
      className={styles.field}
      data-span={span}
      data-invalid={Boolean(error)}
    >
      {type === "switch" ? (
        <>
          <span className={styles.fieldLabel}>{label}</span>

          <label
            className={styles.switch}
            data-disabled={Boolean(disabled)}
          >
            <input
              type="checkbox"
              role="switch"
              checked={Boolean(value)}
              disabled={disabled}
              onChange={(event) =>
                onChange(event.target.checked)
              }
            />

            <span className={styles.switchTrack}>
              <i />
            </span>

            <span className={styles.switchText}>
              {switchLabel}
            </span>
          </label>
        </>
      ) : (
        <>
          <label className={styles.fieldLabel} htmlFor={id}>
            {label}
            {required && <b> *</b>}
          </label>

          {type === "select" ? (
            <select
              id={id}
              value={value}
              disabled={disabled}
              onChange={(event) =>
                onChange(event.target.value)
              }
            >
              {options.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <div className={styles.inputWrap}>
              <input
                id={id}
                name={name}
                type={
                  isPassword && reveal
                    ? "text"
                    : type
                }
                value={value}
                disabled={disabled}
                autoComplete={autoComplete}
                aria-invalid={Boolean(error)}
                onChange={(event) =>
                  onChange(event.target.value)
                }
              />

              {isPassword && (
                <button
                  type="button"
                  onClick={() =>
                    setReveal((prev) => !prev)
                  }
                  aria-label={
                    reveal
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  {reveal ? (
                    <EyeOff size={17} />
                  ) : (
                    <Eye size={17} />
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {error ? (
        <small className={styles.fieldError} role="alert">
          {error}
        </small>
      ) : hint ? (
        <small className={styles.fieldHint}>
          {hint}
        </small>
      ) : null}
    </div>
  );
}


function Modal({
  open,
  size = "md",
  title,
  subtitle,
  onClose,
  footer,
  children,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event) => {
      if (event.key === "Escape") {
        closeRef.current?.();
      }
    };

    document.addEventListener("keydown", onKey);
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closeRef.current?.();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        data-size={size}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className={styles.dialogHead}>
          <div className={styles.dialogTitleGroup}>
            <span className={styles.dialogIcon}>
              <Fingerprint size={20} />
            </span>

            <div>
              <span className={styles.dialogEyebrow}>
                LUXURYSTAY / ACCOUNT MANAGEMENT
              </span>

              <h2>{title}</h2>

              {subtitle && <p>{subtitle}</p>}
            </div>
          </div>

          <button
            type="button"
            className={styles.dialogClose}
            onClick={() => closeRef.current?.()}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.dialogBody}>
          {children}
        </div>

        {footer && (
          <footer className={styles.dialogFoot}>
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      size="sm"
      title={title}
      subtitle="Please review this action before continuing."
      onClose={() => !busy && onCancel()}
      footer={
        <>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>

          <button
            type="button"
            className={styles.btnDanger}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Trash2 size={16} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className={styles.confirmContent}>
        <span className={styles.confirmIcon}>
          <AlertTriangle size={27} />
        </span>

        <p>{text}</p>
      </div>
    </Modal>
  );
}


function UserFormModal({
  target,
  isSelf,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(target);

  // The admin can set a password for staff accounts only (and for their own).
  const canSetPassword =
    !isEdit ||
    isSelf ||
    STAFF_PASSWORD_ROLES.includes(target?.role);

  const [form, setForm] = useState(() => ({
    name: target?.name ?? "",
    email: target?.email ?? "",
    phone: target?.phone ?? "",
    role: target?.role ?? "receptionist",
    password: "",
    isActive: target
      ? target.isActive !== false
      : true,
  }));

  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (name) => (value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) =>
      previous[name]
        ? { ...previous, [name]: undefined }
        : previous,
    );

    setFormError("");
  };

  const submit = async (event) => {
    event.preventDefault();

    if (saving) return;

    const found = {};

    if (form.name.trim().length < 2) {
      found.name =
        "Name must contain at least 2 characters.";
    }

    if (!EMAIL_PATTERN.test(form.email.trim())) {
      found.email = "Enter a valid email address.";
    }

    if (!isEdit && form.password.length < 8) {
      found.password =
        "Password must contain at least 8 characters.";
    }

    if (
      isEdit &&
      canSetPassword &&
      form.password &&
      form.password.length < 8
    ) {
      found.password =
        "Password must contain at least 8 characters.";
    }

    setErrors(found);

    if (Object.keys(found).length) return;

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
    };

    if (form.password && canSetPassword) {
      payload.password = form.password;
    }

    if (!isSelf) {
      payload.role = form.role;

      if (isEdit) {
        payload.isActive = form.isActive;
      }
    }

    setSaving(true);
    setFormError("");

    try {
      if (isEdit) {
        await usersApi.update(idOf(target), payload);
      } else {
        await usersApi.create(payload);
      }

      toast.success(
        isEdit
          ? "User updated successfully."
          : "New user created successfully.",
      );

      onSaved();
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
      title={isEdit ? "Edit user" : "Create new user"}
      subtitle={
        isEdit
          ? "Update account information and access details."
          : "Add a new member to your hotel management team."
      }
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="user-form"
            className={styles.btnGold}
            disabled={saving}
          >
            {saving ? (
              <Spinner />
            ) : (
              <CheckCircle2 size={17} />
            )}
            {isEdit ? "Save changes" : "Create account"}
          </button>
        </>
      }
    >
      <form
        id="user-form"
        className={styles.formGrid}
        onSubmit={submit}
        noValidate
      >
        <FormBanner>{formError}</FormBanner>

        <div className={styles.formSectionTitle}>
          <UserRound size={16} />
          PERSONAL INFORMATION
        </div>

        <Field
          field={{
            name: "name",
            label: "Full name",
            required: true,
            autoComplete: "name",
          }}
          value={form.name}
          onChange={set("name")}
          error={errors.name}
        />

        <Field
          field={{
            name: "email",
            label: "Email address",
            type: "email",
            required: true,
            autoComplete: "off",
          }}
          value={form.email}
          onChange={set("email")}
          error={errors.email}
        />

        <Field
          field={{
            name: "phone",
            label: "Phone number",
            type: "tel",
            autoComplete: "tel",
          }}
          value={form.phone}
          onChange={set("phone")}
        />

        <Field
          field={{
            name: "role",
            label: "Account role",
            type: "select",
            required: true,
            options: ROLE_OPTIONS,
            disabled: isSelf,
            hint: isSelf
              ? "You cannot change your own role."
              : undefined,
          }}
          value={form.role}
          onChange={set("role")}
        />

        <div className={styles.formSectionTitle}>
          <LockKeyhole size={16} />
          SECURITY & ACCESS
        </div>

        <Field
          field={{
            name: "password",
            label: isEdit
              ? "New password"
              : "Account password",
            type: "password",
            required: !isEdit,
            disabled: !canSetPassword,
            autoComplete: "new-password",
            span: "full",
            hint: !canSetPassword
              ? "The admin can change staff passwords only. This account changes its own password from its profile."
              : isEdit
                ? "Leave empty to keep the existing password. Minimum 8 characters."
                : "Choose a secure password with at least 8 characters.",
          }}
          value={form.password}
          onChange={set("password")}
          error={errors.password}
        />

        {isEdit && (
          <Field
            field={{
              name: "isActive",
              label: "Account status",
              type: "switch",
              switchLabel:
                "This account is active and can sign in",
              span: "full",
              disabled: isSelf,
              hint: isSelf
                ? "You cannot deactivate your own account."
                : undefined,
            }}
            value={form.isActive}
            onChange={set("isActive")}
          />
        )}
      </form>
    </Modal>
  );
}


function PermissionsModal({ target, onClose }) {
  const id = idOf(target);

  const catalogState = useFetch(
    () => usersApi.permissionCatalog(),
    [],
  );

  const currentState = useFetch(
    () => usersApi.getPermissions(id),
    [id],
  );

  const [extras, setExtras] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loading =
    catalogState.loading || currentState.loading;

  const loadError =
    catalogState.error || currentState.error;

  const roleDefaults = useMemo(
    () =>
      new Set(
        currentState.data?.rolePermissions ?? [],
      ),
    [currentState.data],
  );

  const savedExtras = useMemo(
    () => currentState.data?.extraPermissions ?? [],
    [currentState.data],
  );

  const selected = useMemo(
    () => new Set(extras ?? savedExtras),
    [extras, savedExtras],
  );

  const groups = useMemo(() => {
    const map = new Map();

    for (
      const item of
      catalogState.data?.permissions ?? []
    ) {
      const group = item.key.split(".")[0];

      if (!map.has(group)) {
        map.set(group, []);
      }

      map.get(group).push(item);
    }

    return [...map.entries()];
  }, [catalogState.data]);

  const dirty =
    extras !== null &&
    (
      extras.length !== savedExtras.length ||
      extras.some((key) => !savedExtras.includes(key))
    );

  const effectiveCount = new Set([
    ...roleDefaults,
    ...selected,
  ]).size;

  const toggle = (key) => {
    const next = new Set(selected);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    setExtras([...next]);
    setFormError("");
  };

  const save = async () => {
    if (saving) return;

    setSaving(true);
    setFormError("");

    try {
      await usersApi.setPermissions(
        id,
        [...selected].filter(
          (key) => !roleDefaults.has(key),
        ),
      );

      toast.success("Permissions updated.");
      onClose();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title="Access permissions"
      subtitle={`${target?.name ?? "User"} · ${titleCase(target?.role)}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="button"
            className={styles.btnGold}
            onClick={save}
            disabled={
              saving ||
              loading ||
              Boolean(loadError) ||
              !dirty
            }
          >
            {saving ? (
              <Spinner />
            ) : (
              <ShieldCheck size={17} />
            )}
            Save permissions
          </button>
        </>
      }
    >
      {loading && <TableSkeleton rows={4} />}

      {!loading && loadError && (
        <ErrorState message={errorText(loadError)} />
      )}

      {!loading && !loadError && (
        <>
          <FormBanner>{formError}</FormBanner>

          <div className={styles.permissionOverview}>
            <div className={styles.permissionCount}>
              <ShieldCheck size={23} />
              <div>
                <strong>{effectiveCount}</strong>
                <small>Effective permissions</small>
              </div>
            </div>

            <p>
              Role defaults are automatically included.
              Select additional permissions to extend this
              user's access.
            </p>
          </div>

          <div className={styles.permGroups}>
            {groups.map(([group, items]) => (
              <section
                key={group}
                className={styles.permGroup}
              >
                <div className={styles.permGroupHead}>
                  <h4>
                    {GROUP_LABELS[group] ??
                      titleCase(group)}
                  </h4>

                  <span>{items.length} permissions</span>
                </div>

                <div className={styles.permGrid}>
                  {items.map((item) => {
                    const locked = roleDefaults.has(
                      item.key,
                    );

                    return (
                      <label
                        key={item.key}
                        className={styles.permItem}
                        data-locked={locked}
                      >
                        <input
                          type="checkbox"
                          checked={
                            locked ||
                            selected.has(item.key)
                          }
                          disabled={locked}
                          onChange={() => toggle(item.key)}
                        />

                        <span className={styles.customCheck}>
                          <CheckCircle2 size={15} />
                        </span>

                        <span className={styles.permText}>
                          <strong>
                            {titleCase(
                              item.key.split(".")[1],
                            )}

                            {locked && (
                              <em>Role default</em>
                            )}
                          </strong>

                          <small>{item.description}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}


export default function ManageUsers() {
  const { user: me } = useAuth() ?? {};
  const myId = me?.id ?? me?._id;

  const query = useListQuery({
    role: "all",
    view: "active",
  });

  const deletedView =
    query.filters.view === "deleted";

  const { data, loading, error, refetch } = useFetch(
    () =>
      usersApi.list({
        page: query.page,
        limit: PAGE_SIZE,
        search: query.debouncedSearch,
        role: query.filters.role,
        deleted: deletedView ? "true" : undefined,
      }),
    [
      query.page,
      query.debouncedSearch,
      query.filters.role,
      query.filters.view,
    ],
  );

  const rows = data?.users ?? [];
  const total = data?.totalUsers ?? 0;
  const pages = data?.totalPages ?? 1;
  const firstLoad = loading && !data;

  const [editor, setEditor] = useState(null);
  const [permissionsFor, setPermissionsFor] =
    useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [restoringId, setRestoringId] = useState("");


  const afterRemoval = () => {
    if (rows.length === 1 && query.page > 1) {
      query.setPage(query.page - 1);
    } else {
      refetch();
    }
  };

  const runConfirm = async () => {
    if (!confirm || busy) return;

    setBusy(true);

    try {
      if (confirm.kind === "permanent") {
        await usersApi.removePermanently(
          idOf(confirm.user),
        );

        toast.success("User permanently deleted.");
      } else {
        await usersApi.remove(idOf(confirm.user));

        toast.success(
          "User deleted. You can restore this account later.",
        );
      }

      setConfirm(null);
      afterRemoval();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const restore = async (user) => {
    if (restoringId) return;

    setRestoringId(idOf(user));

    try {
      await usersApi.restore(idOf(user));

      toast.success("User restored successfully.");
      afterRemoval();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRestoringId("");
    }
  };

  const statusBadge = (user) => {
    if (user.isDeleted) {
      return <Badge tone="bad">Deleted</Badge>;
    }

    return user.isActive === false ? (
      <Badge tone="warn">Inactive</Badge>
    ) : (
      <Badge tone="ok">Active</Badge>
    );
  };

  const newButton = (
    <button
      type="button"
      className={styles.btnGold}
      onClick={() => setEditor({ user: null })}
    >
      <Plus size={17} />
      <span>Add new user</span>
    </button>
  );

  return (
    <main className={styles.page}>
      <div className={styles.ambient} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>


      <header className={styles.masthead}>
        <div className={styles.mastCopy}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowIcon}>
              <Users size={15} />
            </span>
            <span>HOTEL ADMINISTRATION</span>
            <i />
            <span>02 / PEOPLE</span>
          </div>

          <h1>
            Manage <span>Users.</span>
          </h1>

          <p>
            Your people, your standards. Manage staff
            accounts, assign roles, customize permissions
            and maintain secure access across LuxuryStay.
          </p>

          <div className={styles.mastFoot}>
            <span>
              <CircleDot size={12} />
              PEOPLE & ACCESS CONTROL
            </span>

            <span className={styles.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={styles.mastAside}>
          <div className={styles.asideDecoration}>
            <span className={styles.asideOrbit} />
            <span className={styles.asideInner}>
              <Fingerprint size={37} strokeWidth={1} />
            </span>
            <Sparkles className={styles.asideSparkle} size={17} />
          </div>

          <div className={styles.asideCopy}>
            <span>THE PEOPLE BEHIND</span>
            <strong>Exceptional stays.</strong>
            <small>SECURE ACCESS · PERSONALIZED CONTROL</small>
          </div>

          <div className={styles.asideNumber}>02</div>
        </div>
      </header>


      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>
            <span className={styles.cardIcon}>
              <UserRound size={19} />
            </span>

            <div>
              <span className={styles.sectionEyebrow}>
                DIRECTORY OVERVIEW
              </span>
              <h2>People directory</h2>
              <p>Manage every account from one place.</p>
            </div>
          </div>

          <div className={styles.cardHeaderRight}>
            <div className={styles.directoryCount}>
              <span className={styles.countDot} />
              <strong>{total}</strong>
              <span>
                {deletedView
                  ? "Deleted records"
                  : "Records found"}
              </span>
            </div>

            <button
              type="button"
              className={styles.refreshBtn}
              onClick={() => refetch()}
              disabled={loading}
              title="Refresh users"
            >
              <RefreshCw
                size={16}
                className={loading ? styles.refreshing : ""}
              />
            </button>
          </div>
        </div>


        <div className={styles.toolbar}>
          <div className={styles.toolbarTop}>
            <div className={styles.searchArea}>
              <span className={styles.toolbarLabel}>
                FIND A PERSON
              </span>

              <SearchBox
                value={query.search}
                onChange={query.setSearch}
                placeholder="Search by name or email..."
              />
            </div>

            <div className={styles.viewArea}>
              <span className={styles.toolbarLabel}>
                ACCOUNT VIEW
              </span>

              <Chips
                variant="segment"
                label="Account view"
                value={query.filters.view}
                onChange={query.setFilter("view")}
                options={[
                  {
                    value: "active",
                    label: "Users",
                  },
                  {
                    value: "deleted",
                    label: "Deleted",
                  },
                ]}
              />
            </div>

            {newButton}
          </div>

          <div className={styles.filterRow}>
            <div className={styles.filterHeading}>
              <SlidersHorizontal size={15} />
              <span>FILTER BY ROLE</span>
            </div>

            <Chips
              label="Filter by role"
              value={query.filters.role}
              onChange={query.setFilter("role")}
              options={[
                { value: "all", label: "All roles" },
                ...ROLE_OPTIONS,
              ]}
            />
          </div>
        </div>


        <div className={styles.tableHeading}>
          <div>
            <span className={styles.tableEyebrow}>
              LUXURYSTAY / PEOPLE
            </span>

            <h3>
              {deletedView
                ? "Deleted accounts"
                : "Registered accounts"}
            </h3>
          </div>

          <span className={styles.resultLabel}>
            <ArrowDownUp size={13} />
            {loading ? "Updating..." : `${rows.length} on this page`}
          </span>
        </div>


        {firstLoad && <TableSkeleton />}


        {!firstLoad && error && !data && (
          <ErrorState
            message={errorText(error)}
            onRetry={() => refetch()}
          />
        )}


        {!firstLoad &&
          !(error && !data) &&
          rows.length === 0 && (
            <EmptyState
              icon={deletedView ? UserX : Users}
              title={
                deletedView
                  ? "No deleted users"
                  : query.debouncedSearch ||
                      query.filters.role !== "all"
                    ? "No matching accounts"
                    : "Your directory is waiting"
              }
              text={
                deletedView
                  ? "Accounts you delete will appear here. You can restore them whenever needed."
                  : "No accounts match your current filters. Try another search or add a new team member."
              }
              action={
                !deletedView ? newButton : undefined
              }
            />
          )}


        {!firstLoad && rows.length > 0 && (
          <>
            <div
              className={`${styles.tableWrap} ${
                loading ? styles.dim : ""
              }`}
            >
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>
                      <span>USER DETAILS</span>
                    </th>
                    <th>ROLE</th>
                    <th>CONTACT</th>
                    <th>ACCOUNT STATUS</th>
                    <th>
                      {deletedView ? "DELETED ON" : "JOINED ON"}
                    </th>
                    <th className={styles.actionsHead}>
                      ACTIONS
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((user, index) => {
                    const mine = sameId(
                      idOf(user),
                      myId,
                    );

                    const canHavePermissions =
                      user.role !== "admin" &&
                      user.role !== "guest";

                    const tone =
                      ROLE_TONE[user.role] ?? "muted";

                    return (
                      <tr
                        key={idOf(user)}
                        data-tone={tone}
                        style={{ "--i": index }}
                      >
                        <td>
                          <Person
                            name={user.name}
                            sub={user.email}
                            tone={tone}
                          />
                        </td>

                        <td>
                          <div className={styles.roleCell}>
                            <Badge tone={tone}>
                              {titleCase(user.role)}
                            </Badge>

                            {mine && (
                              <span className={styles.youTag}>
                                YOU
                              </span>
                            )}
                          </div>
                        </td>

                        <td>
                          <span className={styles.phone}>
                            <Phone size={13} />
                            {user.phone || "Not provided"}
                          </span>
                        </td>

                        <td>
                          <div className={styles.statusCell}>
                            {statusBadge(user)}

                            {!user.isDeleted && (
                              <span
                                className={styles.verified}
                                data-verified={
                                  user.isEmailVerified
                                }
                              >
                                {user.isEmailVerified ? (
                                  <CheckCircle2 size={12} />
                                ) : (
                                  <CircleDot size={12} />
                                )}

                                {user.isEmailVerified
                                  ? "Verified"
                                  : "Unverified"}
                              </span>
                            )}
                          </div>
                        </td>

                        <td>
                          <span className={styles.date}>
                            <CalendarDays size={13} />
                            {formatDate(
                              user.isDeleted
                                ? user.deletedAt
                                : user.createdAt,
                            )}
                          </span>
                        </td>

                        <td>
                          <div className={styles.rowActions}>
                            {user.isDeleted ? (
                              <>
                                <button
                                  type="button"
                                  className={styles.iconBtn}
                                  onClick={() => restore(user)}
                                  disabled={
                                    restoringId === idOf(user)
                                  }
                                  aria-label="Restore user"
                                  title="Restore user"
                                >
                                  {restoringId ===
                                  idOf(user) ? (
                                    <Spinner />
                                  ) : (
                                    <RotateCcw size={16} />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  className={`${styles.iconBtn} ${styles.iconDanger}`}
                                  onClick={() =>
                                    setConfirm({
                                      kind: "permanent",
                                      user,
                                    })
                                  }
                                  aria-label="Delete permanently"
                                  title="Delete permanently"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className={styles.iconBtn}
                                  onClick={() =>
                                    setEditor({ user })
                                  }
                                  aria-label="Edit user"
                                  title="Edit user"
                                >
                                  <Pencil size={16} />
                                </button>

                                {canHavePermissions && (
                                  <button
                                    type="button"
                                    className={styles.iconBtn}
                                    onClick={() =>
                                      setPermissionsFor(user)
                                    }
                                    aria-label="Manage permissions"
                                    title="Manage permissions"
                                  >
                                    <KeyRound size={16} />
                                  </button>
                                )}

                                {!mine && (
                                  <button
                                    type="button"
                                    className={`${styles.iconBtn} ${styles.iconDanger}`}
                                    onClick={() =>
                                      setConfirm({
                                        kind: "delete",
                                        user,
                                      })
                                    }
                                    aria-label="Delete user"
                                    title="Delete user"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PagerBar
              page={query.page}
              pages={pages}
              total={total}
              limit={PAGE_SIZE}
              onPage={query.setPage}
            />
          </>
        )}
      </section>


      <footer className={styles.pageFooter}>
        <div>
          <span className={styles.footerMark}>
            <ShieldCheck size={15} />
          </span>

          <span>
            <strong>SECURE PEOPLE MANAGEMENT</strong>
            <small>LuxuryStay administration system</small>
          </span>
        </div>

        <span className={styles.footerRight}>
          PEOPLE & ACCESS <i /> CONTROL
        </span>
      </footer>


      {editor && (
        <UserFormModal
          target={editor.user}
          isSelf={sameId(
            idOf(editor.user),
            myId,
          )}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refetch();
          }}
        />
      )}

      {permissionsFor && (
        <PermissionsModal
          target={permissionsFor}
          onClose={() => setPermissionsFor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.kind === "permanent"
            ? "Delete permanently?"
            : "Delete this account?"
        }
        text={
          confirm?.kind === "permanent"
            ? `${confirm?.user?.name ?? "This user"} will be removed permanently. This action cannot be undone.`
            : `${confirm?.user?.name ?? "This user"} will be signed out and lose access. You can restore this account later from the Deleted tab.`
        }
        confirmLabel={
          confirm?.kind === "permanent"
            ? "Delete forever"
            : "Delete account"
        }
        busy={busy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      />
    </main>
  );
}