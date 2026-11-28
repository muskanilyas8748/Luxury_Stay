
import { useState } from "react";
import { Check, Loader2, Ticket, X } from "lucide-react";

import { validatePromoCode } from "../../api/couponApi";
import { getErrorMessage } from "../../api/axiosInstance";
import { formatCurrency } from "../../utils/formatters";

import css from "./PromoField.module.css";

/*
  Promo code box for staff reservation forms.

  applied = { code, discount, key } or null
  onApply = called with the new applied object, or null to remove it

  Discount is counted only while `key` matches the current booking.
  The server validates the promo code again on save.
*/

// Internal helper functions (not exported)
const promoKey = (subtotal, nights, guestId) =>
  `${subtotal}|${nights}|${guestId || ""}`;

const activePromo = (applied, subtotal, nights, guestId) =>
  applied && applied.key === promoKey(subtotal, nights, guestId)
    ? applied
    : null;

export default function PromoField({
  subtotal,
  nights,
  guestId,
  applied,
  onApply,
  disabled = false,
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const key = promoKey(subtotal, nights, guestId);
  const live = activePromo(applied, subtotal, nights, guestId);
  const stale = applied && !live;

  const canTry = !disabled && subtotal > 0 && nights > 0;

  const apply = async () => {
    const code = (stale ? applied.code : input).trim();

    if (!code || !canTry || busy) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await validatePromoCode({
        code,
        subtotal,
        nights,
        ...(guestId ? { guestId } : {}),
      });

      if (response.valid) {
        onApply({
          code: response.code,
          discount: response.discount,
          title: response.title,
          key,
        });

        setInput("");
      } else {
        onApply(null);
        setMessage(
          response.message || "This promo code is not valid."
        );
      }
    } catch (error) {
      onApply(null);
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (busy) return;

    onApply(null);
    setInput("");
    setMessage("");
  };

  if (applied) {
    return (
      <div className={`${css.box} ${live ? css.ok : css.warn}`}>
        <div className={css.row}>
          <Ticket size={16} />

          <strong>{applied.code}</strong>

          {live ? (
            <span className={css.saving}>
              −{formatCurrency(applied.discount)}
            </span>
          ) : (
            <span className={css.note}>
              Booking changed - apply again
            </span>
          )}

          <span className={css.spacer} />

          {stale && (
            <button
              type="button"
              className={css.link}
              onClick={apply}
              disabled={busy || !canTry}
            >
              {busy ? (
                <Loader2 size={14} className={css.spin} />
              ) : (
                <Check size={14} />
              )}
              Re-apply
            </button>
          )}

          <button
            type="button"
            className={css.link}
            onClick={remove}
            disabled={busy}
            aria-label="Remove promo code"
          >
            <X size={14} />
            Remove
          </button>
        </div>

        {message && (
          <small className={css.err}>{message}</small>
        )}
      </div>
    );
  }

  return (
    <div className={css.box}>
      <div className={css.row}>
        <input
          className={css.input}
          value={input}
          onChange={(event) =>
            setInput(event.target.value.toUpperCase())
          }
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
          placeholder="Promo code"
          maxLength={20}
          disabled={disabled || busy}
          aria-label="Promo code"
        />

        <button
          type="button"
          className={css.apply}
          onClick={apply}
          disabled={busy || !input.trim() || !canTry}
        >
          {busy ? (
            <Loader2 size={14} className={css.spin} />
          ) : (
            "Apply"
          )}
        </button>
      </div>

      {!canTry && !disabled && (
        <small className={css.note}>
          Select a room and dates first.
        </small>
      )}

      {message && (
        <small className={css.err}>{message}</small>
      )}
    </div>
  );
}
