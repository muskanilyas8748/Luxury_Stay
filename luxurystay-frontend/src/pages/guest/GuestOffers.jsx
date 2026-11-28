import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  BedDouble,
  CalendarClock,
  Check,
  Clock3,
  Copy,
  Flame,
  Percent,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  TicketCheck,
  Wallet,
} from "lucide-react";

import { getPublicOffers } from "../../api/couponApi";
import { getErrorMessage } from "../../api/axiosInstance";
import { formatCurrency, formatDate } from "../../utils/formatters";

import css from "./GuestOffers.module.css";

const FILTERS = [
  { key: "all", label: "All offers" },
  { key: "percent", label: "Percentage" },
  { key: "fixed", label: "Fixed amount" },
  { key: "ending", label: "Ending soon" },
  { key: "upcoming", label: "Upcoming" },
];

const SORTS = [
  { key: "best", label: "Best value" },
  { key: "ending", label: "Ending soon" },
  { key: "newest", label: "Newest" },
];

const STEPS = [
  { icon: Ticket, title: "Pick an offer", text: "Choose a code that fits your stay and copy it." },
  { icon: BedDouble, title: "Choose your room", text: "Search your dates and select any available room." },
  { icon: TicketCheck, title: "Apply the code", text: "Enter it in the booking panel. Your total updates instantly." },
];

const SAMPLE_BOOKING = 50000;

const daysLeft = (date) => {
  if (!date) return null;
  const d = Math.ceil((new Date(date) - Date.now()) / 86400000);
  return d >= 0 ? d : null;
};

const valueLabel = (o) =>
  o.discountType === "percent" ? `${o.value}%` : formatCurrency(o.value);

// What the offer saves on a sample booking, used only to rank "best value".
const sampleSaving = (o) => {
  let off = o.discountType === "percent" ? (SAMPLE_BOOKING * o.value) / 100 : o.value;
  if (o.discountType === "percent" && o.maxDiscount > 0) off = Math.min(off, o.maxDiscount);
  return Math.max(0, Math.min(off, SAMPLE_BOOKING));
};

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

function OfferCard({ offer, index, onCopy, copied, onBook }) {
  const upcoming = offer.status === "scheduled";
  const left = daysLeft(offer.validTo);
  const urgent = !upcoming && left !== null && left <= 3;

  return (
    <article
      className={`${css.card} ${upcoming ? css.cardSoon : ""}`}
      style={{ animationDelay: `${Math.min(index, 10) * 70}ms` }}
    >
      <div className={css.cardValue}>
        <strong>{valueLabel(offer)}</strong>
        <span>OFF</span>
      </div>

      <div className={css.cardBody}>
        <div className={css.cardMain}>
          <div className={css.tags}>
            <span className={css.tag}>{offer.discountType === "percent" ? "Percentage" : "Fixed amount"}</span>
            {upcoming && (
              <span className={`${css.tag} ${css.tagSoon}`}>
                <CalendarClock size={12} /> Upcoming
              </span>
            )}
            {urgent && (
              <span className={`${css.tag} ${css.tagUrgent}`}>
                <Flame size={12} /> {left === 0 ? "Ends today" : `${left} day${left === 1 ? "" : "s"} left`}
              </span>
            )}
          </div>

          <h3>{offer.title || "Special offer"}</h3>
        {offer.description && <p style={{ margin: "0.3rem 0 0", fontSize: "0.82rem", opacity: 0.8, lineHeight: 1.4 }}>{offer.description}</p>}

          <button type="button" className={css.code} onClick={() => onCopy(offer.code)} title="Copy code">
            <span>{offer.code}</span>
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
        </div>

        <ul className={css.terms}>
          <li>
            <Clock3 size={13} />
            {upcoming
              ? `Starts ${formatDate(offer.validFrom)}${offer.validTo ? ` · until ${formatDate(offer.validTo)}` : ""}`
              : offer.validTo
                ? `Valid until ${formatDate(offer.validTo)}`
                : "No end date"}
          </li>
          <li>
            <BedDouble size={13} />
            {offer.minNights > 1 ? `Minimum ${offer.minNights} nights` : "Any length of stay"}
          </li>
          {offer.minAmount > 0 && (
            <li>
              <Wallet size={13} />
              Booking of {formatCurrency(offer.minAmount)} or more
            </li>
          )}
          {offer.discountType === "percent" && offer.maxDiscount > 0 && (
            <li>
              <Percent size={13} />
              Saves up to {formatCurrency(offer.maxDiscount)}
            </li>
          )}
          {offer.spotsLeft !== null && (
            <li>
              <Ticket size={13} />
              Only {offer.spotsLeft} use{offer.spotsLeft === 1 ? "" : "s"} left
            </li>
          )}
        </ul>

        <div className={css.cardAction}>
          {upcoming ? (
            <button type="button" className={css.bookBtn} disabled>
              <CalendarClock size={15} /> Starts {formatDate(offer.validFrom)}
            </button>
          ) : (
            <button type="button" className={css.bookBtn} onClick={() => onBook(offer.code)}>
              Book with this code <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function GuestOffers() {
  const navigate = useNavigate();

  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("best");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    let alive = true;

    getPublicOffers()
      .then((res) => {
        if (!alive) return;
        setOffers(res.offers || []);
        setError("");
      })
      .catch((err) => alive && setError(getErrorMessage(err)))
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const stats = useMemo(() => {
    const active = offers.filter((o) => o.status !== "scheduled");
    const upcoming = offers.length - active.length;

    const ending = active.filter((o) => {
      const d = daysLeft(o.validTo);
      return d !== null && d <= 7;
    }).length;

    const best = offers.reduce((top, o) => (sampleSaving(o) > sampleSaving(top || o) ? o : top), null);

    return {
      total: active.length,
      upcoming,
      best: best ? valueLabel(best) : "-",
      ending,
    };
  }, [offers]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = offers.filter((o) => {
      if (q && !o.code.toLowerCase().includes(q) && !(o.title || "").toLowerCase().includes(q)) return false;
      if (filter === "percent" || filter === "fixed") return o.discountType === filter;
      if (filter === "upcoming") return o.status === "scheduled";
      if (filter === "ending") {
        const d = daysLeft(o.validTo);
        return o.status !== "scheduled" && d !== null && d <= 7;
      }
      return true;
    });

    const far = Number.MAX_SAFE_INTEGER;

    if (sort === "best") return [...list].sort((a, b) => sampleSaving(b) - sampleSaving(a));
    if (sort === "ending") {
      return [...list].sort((a, b) => (daysLeft(a.validTo) ?? far) - (daysLeft(b.validTo) ?? far));
    }
    return list;
  }, [offers, query, filter, sort]);

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      toast.success(`Code ${code} copied.`);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      toast.error("Could not copy the code.");
    }
  };

  const book = (code) => navigate("/guest/book", { state: { promoCode: code } });

  return (
    <section className={css.page}>
      <header className={css.hero}>
        <span className={css.heroGlow} aria-hidden="true" />
        <div className={css.heroIcon}>
          <Ticket size={32} />
        </div>
        <div className={css.heroText}>
          <span className={css.eyebrow}>
            <Sparkles size={13} /> Exclusive for our guests
          </span>
          <h1>Offers &amp; Promo Codes</h1>
          <p>Save on your next stay. Copy a code, choose your room and apply it while booking.</p>
        </div>
        <button type="button" className={css.ghost} onClick={refresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? css.rotate : ""} /> Refresh
        </button>
      </header>

      <div className={css.stats}>
        <Stat icon={Ticket} label="Active offers" value={stats.total} delay={0} />
        <Stat icon={CalendarClock} label="Upcoming offers" value={stats.upcoming} delay={70} />
        <Stat icon={Percent} label="Best offer" value={stats.best} delay={140} />
        <Stat icon={Clock3} label="Ending in 7 days" value={stats.ending} delay={210} />
      </div>

      <div className={css.toolbar}>
        <label className={css.search}>
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search offers or codes" />
        </label>

        <div className={css.chips}>
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={filter === item.key ? css.chipOn : ""}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className={css.sort}>
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className={css.error}>{error}</div>}

      {loading && !offers.length ? (
        <div className={css.list}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={css.skeleton} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className={css.empty}>
          <Ticket size={42} />
          <h3>{offers.length ? "No offers match your search" : "No offers right now"}</h3>
          <p>
            {offers.length
              ? "Try another filter or search."
              : "New offers appear here as soon as the hotel publishes them. Please check back soon."}
          </p>
          <button type="button" className={css.primary} onClick={() => navigate("/guest/book")}>
            Browse rooms <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className={css.list}>
          {visible.map((offer, index) => (
            <OfferCard
              key={offer.code}
              offer={offer}
              index={index}
              copied={copied === offer.code}
              onCopy={copy}
              onBook={book}
            />
          ))}
        </div>
      )}

      <section className={css.how} aria-label="How to use an offer">
        <h2>How it works</h2>
        <ol className={css.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} style={{ animationDelay: `${i * 90}ms` }}>
              <span className={css.stepNo}>{i + 1}</span>
              <step.icon size={22} />
              <strong>{step.title}</strong>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <p className={css.note}>
          One promo code can be used per booking. Offers cannot be combined, and the discount is
          confirmed when you apply the code on the booking screen.
        </p>
      </section>
    </section>
  );
}