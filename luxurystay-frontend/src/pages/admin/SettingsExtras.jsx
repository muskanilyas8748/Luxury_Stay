import { useState } from "react";
import toast from "react-hot-toast";
import { AlertCircle, BellRing, Percent, Plus, RefreshCw, Save, SlidersHorizontal, Trash2 } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { RULE_ROLES, RULE_TYPES, settingsApi } from "../../api/adminPanelApi";
import { titleCase } from "../../components/admin/adminUtils";
import { errorText } from "./adminHelpers";
import css from "./SettingsExtras.module.css";


const MAX_TAXES = 10;

const RULE_HINTS = {
  reservation: "New, changed and cancelled bookings.",
  payment: "Payments, refunds and invoices.",
  housekeeping: "Cleaning tasks and room readiness.",
  maintenance: "Repair requests and job updates.",
  service: "Guest service requests.",
  feedback: "New guest feedback and reviews.",
};

function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

const SETTINGS_TABS = [
  { value: "general", label: "General", icon: SlidersHorizontal },
  { value: "taxes", label: "Taxes", icon: Percent },
  { value: "notifications", label: "Notifications", icon: BellRing },
];

export function SettingsTabs({ value, onChange }) {
  return (
    <div className={css.tabs} role="tablist" aria-label="Settings sections">
      {SETTINGS_TABS.map(({ value: tab, label, icon: Icon }) => (
        <button key={tab} type="button" role="tab" aria-selected={value === tab} className={css.tab} data-active={value === tab} onClick={() => onChange(tab)}>
          <Icon size={16} strokeWidth={1.7} />
          {label}
        </button>
      ))}
    </div>
  );
}

function LoadState({ loading, error, onRetry, label }) {
  if (loading) {
    return (
      <div className={css.state} aria-busy="true">
        <Spinner />
        <p>Loading {label}…</p>
      </div>
    );
  }
  return (
    <div className={css.state} role="alert">
      <span className={css.stateIcon}>
        <AlertCircle size={24} />
      </span>
      <h3>Something went wrong</h3>
      <p>{errorText(error)}</p>
      <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => onRetry()}>
        <RefreshCw size={16} /> Try again
      </button>
    </div>
  );
}


const round2 = (value) => Math.round(value * 100) / 100;

const toRows = (taxes) =>
  (Array.isArray(taxes) ? taxes : []).map((tax, index) => ({
    key: `${index}-${tax.name}`,
    name: tax.name ?? "",
    percentage: String(tax.percentage ?? 0),
    isActive: tax.isActive !== false,
  }));

const activeTotal = (rows) =>
  round2(rows.filter((row) => row.isActive).reduce((sum, row) => sum + (Number(row.percentage) || 0), 0));

const validateTaxes = (rows) => {
  if (rows.length > MAX_TAXES) return { error: `You can add at most ${MAX_TAXES} taxes.` };
  const names = new Set();
  const taxes = [];

  for (const row of rows) {
    const name = row.name.trim();
    const percentage = Number(row.percentage);
    if (name.length < 2 || name.length > 50) return { error: "Each tax needs a name of 2 to 50 characters." };
    if (row.percentage.trim() === "" || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      return { error: `Tax "${name}" must have a percentage between 0 and 100.` };
    }
    if (names.has(name.toLowerCase())) return { error: `Tax "${name}" is listed more than once.` };
    names.add(name.toLowerCase());
    taxes.push({ name, percentage: round2(percentage), isActive: row.isActive });
  }

  if (activeTotal(rows) > 100) return { error: "Active taxes cannot add up to more than 100 percent." };
  return { taxes };
};

function TaxesForm({ initial, onSaved }) {
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const plain = (list) => JSON.stringify(list.map((row) => [row.name, row.percentage, row.isActive]));
  const dirty = plain(rows) !== plain(initial);
  const total = activeTotal(rows);

  const patch = (key, changes) => {
    setRows((previous) => previous.map((row) => (row.key === key ? { ...row, ...changes } : row)));
    setError("");
  };

  const add = () => {
    if (rows.length >= MAX_TAXES) return;
    setRows((previous) => [...previous, { key: `new-${Date.now()}-${previous.length}`, name: "", percentage: "0", isActive: true }]);
    setError("");
  };

  const remove = (key) => {
    setRows((previous) => previous.filter((row) => row.key !== key));
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const result = validateTaxes(rows);
    if (result.error) {
      setError(result.error);
      toast.error(result.error);
      return;
    }
    setSaving(true);
    try {
      await settingsApi.saveTaxes(result.taxes);
      toast.success("Taxes saved.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={css.card} onSubmit={save} noValidate>
      <header className={css.cardHead}>
        <span className={css.cardIcon}>
          <Percent size={20} strokeWidth={1.5} />
        </span>
        <div>
          <h2>Taxes and service charges</h2>
          <p>Every active tax is added to invoices. Keep the combined rate at 100% or below.</p>
        </div>
        <div className={css.total} aria-live="polite">
          <small>Active total</small>
          <strong>{total}%</strong>
          <span className={css.meter} aria-hidden="true">
            <i data-over={total > 100} style={{ width: `${Math.min(total, 100)}%` }} />
          </span>
        </div>
      </header>

      {rows.length === 0 ? (
        <div className={css.empty}>
          <p>No taxes yet. Invoices are created without tax until you add one.</p>
        </div>
      ) : (
        <ul className={css.taxList}>
          {rows.map((row, index) => (
            <li key={row.key} className={css.taxRow} data-off={!row.isActive} style={{ "--i": index }}>
              <label className={css.cell}>
                <span>Name</span>
                <input
                  className={css.control}
                  value={row.name}
                  maxLength={50}
                  placeholder="GST, Service charge…"
                  onChange={(event) => patch(row.key, { name: event.target.value })}
                />
              </label>
              <label className={css.cell}>
                <span>Rate (%)</span>
                <input
                  className={css.control}
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={row.percentage}
                  onChange={(event) => patch(row.key, { percentage: event.target.value })}
                />
              </label>
              <button
                type="button"
                className={css.switchRow}
                role="switch"
                aria-checked={row.isActive}
                onClick={() => patch(row.key, { isActive: !row.isActive })}
              >
                <span className={css.switchTrack} data-on={row.isActive}>
                  <span />
                </span>
                <span>{row.isActive ? "Active" : "Off"}</span>
              </button>
              <button type="button" className={css.iconBtn} onClick={() => remove(row.key)} aria-label={`Remove ${row.name || "tax"}`} title="Remove">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className={css.formError} role="alert">
          <AlertCircle size={15} /> {error}
        </p>
      )}

      <footer className={css.bar}>
        <p className={css.barState} data-dirty={dirty}>
          <i /> {dirty ? "You have unsaved changes." : "All changes saved."}
        </p>
        <div className={css.barActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={add} disabled={rows.length >= MAX_TAXES || saving}>
            <Plus size={16} /> Add tax
          </button>
          <button
            type="button"
            className={`${css.btn} ${css.btnGhost}`}
            onClick={() => {
              setRows(initial);
              setError("");
            }}
            disabled={!dirty || saving}
          >
            Discard
          </button>
          <button type="submit" className={`${css.btn} ${css.btnPrimary}`} disabled={!dirty || saving}>
            {saving ? <Spinner /> : <Save size={16} />} Save taxes
          </button>
        </div>
      </footer>
    </form>
  );
}

export function TaxesPanel() {
  const { data, loading, error, refetch } = useFetch(() => settingsApi.taxes(), []);
  if (!data) return <LoadState loading={loading} error={error} onRetry={refetch} label="taxes" />;
  const rows = toRows(data.taxes);
  return <TaxesForm key={JSON.stringify(data.taxes)} initial={rows} onSaved={() => refetch()} />;
}


const toRules = (stored) =>
  Object.fromEntries(
    RULE_TYPES.map((type) => [
      type,
      {
        enabled: stored?.[type]?.enabled !== false,
        roles: Array.isArray(stored?.[type]?.roles) ? stored[type].roles.filter((role) => RULE_ROLES.includes(role)) : [],
      },
    ])
  );

function RulesForm({ initial, onSaved }) {
  const [rules, setRules] = useState(initial);
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(rules) !== JSON.stringify(initial);

  const toggleEnabled = (type) => setRules((previous) => ({ ...previous, [type]: { ...previous[type], enabled: !previous[type].enabled } }));

  const toggleRole = (type, role) =>
    setRules((previous) => {
      const roles = previous[type].roles.includes(role) ? previous[type].roles.filter((r) => r !== role) : [...previous[type].roles, role];
      return { ...previous, [type]: { ...previous[type], roles } };
    });

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await settingsApi.saveNotificationRules(rules);
      toast.success("Notification rules saved.");
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={css.card} onSubmit={save} noValidate>
      <header className={css.cardHead}>
        <span className={css.cardIcon}>
          <BellRing size={20} strokeWidth={1.5} />
        </span>
        <div>
          <h2>Notification rules</h2>
          <p>Choose which events create notifications and which staff roles receive them. System messages are always delivered.</p>
        </div>
      </header>

      <ul className={css.ruleList}>
        {RULE_TYPES.map((type, index) => {
          const rule = rules[type];
          return (
            <li key={type} className={css.rule} data-off={!rule.enabled} style={{ "--i": index }}>
              <div className={css.ruleTop}>
                <div>
                  <h3>{titleCase(type)}</h3>
                  <p>{RULE_HINTS[type]}</p>
                </div>
                <button type="button" className={css.switchRow} role="switch" aria-checked={rule.enabled} onClick={() => toggleEnabled(type)}>
                  <span className={css.switchTrack} data-on={rule.enabled}>
                    <span />
                  </span>
                  <span>{rule.enabled ? "On" : "Off"}</span>
                </button>
              </div>
              <div className={css.roles} role="group" aria-label={`Roles that receive ${type} notifications`}>
                {RULE_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={css.chip}
                    data-on={rule.roles.includes(role)}
                    aria-pressed={rule.roles.includes(role)}
                    disabled={!rule.enabled}
                    onClick={() => toggleRole(type, role)}
                  >
                    {titleCase(role)}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <footer className={css.bar}>
        <p className={css.barState} data-dirty={dirty}>
          <i /> {dirty ? "You have unsaved changes." : "All changes saved."}
        </p>
        <div className={css.barActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => setRules(initial)} disabled={!dirty || saving}>
            Discard
          </button>
          <button type="submit" className={`${css.btn} ${css.btnPrimary}`} disabled={!dirty || saving}>
            {saving ? <Spinner /> : <Save size={16} />} Save rules
          </button>
        </div>
      </footer>
    </form>
  );
}

export function NotificationRulesPanel() {
  const { data, loading, error, refetch } = useFetch(() => settingsApi.notificationRules(), []);
  if (!data) return <LoadState loading={loading} error={error} onRetry={refetch} label="notification rules" />;
  const rules = toRules(data.notificationRules);
  return <RulesForm key={JSON.stringify(rules)} initial={rules} onSaved={() => refetch()} />;
}