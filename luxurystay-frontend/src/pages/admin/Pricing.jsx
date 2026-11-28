import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleDot,
  Coins,
  Gem,
  Inbox,
  Receipt,
  RefreshCw,
  Save,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { analyticsApi, ratesApi, roomsApi } from "../../api/adminPanelApi";
import { formatDate, idOf, money, titleCase } from "../../components/admin/adminUtils";
import { errorText } from "./adminHelpers";
import css from "./Pricing.module.css";

/* Rates & pricing for the admin. Everything here maps to the backend:
   - Room rates          -> /settings/rates (+ /settings/rates/room-types/:id, /rooms/:id)
   - Rate suggestions    -> /analytics/rate-suggestions (approve / reject)
   - Forecast & insights -> /analytics/forecast and /analytics/pricing-insights */

const TABS = [
  { value: "rates", label: "Room rates", icon: Receipt },
  { value: "suggestions", label: "Suggestions", icon: Sparkles },
  { value: "forecast", label: "Forecast", icon: BarChart3 },
];

const STATUS_FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "", label: "All" },
];

const HORIZONS = [7, 14, 30, 60, 90];

const percentChange = (from, to) => (Number(from) > 0 ? Math.round(((Number(to) - Number(from)) / Number(from)) * 1000) / 10 : 0);

function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

function Block({ loading, error, onRetry, label, children }) {
  if (loading) {
    return (
      <div className={css.state}>
        <Spinner />
        <p>Loading {label}…</p>
      </div>
    );
  }
  if (error) {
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
  return children;
}

function Empty({ title, text }) {
  return (
    <div className={css.state}>
      <span className={css.stateIcon} data-tone="soft">
        <Inbox size={24} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Delta({ value }) {
  const tone = value > 0 ? "up" : value < 0 ? "down" : "flat";
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : ArrowRight;
  return (
    <span className={css.delta} data-tone={tone}>
      <Icon size={14} />
      {value > 0 ? "+" : ""}
      {value}%
    </span>
  );
}

/** Small centered dialog. Escape and a click on the backdrop close it unless `busy`. */
function Dialog({ title, text, busy, onClose, children }) {
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !busyRef.current) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return createPortal(
    <div className={css.overlay} onMouseDown={(event) => event.target === event.currentTarget && !busyRef.current && closeRef.current()}>
      <div className={css.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className={css.dialogClose} onClick={onClose} disabled={busy} aria-label="Close">
          <X size={18} />
        </button>
        <h2>{title}</h2>
        {text && <p className={css.dialogText}>{text}</p>}
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ============================== 1. ROOM RATES ============================== */

function RoomRateRows({ typeId, onChanged }) {
  const { data, loading, error, refetch } = useFetch(() => roomsApi.list({ roomType: typeId, limit: 100 }), [typeId]);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const rooms = data?.rooms ?? [];

  const save = async (room) => {
    const id = idOf(room);
    const value = drafts[id];
    const price = Number(value);
    if (value === undefined || String(value).trim() === "" || !Number.isFinite(price) || price < 0) {
      toast.error("Enter a valid price.");
      return;
    }
    setSavingId(id);
    try {
      await ratesApi.setRoomRate(id, price);
      toast.success(`Room ${room.roomNumber} price updated.`);
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      await refetch();
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className={css.rooms}>
      <Block loading={loading && !data} error={error && !data ? error : null} onRetry={refetch} label="rooms">
        {rooms.length === 0 ? (
          <p className={css.mutedLine}>No rooms use this room type yet.</p>
        ) : (
          <ul className={css.roomList}>
            {rooms.map((room) => {
              const id = idOf(room);
              const draft = drafts[id];
              const changed = draft !== undefined && Number(draft) !== Number(room.pricePerNight);
              return (
                <li key={id} className={css.roomRow}>
                  <div className={css.roomName}>
                    <strong>Room {room.roomNumber}</strong>
                    <small>
                      Floor {room.floor ?? "–"} · {titleCase(room.liveStatus ?? room.status)}
                    </small>
                  </div>
                  <span className={css.roomNow}>{money(room.pricePerNight)}</span>
                  <input
                    className={css.control}
                    type="number"
                    min={0}
                    step="any"
                    aria-label={`New price for room ${room.roomNumber}`}
                    placeholder="New price"
                    value={draft ?? ""}
                    onChange={(event) => setDrafts((previous) => ({ ...previous, [id]: event.target.value }))}
                  />
                  <button type="button" className={`${css.btn} ${css.btnSmall} ${css.btnPrimary}`} disabled={!changed || savingId === id} onClick={() => save(room)}>
                    {savingId === id ? <Spinner /> : <Save size={14} />} Save
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Block>
    </div>
  );
}

function RateCard({ rate, index, onChanged }) {
  const id = idOf(rate);
  const [price, setPrice] = useState(String(rate.basePrice ?? ""));
  const [applyToRooms, setApplyToRooms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  const changed = price.trim() !== "" && Number(price) !== Number(rate.basePrice);

  const save = async () => {
    const value = Number(price);
    if (price.trim() === "" || !Number.isFinite(value) || value < 0) {
      toast.error("Enter a valid base price.");
      return;
    }
    setSaving(true);
    try {
      const result = await ratesApi.setRoomTypeRate(id, value, applyToRooms);
      toast.success(result?.message || "Rate updated.");
      setApplyToRooms(false);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const range =
    rate.minRoomPrice == null
      ? "No rooms yet"
      : rate.minRoomPrice === rate.maxRoomPrice
        ? money(rate.minRoomPrice)
        : `${money(rate.minRoomPrice)} – ${money(rate.maxRoomPrice)}`;

  return (
    <li className={css.rateCard} data-off={rate.isActive === false} style={{ "--i": index }}>
      <div className={css.rateTop}>
        <div className={css.rateTitle}>
          <h3>{rate.name}</h3>
          <span className={css.pill} data-tone={rate.isActive === false ? "bad" : "ok"}>
            {rate.isActive === false ? "Inactive" : "Active"}
          </span>
        </div>
        <dl className={css.facts}>
          <div>
            <dt>Base price</dt>
            <dd>{money(rate.basePrice)}</dd>
          </div>
          <div>
            <dt>Rooms</dt>
            <dd>{rate.roomCount ?? 0}</dd>
          </div>
          <div>
            <dt>Room prices</dt>
            <dd>{range}</dd>
          </div>
        </dl>
      </div>

      <div className={css.rateEdit}>
        <label className={css.cell}>
          <span>New base price (per night)</span>
          <input className={css.control} type="number" min={0} step="any" value={price} onChange={(event) => setPrice(event.target.value)} />
        </label>
        <label className={css.check}>
          <input type="checkbox" checked={applyToRooms} onChange={(event) => setApplyToRooms(event.target.checked)} />
          <span>Also set this price on all {rate.roomCount ?? 0} room(s)</span>
        </label>
        <button type="button" className={`${css.btn} ${css.btnPrimary}`} disabled={!changed || saving} onClick={save}>
          {saving ? <Spinner /> : <Save size={16} />} Update rate
        </button>
      </div>

      {(rate.roomCount ?? 0) > 0 && (
        <>
          <button type="button" className={css.toggle} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            <ChevronDown size={16} data-open={open} />
            {open ? "Hide room prices" : "Edit individual room prices"}
          </button>
          {open && <RoomRateRows typeId={id} onChanged={onChanged} />}
        </>
      )}
    </li>
  );
}

function RatesTab() {
  const { data, loading, error, refetch } = useFetch(() => ratesApi.list(), []);
  const rates = data?.rates ?? [];

  return (
    <Block loading={loading && !data} error={error && !data ? error : null} onRetry={refetch} label="rates">
      <p className={css.note}>Changing a rate never touches existing reservations — they keep the price they were booked at.</p>
      {rates.length === 0 ? (
        <Empty title="No room types yet" text="Create a room type first, then manage its rate here." />
      ) : (
        <ul className={css.rateList}>
          {rates.map((rate, index) => (
            <RateCard key={idOf(rate)} rate={rate} index={index} onChanged={() => refetch()} />
          ))}
        </ul>
      )}
    </Block>
  );
}

/* ============================== 2. SUGGESTIONS ============================== */

function ReviewDialog({ suggestion, mode, onClose, onDone }) {
  const approve = mode === "approve";
  const [note, setNote] = useState("");
  const [applyToRooms, setApplyToRooms] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const payload = { reviewNote: note.trim() };
      const result = approve ? await analyticsApi.approve(idOf(suggestion), { ...payload, applyToRooms }) : await analyticsApi.reject(idOf(suggestion), payload);
      toast.success(result?.message || (approve ? "Suggestion approved." : "Suggestion rejected."));
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={approve ? "Approve rate change" : "Reject suggestion"}
      text={
        approve
          ? `${suggestion.roomType?.name ?? "Room type"} base price becomes ${money(suggestion.suggestedPrice)}.`
          : "The staff member who suggested this will be told it was rejected."
      }
      busy={busy}
      onClose={onClose}
    >
      <form className={css.dialogForm} onSubmit={submit}>
        <label className={css.cell}>
          <span>Note to the team (optional)</span>
          <textarea className={css.control} rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a short note…" />
        </label>
        {approve && (
          <label className={css.check}>
            <input type="checkbox" checked={applyToRooms} onChange={(event) => setApplyToRooms(event.target.checked)} />
            <span>Also apply the new price to every active room of this type</span>
          </label>
        )}
        <div className={css.dialogActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={`${css.btn} ${approve ? css.btnPrimary : css.btnDanger}`} disabled={busy}>
            {busy ? <Spinner /> : approve ? <Check size={16} /> : <X size={16} />} {approve ? "Approve" : "Reject"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function SuggestionsTab() {
  const [status, setStatus] = useState("pending");
  const { data, loading, error, refetch } = useFetch(() => analyticsApi.suggestions(status), [status]);
  const [review, setReview] = useState(null); // { suggestion, mode }

  const suggestions = data?.suggestions ?? [];

  return (
    <>
      <div className={css.chips} role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((filter) => (
          <button key={filter.label} type="button" className={css.chip} data-on={status === filter.value} aria-pressed={status === filter.value} onClick={() => setStatus(filter.value)}>
            {filter.label}
          </button>
        ))}
      </div>

      <Block loading={loading && !data} error={error && !data ? error : null} onRetry={refetch} label="suggestions">
        {suggestions.length === 0 ? (
          <Empty title="Nothing here" text={status === "pending" ? "No rate suggestions are waiting for review." : "No suggestions match this filter."} />
        ) : (
          <ul className={css.sugList}>
            {suggestions.map((item, index) => {
              const change = percentChange(item.currentPrice, item.suggestedPrice);
              return (
                <li key={idOf(item)} className={css.sug} style={{ "--i": index }}>
                  <div className={css.sugTop}>
                    <div>
                      <h3>{item.roomType?.name ?? "Deleted room type"}</h3>
                      <p className={css.mutedLine}>
                        By {item.suggestedBy?.name ?? "Unknown"} · {formatDate(item.createdAt, true)}
                      </p>
                    </div>
                    <span className={css.pill} data-tone={item.status === "approved" ? "ok" : item.status === "rejected" ? "bad" : "warn"}>
                      {titleCase(item.status)}
                    </span>
                  </div>

                  <div className={css.priceMove}>
                    <span>{money(item.currentPrice)}</span>
                    <ArrowRight size={18} />
                    <strong>{money(item.suggestedPrice)}</strong>
                    <Delta value={change} />
                  </div>

                  <p className={css.reason}>“{item.reason}”</p>

                  {item.status !== "pending" && (
                    <p className={css.mutedLine}>
                      {titleCase(item.status)} by {item.reviewedBy?.name ?? "admin"} · {formatDate(item.reviewedAt, true)}
                      {item.reviewNote ? ` — ${item.reviewNote}` : ""}
                    </p>
                  )}

                  {item.status === "pending" && (
                    <div className={css.sugActions}>
                      <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => setReview({ suggestion: item, mode: "reject" })}>
                        <X size={16} /> Reject
                      </button>
                      <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={() => setReview({ suggestion: item, mode: "approve" })}>
                        <Check size={16} /> Approve
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      {review && (
        <ReviewDialog
          suggestion={review.suggestion}
          mode={review.mode}
          onClose={() => setReview(null)}
          onDone={() => {
            setReview(null);
            refetch();
          }}
        />
      )}
    </>
  );
}

/* =============================== 3. FORECAST =============================== */

function ApplyDialog({ insight, onClose, onDone }) {
  const [applyToRooms, setApplyToRooms] = useState(false);
  const [busy, setBusy] = useState(false);
  const price = insight.recommendation?.suggestedPrice;

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await ratesApi.setRoomTypeRate(insight.roomType, price, applyToRooms);
      toast.success(result?.message || "Rate updated.");
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Apply recommended price" text={`${insight.name}: ${money(insight.currentBasePrice)} → ${money(price)}`} busy={busy} onClose={onClose}>
      <div className={css.dialogForm}>
        <label className={css.check}>
          <input type="checkbox" checked={applyToRooms} onChange={(event) => setApplyToRooms(event.target.checked)} />
          <span>Also set this price on all rooms of this type</span>
        </label>
        <div className={css.dialogActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={apply} disabled={busy}>
            {busy ? <Spinner /> : <Check size={16} />} Apply price
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function ForecastTab() {
  const [days, setDays] = useState(14);
  const { data, loading, error, refetch } = useFetch(
    async () => {
      const [forecast, insights] = await Promise.all([analyticsApi.forecast(days), analyticsApi.insights(days)]);
      return { forecast, insights };
    },
    [days]
  );
  const [applying, setApplying] = useState(null);

  const forecast = data?.forecast;
  const rows = forecast?.forecast ?? [];
  const insights = data?.insights?.insights ?? [];
  const peak = Math.max(10, ...rows.map((row) => row.expectedOccupancy));

  const stats = forecast
    ? [
        { label: "Active rooms", value: forecast.totalRooms },
        { label: `Avg. last ${forecast.historyDays} days`, value: `${forecast.averageHistoricalOccupancy}%` },
        { label: `Expected next ${days} days`, value: `${forecast.averageExpectedOccupancy}%` },
        { label: "Trend factor", value: `×${forecast.trendFactor}` },
      ]
    : [];

  return (
    <>
      <div className={css.chips} role="group" aria-label="Forecast period">
        {HORIZONS.map((value) => (
          <button key={value} type="button" className={css.chip} data-on={days === value} aria-pressed={days === value} onClick={() => setDays(value)}>
            {value} days
          </button>
        ))}
      </div>

      <Block loading={loading && !data} error={error && !data ? error : null} onRetry={refetch} label="forecast">
        {forecast && (
          <>
            <div className={css.stats}>
              {stats.map((stat, index) => (
                <div key={stat.label} className={css.stat} style={{ "--i": index }}>
                  <small>{stat.label}</small>
                  <strong>{stat.value}</strong>
                </div>
              ))}
            </div>

            <section className={css.panel}>
              <h2>Expected occupancy</h2>
              <div className={css.bars} role="img" aria-label="Expected occupancy by day">
                {rows.map((row, index) => (
                  <div key={row.date} className={css.barCol} title={`${formatDate(row.date)} — ${row.expectedOccupancy}%`}>
                    <span className={css.barValue}>{Math.round(row.expectedOccupancy)}</span>
                    <span
                      className={css.bar}
                      style={{ height: `${Math.max(3, (row.expectedOccupancy / peak) * 100)}%`, animationDelay: `${Math.min(index, 30) * 25}ms` }}
                      data-high={row.expectedOccupancy >= 70}
                    />
                    <span className={css.barLabel}>{new Date(`${row.date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className={css.panel}>
              <h2>Pricing insights</h2>
              {insights.length === 0 ? (
                <p className={css.mutedLine}>No active room types with rooms to analyse.</p>
              ) : (
                <ul className={css.insightList}>
                  {insights.map((insight) => {
                    const rec = insight.recommendation ?? {};
                    const hold = !rec.changePercent;
                    return (
                      <li key={insight.roomType} className={css.insight}>
                        <div className={css.insightMain}>
                          <h3>{insight.name}</h3>
                          <p className={css.mutedLine}>
                            {insight.totalRooms} room(s) · expected occupancy {insight.expectedOccupancy}%
                          </p>
                          <p className={css.reason}>{rec.reason}</p>
                        </div>
                        <div className={css.insightPrice}>
                          <span>{money(insight.currentBasePrice)}</span>
                          <ArrowRight size={16} />
                          <strong>{money(rec.suggestedPrice)}</strong>
                          <Delta value={rec.changePercent ?? 0} />
                        </div>
                        <button type="button" className={`${css.btn} ${css.btnSmall} ${css.btnGhost}`} disabled={hold} onClick={() => setApplying(insight)}>
                          {hold ? "Keep rate" : "Apply price"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </Block>

      {applying && (
        <ApplyDialog
          insight={applying}
          onClose={() => setApplying(null)}
          onDone={() => {
            setApplying(null);
            refetch();
          }}
        />
      )}
    </>
  );
}

/* ================================== PAGE ================================== */

const SUBTITLES = {
  rates: "Set base prices per room type and fine-tune individual rooms.",
  suggestions: "Review rate changes proposed by your team.",
  forecast: "Demand forecast and data-based price recommendations.",
};

export default function Pricing() {
  const [tab, setTab] = useState("rates");

  return (
    <div className={css.page}>
      {/* ===================== MASTHEAD ===================== */}
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <Gem size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>04 / REVENUE</span>
          </div>

          <h1>
            Rates <span>&amp; Pricing.</span>
          </h1>

          <p>{SUBTITLES[tab]}</p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              RATES · SUGGESTIONS · FORECAST
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <Coins size={37} strokeWidth={1} />
            </span>

            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>PRICED WITH PRECISION</span>

            <strong>Smart revenue.</strong>

            <small>RATE CONTROL · DEMAND FORECAST</small>
          </div>

          <div className={css.asideNumber}>04</div>
        </div>
      </header>

      <div className={css.tabs} role="tablist" aria-label="Pricing sections">
        {TABS.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} className={css.tab} data-active={tab === value} onClick={() => setTab(value)}>
            <Icon size={16} strokeWidth={1.7} />
            {label}
          </button>
        ))}
      </div>

      {tab === "rates" && <RatesTab />}
      {tab === "suggestions" && <SuggestionsTab />}
      {tab === "forecast" && <ForecastTab />}
    </div>
  );
}