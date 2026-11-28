import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Banknote,
  CalendarClock,
  Check,
  Copy,
  CopyPlus,
  Download,
  Eye,
  History,
  EyeOff,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";

import { couponsApi } from "../../api/couponApi";
import { getErrorMessage } from "../../api/axiosInstance";
import { formatCurrency, formatDate } from "../../utils/formatters";

import css from "./ManageCoupons.module.css";

const FILTERS = ["all", "active", "scheduled", "expired", "exhausted", "disabled"];

const SORTS = {
  newest: { label: "Newest first", fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
  endingSoon: {
    label: "Ending soon",
    fn: (a, b) =>
      (a.validTo ? new Date(a.validTo).getTime() : Infinity) -
      (b.validTo ? new Date(b.validTo).getTime() : Infinity),
  },
  mostUsed: { label: "Most used", fn: (a, b) => (b.usedCount || 0) - (a.usedCount || 0) },
  biggest: { label: "Biggest discount given", fn: (a, b) => (b.discountGiven || 0) - (a.discountGiven || 0) },
  code: { label: "Code A-Z", fn: (a, b) => a.code.localeCompare(b.code) },
};

const BULK_LABELS = {
  enable: "Enable",
  disable: "Disable",
  publish: "Show to guests",
  unpublish: "Hide from guests",
};

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const exportCsv = (coupons) => {
  const head = [
    "Code", "Title", "Status", "Type", "Value", "Max discount", "Min nights", "Min amount",
    "Valid from", "Valid until", "Usage limit", "Per guest limit", "Used", "Bookings",
    "Discount given", "Public offer",
  ];

  const rows = coupons.map((c) => [
    c.code, c.title, c.status, c.discountType, c.value, c.maxDiscount || 0, c.minNights,
    c.minAmount || 0, c.validFrom ? toInput(c.validFrom) : "", c.validTo ? toInput(c.validTo) : "",
    c.usageLimit || 0, c.perGuestLimit || 0, c.usedCount || 0, c.bookings || 0,
    c.discountGiven || 0, c.showToGuests ? "yes" : "no",
  ]);

  const csv = [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `promo-codes-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const EMPTY_FORM = {
  code: "",
  title: "",
  description: "",
  perGuestLimit: "",
  discountType: "percent",
  value: "10",
  maxDiscount: "",
  minNights: "1",
  minAmount: "",
  validFrom: "",
  validTo: "",
  usageLimit: "",
  isActive: true,
  showToGuests: false,
};

const pad = (n) => String(n).padStart(2, "0");

const toInput = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formFromCoupon = (c) => ({
  code: c.code,
  title: c.title || "",
  description: c.description || "",
  perGuestLimit: c.perGuestLimit ? String(c.perGuestLimit) : "",
  discountType: c.discountType,
  value: String(c.value),
  maxDiscount: c.maxDiscount ? String(c.maxDiscount) : "",
  minNights: String(c.minNights || 1),
  minAmount: c.minAmount ? String(c.minAmount) : "",
  validFrom: toInput(c.validFrom),
  validTo: toInput(c.validTo),
  usageLimit: c.usageLimit ? String(c.usageLimit) : "",
  isActive: c.isActive,
  showToGuests: Boolean(c.showToGuests),
});

const toPayload = (f) => ({
  code: f.code.trim().toUpperCase(),
  title: f.title.trim(),
  description: f.description.trim(),
  perGuestLimit: Number(f.perGuestLimit || 0),
  discountType: f.discountType,
  value: Number(f.value),
  maxDiscount: f.discountType === "percent" ? Number(f.maxDiscount || 0) : 0,
  minNights: Number(f.minNights || 1),
  minAmount: Number(f.minAmount || 0),
  validFrom: f.validFrom ? new Date(`${f.validFrom}T00:00:00`).toISOString() : null,
  validTo: f.validTo ? new Date(`${f.validTo}T23:59:59.999`).toISOString() : null,
  usageLimit: Number(f.usageLimit || 0),
  isActive: f.isActive,
  showToGuests: f.showToGuests,
});

const randomCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "LUX";
  for (let i = 0; i < 5; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

const discountLabel = (c) =>
  c.discountType === "percent" ? `${c.value}%` : formatCurrency(c.value);

function Stat({ icon: Icon, label, value, delay }) {
  return (
    <div className={css.stat} style={{ animationDelay: `${delay}ms` }}>
      <span className={css.statIcon}>
        <Icon size={20} />
      </span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function CouponCard({ coupon, index, selected, onSelect, onEdit, onDelete, onToggle, onDuplicate, onUsage }) {
  const [copied, setCopied] = useState(false);

  const used = coupon.usedCount || 0;
  const limit = coupon.usageLimit || 0;
  const percentUsed = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error("Could not copy the code.");
    }
  };

  return (
    <article
      className={`${css.card} ${css[`is_${coupon.status}`] || ""}`}
      style={{ animationDelay: `${Math.min(index, 12) * 60}ms` }}
    >
      <div className={css.cardValue}>
        <label className={css.pick} title="Select">
          <input type="checkbox" checked={selected} onChange={() => onSelect(coupon._id)} aria-label={`Select ${coupon.code}`} />
        </label>
        <strong>{discountLabel(coupon)}</strong>
        <span>OFF</span>
      </div>

      <div className={css.cardBody}>
        <div className={css.colMain}>
          <div className={css.cardTop}>
            <span className={`${css.badge} ${css[`badge_${coupon.status}`]}`}>{coupon.status}</span>
            <span className={`${css.vis} ${coupon.showToGuests ? css.visOn : ""}`}>
              {coupon.showToGuests ? <Eye size={12} /> : <EyeOff size={12} />}
              {coupon.showToGuests ? "Public offer" : "Private code"}
            </span>
          </div>

          <button type="button" className={css.code} onClick={copy} title="Copy code">
            <span>{coupon.code}</span>
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>

          <p className={css.cardTitle}>{coupon.title || "No title"}</p>
          {coupon.description && <p className={css.cardDesc}>{coupon.description}</p>}
        </div>

        <ul className={`${css.meta} ${css.colMeta}`}>
          <li>Min {coupon.minNights} night{coupon.minNights === 1 ? "" : "s"}</li>
          {coupon.minAmount > 0 && <li>Min {formatCurrency(coupon.minAmount)}</li>}
          {coupon.perGuestLimit > 0 && <li>{coupon.perGuestLimit} per guest</li>}
          {coupon.discountType === "percent" && coupon.maxDiscount > 0 && (
            <li>Max {formatCurrency(coupon.maxDiscount)}</li>
          )}
          <li>
            <CalendarClock size={12} />
            {coupon.validFrom ? formatDate(coupon.validFrom) : "Now"} →{" "}
            {coupon.validTo ? formatDate(coupon.validTo) : "No end"}
          </li>
        </ul>

        <div className={`${css.usage} ${css.colUsage}`}>
          <div className={css.usageText}>
            <span>Used</span>
            <strong>
              {used}
              {limit ? ` / ${limit}` : " · unlimited"}
            </strong>
          </div>
          <div className={css.bar}>
            <i style={{ width: limit ? `${percentUsed}%` : used ? "100%" : "0%" }} data-open={!limit} />
          </div>
          <div className={css.perf}>
            <span>{coupon.bookings || 0} booking{coupon.bookings === 1 ? "" : "s"}</span>
            <span>Saved guests {formatCurrency(coupon.discountGiven || 0)}</span>
          </div>
        </div>

        <div className={css.colActions}>
          <div className={css.switchRow}>
            <span>{coupon.isActive ? "On" : "Off"}</span>
            <button
              type="button"
              className={`${css.switch} ${coupon.isActive ? css.switchOn : ""}`}
              onClick={() => onToggle(coupon)}
              aria-label={coupon.isActive ? "Disable coupon" : "Enable coupon"}
              aria-pressed={coupon.isActive}
            >
              <i />
            </button>
          </div>
          <div className={css.actions}>
            <button type="button" className={css.iconBtn} onClick={() => onEdit(coupon)}>
              <Pencil size={15} /> Edit
            </button>
            <button type="button" className={css.iconBtn} onClick={() => onDuplicate(coupon)} title="Duplicate">
              <CopyPlus size={15} /> Copy
            </button>
            <button type="button" className={css.iconBtn} onClick={() => onUsage(coupon)} title="Usage history">
              <History size={15} /> Usage
            </button>
            <button type="button" className={`${css.iconBtn} ${css.danger}`} onClick={() => onDelete(coupon)}>
              <Trash2 size={15} /> Delete
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function CouponModal({ coupon, onClose, onSaved }) {
  const isEdit = Boolean(coupon?._id);
  const [form, setForm] = useState(isEdit ? formFromCoupon(coupon) : EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (event) =>
    setForm((prev) => ({
      ...prev,
      [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value,
    }));

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const example = useMemo(() => {
    const base = 50000;
    const value = Number(form.value) || 0;
    let off = form.discountType === "percent" ? (base * value) / 100 : value;
    const cap = Number(form.maxDiscount) || 0;
    if (form.discountType === "percent" && cap > 0) off = Math.min(off, cap);
    off = Math.max(0, Math.min(off, base));
    return { base, off, final: base - off };
  }, [form.value, form.discountType, form.maxDiscount]);

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.code.trim().length < 3) return setError("Code must be at least 3 characters.");
    if (!(Number(form.value) > 0)) return setError("Discount value must be greater than zero.");
    if (form.discountType === "percent" && Number(form.value) > 100) {
      return setError("Percentage discount cannot exceed 100.");
    }
    if (form.validFrom && form.validTo && form.validTo < form.validFrom) {
      return setError("The end date must be after the start date.");
    }

    setSaving(true);

    try {
      const payload = toPayload(form);
      const response = isEdit
        ? await couponsApi.update(coupon._id, payload)
        : await couponsApi.create(payload);

      toast.success(response.message || "Saved.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={css.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className={css.modal} onSubmit={submit} role="dialog" aria-modal="true">
        <header className={css.modalHead}>
          <div>
            <span className={css.eyebrow}>{isEdit ? "Edit coupon" : "New coupon"}</span>
            <h2>{isEdit ? coupon.code : "Create a promo code"}</h2>
          </div>
          <button type="button" className={css.close} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        {error && (
          <div className={css.error} role="alert">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        <div className={css.formGrid}>
          <label className={css.field}>
            <span>Code *</span>
            <div className={css.inline}>
              <input
                value={form.code}
                onChange={set("code")}
                placeholder="WINTER25"
                maxLength={20}
                disabled={isEdit}
                style={{ textTransform: "uppercase" }}
              />
              {!isEdit && (
                <button type="button" className={css.gen} onClick={() => setForm((p) => ({ ...p, code: randomCode() }))}>
                  <Sparkles size={15} /> Generate
                </button>
              )}
            </div>
          </label>

          <label className={css.field}>
            <span>Title</span>
            <input value={form.title} onChange={set("title")} placeholder="Winter getaway offer" maxLength={100} />
          </label>

          <div className={`${css.field} ${css.full}`}>
            <span>Discount type</span>
            <div className={css.seg}>
              <button
                type="button"
                className={form.discountType === "percent" ? css.segOn : ""}
                onClick={() => setForm((p) => ({ ...p, discountType: "percent" }))}
              >
                <Percent size={16} /> Percentage
              </button>
              <button
                type="button"
                className={form.discountType === "fixed" ? css.segOn : ""}
                onClick={() => setForm((p) => ({ ...p, discountType: "fixed", maxDiscount: "" }))}
              >
                <Banknote size={16} /> Fixed amount
              </button>
            </div>
          </div>

          <label className={css.field}>
            <span>{form.discountType === "percent" ? "Percent off *" : "Amount off *"}</span>
            <input type="number" min="1" value={form.value} onChange={set("value")} />
          </label>

          {form.discountType === "percent" && (
            <label className={css.field}>
              <span>Max discount (0 = no cap)</span>
              <input type="number" min="0" value={form.maxDiscount} onChange={set("maxDiscount")} placeholder="0" />
            </label>
          )}

          <label className={css.field}>
            <span>Minimum nights</span>
            <input type="number" min="1" value={form.minNights} onChange={set("minNights")} />
          </label>

          <label className={css.field}>
            <span>Minimum booking amount</span>
            <input type="number" min="0" value={form.minAmount} onChange={set("minAmount")} placeholder="0" />
          </label>

          <label className={css.field}>
            <span>Valid from</span>
            <input type="date" value={form.validFrom} onChange={set("validFrom")} />
          </label>

          <label className={css.field}>
            <span>Valid until</span>
            <input type="date" value={form.validTo} onChange={set("validTo")} />
          </label>

          <label className={css.field}>
            <span>Usage limit (0 = unlimited)</span>
            <input type="number" min="0" value={form.usageLimit} onChange={set("usageLimit")} placeholder="0" />
          </label>

          <label className={css.field}>
            <span>Uses per guest (0 = unlimited)</span>
            <input type="number" min="0" value={form.perGuestLimit} onChange={set("perGuestLimit")} placeholder="0" />
          </label>

          <label className={`${css.field} ${css.full}`}>
            <span>Description (shown on the offer card)</span>
            <textarea
              className={css.textarea}
              value={form.description}
              onChange={set("description")}
              placeholder="Enjoy 15% off your winter stay with free late checkout."
              maxLength={300}
              rows={2}
            />
          </label>

          <label className={`${css.field} ${css.check}`}>
            <input type="checkbox" checked={form.isActive} onChange={set("isActive")} />
            <span>Coupon is active</span>
          </label>

          <label className={`${css.field} ${css.check} ${css.full}`}>
            <input type="checkbox" checked={form.showToGuests} onChange={set("showToGuests")} />
            <span>Show to guests as a public offer (booking page and website)</span>
          </label>
        </div>

        <div className={css.example}>
          <TrendingUp size={16} />
          <span>
            On a {formatCurrency(example.base)} booking, the guest saves{" "}
            <strong>{formatCurrency(example.off)}</strong> and pays <strong>{formatCurrency(example.final)}</strong>.
          </span>
        </div>

        <footer className={css.modalFoot}>
          <button type="button" className={css.ghost} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={css.primary} disabled={saving}>
            {saving ? <span className={css.spin} /> : <Check size={16} />}
            {isEdit ? "Save changes" : "Create coupon"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function UsageModal({ coupon, onClose }) {
  const [state, setState] = useState({ loading: true, error: "", data: null });

  useEffect(() => {
    let alive = true;

    couponsApi
      .usage(coupon._id)
      .then((data) => alive && setState({ loading: false, error: "", data }))
      .catch((err) => alive && setState({ loading: false, error: getErrorMessage(err), data: null }));

    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [coupon._id, onClose]);

  const { data } = state;

  return (
    <div className={css.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${css.modal} ${css.wide}`} role="dialog" aria-modal="true">
        <header className={css.modalHead}>
          <div>
            <span className={css.eyebrow}>Usage history</span>
            <h2>{coupon.code}</h2>
          </div>
          <button type="button" className={css.close} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        {state.loading && <p className={css.muted}>Loading…</p>}
        {state.error && (
          <div className={css.error} role="alert">
            <AlertCircle size={16} /> {state.error}
          </div>
        )}

        {data && (
          <>
            <div className={css.usageSummary}>
              <div><strong>{data.summary.bookings}</strong><span>Bookings</span></div>
              <div><strong>{formatCurrency(data.summary.discountGiven)}</strong><span>Discount given</span></div>
              <div><strong>{formatCurrency(data.summary.revenue)}</strong><span>Booking revenue</span></div>
            </div>

            {data.reservations.length === 0 ? (
              <p className={css.muted}>No bookings have used this code yet.</p>
            ) : (
              <div className={css.tableWrap}>
                <table className={css.table}>
                  <thead>
                    <tr>
                      <th>Reservation</th>
                      <th>Guest</th>
                      <th>Room</th>
                      <th>Stay</th>
                      <th>Status</th>
                      <th>Discount</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.reservations.map((r) => (
                      <tr key={r._id}>
                        <td>{r.reservationNumber}</td>
                        <td>{r.guest?.name || "-"}</td>
                        <td>{r.room?.roomNumber || "-"}</td>
                        <td>{formatDate(r.checkInDate)} → {formatDate(r.checkOutDate)}</td>
                        <td>{String(r.status).replace("_", " ")}</td>
                        <td>{formatCurrency(r.discountAmount || 0)}</td>
                        <td>{formatCurrency(r.totalAmount || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        <footer className={css.modalFoot}>
          <button type="button" className={css.ghost} onClick={onClose}>Close</button>
        </footer>
      </div>
    </div>
  );
}

export default function ManageCoupons() {
  const [data, setData] = useState({ coupons: [], stats: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [usageFor, setUsageFor] = useState(null);
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState(() => new Set());
  const [bulkDelete, setBulkDelete] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  // Used by buttons (Refresh, after save/delete/toggle): asks the effect below to fetch again.
  const load = useCallback(() => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  // The request lives inside the effect, and state is only set in its callbacks.
  useEffect(() => {
    let alive = true;

    couponsApi
      .list()
      .then((response) => {
        if (!alive) return;
        setData({ coupons: response.coupons || [], stats: response.stats || null });
        setError("");
      })
      .catch((err) => {
        if (alive) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    return data.coupons
      .filter(
        (c) =>
          (filter === "all" || c.status === filter) &&
          (!q || c.code.toLowerCase().includes(q) || (c.title || "").toLowerCase().includes(q))
      )
      .sort(SORTS[sort].fn);
  }, [data.coupons, query, filter, sort]);

  const selectedIds = useMemo(
    () => visible.filter((c) => selected.has(c._id)).map((c) => c._id),
    [visible, selected]
  );
  const allSelected = visible.length > 0 && selectedIds.length === visible.length;

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(visible.map((c) => c._id)));

  const runBulk = async (action) => {
    try {
      const response = await couponsApi.bulk(action, selectedIds);
      toast.success(response.message || "Done.");
      setSelected(new Set());
      setBulkDelete(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const duplicate = async (coupon) => {
    try {
      const response = await couponsApi.duplicate(coupon._id);
      toast.success(response.message || "Coupon duplicated.");
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggle = async (coupon) => {
    try {
      await couponsApi.update(coupon._id, { isActive: !coupon.isActive });
      toast.success(coupon.isActive ? "Coupon disabled." : "Coupon enabled.");
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    try {
      await couponsApi.remove(deleting._id);
      toast.success("Coupon deleted.");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const stats = data.stats || { total: 0, active: 0, redemptions: 0, expiringSoon: 0, discountGiven: 0 };

  return (
    <section className={css.page}>
      <header className={css.hero}>
        <div className={css.heroIcon}>
          <Ticket size={30} />
        </div>
        <div className={css.heroText}>
          <span className={css.eyebrow}>Promotions</span>
          <h1>Promo Codes</h1>
          <p>Create discount codes that guests can apply while booking a room.</p>
        </div>
        <div className={css.heroActions}>
          <button
            type="button"
            className={css.ghost}
            onClick={() => exportCsv(visible)}
            disabled={!visible.length}
            title="Download the listed coupons as a CSV file"
          >
            <Download size={16} /> Export
          </button>
          <button type="button" className={css.ghost} onClick={load} disabled={loading}>
            <RefreshCw size={16} className={loading ? css.rotate : ""} /> Refresh
          </button>
          <button type="button" className={css.primary} onClick={() => setEditing({})}>
            <Plus size={16} /> New coupon
          </button>
        </div>
      </header>

      <div className={css.stats}>
        <Stat icon={Ticket} label="Total coupons" value={stats.total} delay={0} />
        <Stat icon={Check} label="Active now" value={stats.active} delay={70} />
        <Stat icon={TrendingUp} label="Redemptions" value={stats.redemptions} delay={140} />
        <Stat icon={Banknote} label="Discount given" value={formatCurrency(stats.discountGiven || 0)} delay={210} />
        <Stat icon={CalendarClock} label="Ending in 7 days" value={stats.expiringSoon} delay={280} />
      </div>

      <div className={css.toolbar}>
        <label className={css.search}>
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search code or title" />
        </label>
        <label className={css.sort}>
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([key, item]) => (
              <option key={key} value={key}>{item.label}</option>
            ))}
          </select>
        </label>
        <div className={css.chips}>
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              className={filter === item ? css.chipOn : ""}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className={css.error} role="alert">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {visible.length > 0 && (
        <div className={css.bulkBar}>
          <label className={css.selectAll}>
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            <span>{selectedIds.length ? `${selectedIds.length} selected` : "Select all"}</span>
          </label>
          {selectedIds.length > 0 && (
            <div className={css.bulkActions}>
              {Object.entries(BULK_LABELS).map(([action, label]) => (
                <button key={action} type="button" className={css.ghost} onClick={() => runBulk(action)}>
                  {label}
                </button>
              ))}
              <button type="button" className={`${css.ghost} ${css.dangerText}`} onClick={() => setBulkDelete(true)}>
                <Trash2 size={15} /> Delete
              </button>
            </div>
          )}
        </div>
      )}

      {loading && !data.coupons.length ? (
        <div className={css.grid}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={css.skeleton} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className={css.empty}>
          <Ticket size={40} />
          <h3>{data.coupons.length ? "No coupons match your search" : "No promo codes yet"}</h3>
          <p>{data.coupons.length ? "Try another filter." : "Create your first code to start offering discounts."}</p>
          {!data.coupons.length && (
            <button type="button" className={css.primary} onClick={() => setEditing({})}>
              <Plus size={16} /> Create coupon
            </button>
          )}
        </div>
      ) : (
        <div className={css.grid}>
          {visible.map((coupon, index) => (
            <CouponCard
              key={coupon._id}
              coupon={coupon}
              index={index}
              selected={selected.has(coupon._id)}
              onSelect={toggleSelect}
              onEdit={setEditing}
              onDelete={setDeleting}
              onToggle={toggle}
              onDuplicate={duplicate}
              onUsage={setUsageFor}
            />
          ))}
        </div>
      )}

      {editing && (
        <CouponModal
          coupon={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {usageFor && <UsageModal coupon={usageFor} onClose={() => setUsageFor(null)} />}

      {bulkDelete && (
        <div className={css.overlay} onMouseDown={(e) => e.target === e.currentTarget && setBulkDelete(false)}>
          <div className={`${css.modal} ${css.small}`} role="alertdialog" aria-modal="true">
            <h2>Delete {selectedIds.length} coupon{selectedIds.length === 1 ? "" : "s"}?</h2>
            <p className={css.muted}>
              Guests will no longer be able to use these codes. Past bookings keep their discount.
            </p>
            <footer className={css.modalFoot}>
              <button type="button" className={css.ghost} onClick={() => setBulkDelete(false)}>
                Cancel
              </button>
              <button type="button" className={`${css.primary} ${css.dangerSolid}`} onClick={() => runBulk("delete")}>
                <Trash2 size={16} /> Delete all
              </button>
            </footer>
          </div>
        </div>
      )}

      {deleting && (
        <div className={css.overlay} onMouseDown={(e) => e.target === e.currentTarget && setDeleting(null)}>
          <div className={`${css.modal} ${css.small}`} role="alertdialog" aria-modal="true">
            <h2>Delete {deleting.code}?</h2>
            <p className={css.muted}>
              Guests will no longer be able to use this code. Past bookings keep their discount.
            </p>
            <footer className={css.modalFoot}>
              <button type="button" className={css.ghost} onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button type="button" className={`${css.primary} ${css.dangerSolid}`} onClick={confirmDelete}>
                <Trash2 size={16} /> Delete
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}
