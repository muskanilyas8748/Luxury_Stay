import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CircleDot,
  Clock,
  Percent,
  RefreshCw,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { settingsApi } from "../../api/adminPanelApi";
import { formatDate } from "../../components/admin/adminUtils";
import { errorText } from "./adminHelpers";
import { NotificationRulesPanel, SettingsTabs, TaxesPanel } from "./SettingsExtras";
import css from "./SystemSettings.module.css";

const SECTIONS = [
  {
    title: "Hotel details",
    text: "Identity and contact details used across the website and invoices.",
    icon: Building2,
    fields: [
      { name: "hotelName", label: "Hotel name", required: true, placeholder: "LuxuryStay Hospitality" },
      { name: "website", label: "Website", type: "url", placeholder: "https://example.com" },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Phone" },
      { name: "address", label: "Address", span: "full" },
    ],
  },
  {
    title: "Billing",
    text: "Currency used on invoices. Taxes are managed in the Taxes tab.",
    icon: Percent,
    fields: [
      { name: "currency", label: "Currency code", placeholder: "PKR", hint: "Three-letter code, for example PKR or USD." },
    ],
  },
  {
    title: "Check-in and check-out",
    text: "Standard arrival and departure times.",
    icon: Clock,
    fields: [
      { name: "checkInTime", label: "Check-in time", type: "time" },
      { name: "checkOutTime", label: "Check-out time", type: "time" },
    ],
  },
  {
    title: "Booking rules",
    text: "Limits applied when guests make a reservation.",
    icon: CalendarClock,
    fields: [
      { name: "minNights", label: "Minimum nights", type: "number", min: 1, max: 365, step: 1 },
      { name: "maxNights", label: "Maximum nights", type: "number", min: 1, max: 365, step: 1 },
      { name: "maxAdvanceBookingDays", label: "Book up to (days ahead)", type: "number", min: 1, max: 1095, step: 1 },
      { name: "allowSameDayBooking", label: "Same-day booking", type: "switch", switchLabel: "Guests can book for today", span: "full" },
    ],
  },
  {
    title: "Cancellation",
    text: "When guests may cancel for free and what late cancellations cost.",
    icon: ScrollText,
    fields: [
      { name: "freeCancellationHours", label: "Free cancellation (hours before check-in)", type: "number", min: 0, max: 8760, step: 1 },
      { name: "cancellationFeePercentage", label: "Late cancellation fee (%)", type: "number", min: 0, max: 100, step: "any" },
      { name: "allowLateCancellation", label: "Late cancellation", type: "switch", switchLabel: "Guests can still cancel after the free period (fee applies)", span: "full" },
      { name: "cancellationPolicy", label: "Cancellation policy text", type: "textarea", rows: 4, span: "full", hint: "Shown to guests. Up to 2000 characters." },
      { name: "bookingPolicy", label: "Booking policy text", type: "textarea", rows: 4, span: "full", hint: "Shown to guests. Up to 2000 characters." },
    ],
  },
];

const ALL_FIELDS = SECTIONS.flatMap((section) => section.fields);
const NUMBER_FIELDS = ALL_FIELDS.filter((field) => field.type === "number");

const toForm = (settings) =>
  Object.fromEntries(
    ALL_FIELDS.map((field) => {
      const raw = settings?.[field.name];
      if (field.type === "switch") return [field.name, raw !== false && Boolean(raw ?? true)];
      return [field.name, raw ?? ""];
    })
  );

const buildPayload = (form) => {
  const errors = {};
  const text = (name) => String(form[name] ?? "").trim();

  if (text("hotelName").length < 2 || text("hotelName").length > 100) errors.hotelName = "Hotel name must contain 2 to 100 characters.";
  if (text("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text("email"))) errors.email = "Enter a valid email address.";
  if (text("phone").length > 30) errors.phone = "Phone can have at most 30 characters.";
  if (text("address").length > 500) errors.address = "Address can have at most 500 characters.";
  if (text("website") && !/^https?:\/\/.+/i.test(text("website"))) errors.website = "Website must start with http:// or https://";
  if (!/^[A-Za-z]{3}$/.test(text("currency"))) errors.currency = "Currency must be a three-letter code, e.g. PKR.";
  if (text("cancellationPolicy").length > 2000) errors.cancellationPolicy = "Cannot exceed 2000 characters.";
  if (text("bookingPolicy").length > 2000) errors.bookingPolicy = "Cannot exceed 2000 characters.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.checkInTime ?? "")) errors.checkInTime = "Choose a check-in time.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.checkOutTime ?? "")) errors.checkOutTime = "Choose a check-out time.";

  const numbers = {};
  for (const field of NUMBER_FIELDS) {
    const raw = String(form[field.name] ?? "").trim();
    const value = Number(raw);
    const integer = field.step === 1;
    if (raw === "" || !Number.isFinite(value) || value < field.min || value > field.max || (integer && !Number.isInteger(value))) {
      errors[field.name] = `Enter ${integer ? "a whole number" : "a number"} between ${field.min} and ${field.max}.`;
    } else {
      numbers[field.name] = value;
    }
  }
  if (!errors.minNights && !errors.maxNights && numbers.minNights > numbers.maxNights) {
    errors.minNights = "Minimum nights cannot be more than maximum nights.";
  }

  if (Object.keys(errors).length) return { errors };

  return {
    payload: {
      hotelName: text("hotelName"),
      email: text("email"),
      phone: text("phone"),
      address: text("address"),
      website: text("website"),
      currency: text("currency").toUpperCase(),
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
      cancellationPolicy: text("cancellationPolicy"),
      bookingPolicy: text("bookingPolicy"),
      allowSameDayBooking: Boolean(form.allowSameDayBooking),
      allowLateCancellation: Boolean(form.allowLateCancellation),
      ...numbers,
    },
  };
};


function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

function Field({ field, value, onChange, error }) {
  const id = `setting-${field.name}`;
  const type = field.type ?? "text";

  return (
    <div className={css.field} data-span={field.span}>
      <label className={css.label} htmlFor={type === "switch" ? undefined : id}>
        {field.label}
        {field.required && <span className={css.req}> *</span>}
      </label>

      {type === "textarea" ? (
        <textarea id={id} className={css.control} rows={field.rows ?? 4} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : type === "switch" ? (
        <button type="button" id={id} className={css.switchRow} role="switch" aria-checked={Boolean(value)} onClick={() => onChange(!value)}>
          <span className={css.switchTrack} data-on={Boolean(value)}>
            <span />
          </span>
          <span>{field.switchLabel}</span>
        </button>
      ) : (
        <input
          id={id}
          className={css.control}
          type={type}
          value={value}
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
          step={field.step}
          onChange={(event) => onChange(event.target.value)}
        />
      )}

      {error ? <p className={css.fieldError}>{error}</p> : field.hint ? <p className={css.hint}>{field.hint}</p> : null}
    </div>
  );
}

function ConfirmDialog({ open, title, text, confirmLabel = "Confirm", busy, onConfirm, onCancel }) {
  const cancelRef = useRef(onCancel);
  const busyRef = useRef(busy);

  useEffect(() => {
    cancelRef.current = onCancel;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !busyRef.current) cancelRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className={css.overlay} onMouseDown={(event) => event.target === event.currentTarget && !busyRef.current && cancelRef.current()}>
      <div className={css.confirm} role="alertdialog" aria-modal="true" aria-label={title}>
        <span className={css.confirmIcon}>
          <RotateCcw size={22} />
        </span>
        <h2 className={css.confirmTitle}>{title}</h2>
        <p className={css.confirmText}>{text}</p>
        <div className={css.confirmActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`${css.btn} ${css.btnDanger}`} onClick={onConfirm} disabled={busy}>
            {busy ? <Spinner /> : <RotateCcw size={16} />} {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function SettingsForm({ initial, updatedAt, onSaved }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [active, setActive] = useState(0);
  const sectionRefs = useRef([]);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  useEffect(() => {
    const nodes = sectionRefs.current.filter(Boolean);
    if (!nodes.length || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(nodes.indexOf(visible.target));
      },
      { rootMargin: "-20% 0px -60% 0px" }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const set = (name) => (value) => {
    setForm((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => (previous[name] ? { ...previous, [name]: undefined } : previous));
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;

    const result = buildPayload(form);
    if (result.errors) {
      setErrors(result.errors);
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSaving(true);
    try {
      await settingsApi.update(result.payload);
      toast.success("Settings saved.");
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await settingsApi.reset();
      toast.success("Settings were reset to the defaults.");
      setConfirmReset(false);
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  const jump = (index) => {
    setActive(index);
    sectionRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <form className={css.layout} onSubmit={save} noValidate>
      <nav className={css.index} aria-label="Sections">
        <p>Sections</p>
        {SECTIONS.map(({ title, icon: Icon }, index) => (
          <button key={title} type="button" data-active={active === index} onClick={() => jump(index)}>
            <Icon size={16} strokeWidth={1.6} />
            {title}
          </button>
        ))}
      </nav>

      <div className={css.sections}>
        {SECTIONS.map(({ title, text, icon: Icon, fields }, index) => (
          <section key={title} ref={(node) => (sectionRefs.current[index] = node)} className={css.panel} style={{ "--i": index }}>
            <header className={css.sectionHead}>
              <span className={css.sectionIcon}>
                <Icon size={20} strokeWidth={1.5} />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
              <em className={css.sectionNo}>{String(index + 1).padStart(2, "0")}</em>
            </header>
            <div className={css.formGrid}>
              {fields.map((field) => (
                <Field key={field.name} field={field} value={form[field.name]} onChange={set(field.name)} error={errors[field.name]} />
              ))}
            </div>
          </section>
        ))}

        <div className={css.saveBar}>
          <div className={css.saveInfo}>
            <p className={css.saveState} data-dirty={dirty}>
              <i /> {dirty ? "You have unsaved changes." : "All changes saved."}
            </p>
            {updatedAt && <p className={css.meta}>Last updated {formatDate(updatedAt, true)}</p>}
          </div>
          <div className={css.saveActions}>
            <button type="button" className={`${css.btn} ${css.btnGhost} ${css.btnWarn}`} onClick={() => setConfirmReset(true)} disabled={saving || resetting}>
              <RotateCcw size={16} /> Reset to defaults
            </button>
            <button
              type="button"
              className={`${css.btn} ${css.btnGhost}`}
              onClick={() => {
                setForm(initial);
                setErrors({});
              }}
              disabled={!dirty || saving}
            >
              Discard
            </button>
            <button type="submit" className={`${css.btn} ${css.btnPrimary}`} disabled={!dirty || saving}>
              {saving ? <Spinner /> : <Save size={16} />} Save settings
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all settings?"
        text="Every hotel setting returns to its default value (policies and contact details are cleared). This cannot be undone."
        confirmLabel="Reset settings"
        busy={resetting}
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </form>
  );
}

const SUBTITLES = {
  general: "Hotel details, billing, booking rules and cancellation policy.",
  taxes: "Taxes and service charges added to every invoice.",
  notifications: "Choose which events notify which staff roles.",
};

function PageShell({ tab, children, tabs }) {
  return (
    <div className={css.page}>
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <Settings2 size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>05 / CONFIGURATION</span>
          </div>

          <h1>
            System <span>Settings.</span>
          </h1>

          <p>
            {SUBTITLES[tab]} Fine-tune how LuxuryStay operates, from
            guest-facing policies to billing and staff alerts.
          </p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              POLICIES, TAXES & ALERTS
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <Settings size={37} strokeWidth={1} />
            </span>

            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>PRECISION CONTROL</span>

            <strong>Refined operations.</strong>

            <small>HOTEL · BILLING · NOTIFICATIONS</small>
          </div>

          <div className={css.asideNumber}>05</div>
        </div>
      </header>

      {tabs}
      {children}
    </div>
  );
}

function GeneralTab() {
  const { data, loading, error, refetch } = useFetch(() => settingsApi.get(), []);
  const settings = data?.settings ?? null;
  const initial = useMemo(() => toForm(settings), [settings]);

  if (error && !data) {
    return (
      <div className={css.state}>
        <span className={css.stateIcon}>
          <AlertCircle size={26} />
        </span>
        <h3 className={css.stateTitle}>Something went wrong</h3>
        <p className={css.stateText}>{errorText(error)}</p>
        <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => refetch()}>
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className={css.skeletons} aria-busy="true" aria-label="Loading settings">
        {[0, 1, 2].map((n) => (
          <span key={n} className={css.skeleton} />
        ))}
      </div>
    );
  }

  return <SettingsForm key={`${settings?._id ?? "new"}-${settings?.updatedAt ?? ""}`} initial={initial} updatedAt={settings?.updatedAt} onSaved={() => refetch()} />;
}

export default function SystemSettings() {
  const [tab, setTab] = useState("general");

  return (
    <PageShell tab={tab} tabs={<SettingsTabs value={tab} onChange={setTab} />}>
      {tab === "general" && <GeneralTab />}
      {tab === "taxes" && <TaxesPanel />}
      {tab === "notifications" && <NotificationRulesPanel />}
    </PageShell>
  );
}