import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, Check, Clock3, Copy, Sparkles, Ticket } from "lucide-react";

import { getPublicOffers } from "../../api/couponApi";
import { formatCurrency, formatDate } from "../../utils/formatters";

import css from "./OffersStrip.module.css";

const valueLabel = (o) =>
  o.discountType === "percent" ? `${o.value}%` : formatCurrency(o.value);

const daysLeft = (date) => {
  if (!date) return null;
  const d = Math.ceil((new Date(date) - Date.now()) / 86400000);
  return d >= 0 ? d : null;
};

/**
 * Public offers as square ticket cards.
 *  - onUse(code): when given, shows an "Use code" button (booking page).
 *  - without onUse, the card copies the code (landing page).
 */
export default function OffersStrip({
  onUse,
  activeCode = "",
  title = "Current offers",
  subtitle = "Save on your stay with these exclusive codes.",
  hideWhenEmpty = true,
  id,
}) {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    let alive = true;

    getPublicOffers()
      .then((res) => alive && setOffers(res.offers || []))
      .catch(() => alive && setOffers([]))
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
    };
  }, []);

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

  if (!loading && offers.length === 0 && hideWhenEmpty) return null;

  return (
    <section className={css.wrap} id={id} aria-label={title}>
      <header className={css.head}>
        <span className={css.headIcon}>
          <Sparkles size={18} />
        </span>
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </header>

      <div className={css.row}>
        {loading
          ? [0, 1, 2].map((i) => <div key={i} className={css.skeleton} />)
          : offers.map((offer, index) => {
              const left = daysLeft(offer.validTo);
              const selected = activeCode && activeCode === offer.code;
              const upcoming = offer.status === "scheduled";

              return (
                <article
                  key={offer.code}
                  className={`${css.ticket} ${selected ? css.selected : ""} ${upcoming ? css.upcoming : ""}`}
                  style={{ animationDelay: `${Math.min(index, 8) * 80}ms` }}
                >
                  <div className={css.value}>
                    <strong>{valueLabel(offer)}</strong>
                    <span>OFF</span>
                  </div>

                  <div className={css.body}>
                    <h3>{offer.title || "Special offer"}</h3>
        {offer.description && <p style={{ margin: "0.3rem 0 0", fontSize: "0.82rem", opacity: 0.8, lineHeight: 1.4 }}>{offer.description}</p>}

                    <button
                      type="button"
                      className={css.code}
                      onClick={() => copy(offer.code)}
                      title="Copy code"
                    >
                      <span>{offer.code}</span>
                      {copied === offer.code ? <Check size={14} /> : <Copy size={14} />}
                    </button>

                    <ul className={css.facts}>
                      {upcoming && (
                        <li className={css.soon}>
                          <CalendarClock size={12} />
                          Starts {formatDate(offer.validFrom)}
                        </li>
                      )}
                      {offer.minNights > 1 && <li>Min {offer.minNights} nights</li>}
                      {offer.minAmount > 0 && <li>Min {formatCurrency(offer.minAmount)}</li>}
                      {offer.discountType === "percent" && offer.maxDiscount > 0 && (
                        <li>Up to {formatCurrency(offer.maxDiscount)}</li>
                      )}
                      {offer.spotsLeft !== null && <li>{offer.spotsLeft} left</li>}
                      {offer.validTo && (
                        <li className={left !== null && left <= 3 ? css.urgent : ""}>
                          <Clock3 size={12} />
                          {left === 0 ? "Ends today" : `Until ${formatDate(offer.validTo)}`}
                        </li>
                      )}
                    </ul>

                    {onUse && (
                      <button
                        type="button"
                        className={css.use}
                        onClick={() => onUse(offer.code)}
                        disabled={selected || upcoming}
                      >
                        <Ticket size={14} />{" "}
                        {upcoming
                          ? `Starts ${formatDate(offer.validFrom)}`
                          : selected
                            ? "Code selected"
                            : "Use this code"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
      </div>
    </section>
  );
}