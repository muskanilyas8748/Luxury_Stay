import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  MessageSquareQuote,
  RefreshCw,
  Send,
  Sparkles,
  Star,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { createMyFeedback, getMyFeedback, getMyReservations } from "../../api/guestApi";
import { formatDate } from "../../utils/formatters";

import Button from "../../components/common/Button/Button";

import styles from "./GiveFeedback.module.css";

const idOf = (row) => row?._id ?? row?.id ?? "";

const CATEGORIES = [
  { value: "overall", label: "Overall" },
  { value: "room", label: "Room" },
  { value: "staff", label: "Staff" },
  { value: "cleanliness", label: "Cleanliness" },
  { value: "food", label: "Food" },
  { value: "service", label: "Service" },
];

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Exceptional"];

const STATUS = {
  pending: { label: "Awaiting approval", tone: "warn" },
  approved: { label: "Published", tone: "good" },
  rejected: { label: "Not published", tone: "bad" },
};

const load = async () => {
  const [reservations, feedback] = await Promise.all([getMyReservations(), getMyFeedback()]);
  return {
    reservations: reservations.reservations ?? [],
    feedbacks: feedback.feedbacks ?? [],
  };
};

function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  const onKeyDown = (event) => {
    if (["ArrowRight", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      onChange(Math.min(5, (value || 0) + 1));
    } else if (["ArrowLeft", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      onChange(Math.max(1, (value || 2) - 1));
    }
  };

  return (
    <div className={styles.ratingWrap}>
      <div
        className={styles.stars}
        role="radiogroup"
        aria-label="Rating"
        onMouseLeave={() => setHover(0)}
        onKeyDown={onKeyDown}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? "s" : ""} - ${RATING_WORDS[n]}`}
            tabIndex={value === n || (!value && n === 1) ? 0 : -1}
            data-on={n <= shown}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(0)}
            onClick={() => onChange(n)}
          >
            <Star size={34} strokeWidth={1.4} fill={n <= shown ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <span className={styles.ratingWord} aria-live="polite">
        {shown ? RATING_WORDS[shown] : "Tap a star"}
      </span>
    </div>
  );
}

function StaticStars({ value }) {
  return (
    <span className={styles.staticStars} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={15} strokeWidth={1.4} fill={n <= value ? "currentColor" : "none"} data-on={n <= value} />
      ))}
    </span>
  );
}

export default function GiveFeedback() {
  const [params] = useSearchParams();
  const preselect = params.get("reservation") || "";

  const { data, loading, error, refetch } = useFetch(load, []);

  const [choice, setChoice] = useState(preselect);
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState("overall");
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [thanks, setThanks] = useState(false);

  const stays = useMemo(() => {
    if (!data) return [];
    return data.reservations
      .filter((item) => !["cancelled", "no_show"].includes(item.status))
      .sort((a, b) => new Date(b.checkInDate) - new Date(a.checkInDate));
  }, [data]);

  const selected = stays.find((item) => idOf(item) === choice) ?? null;

  const reset = () => {
    setRating(0);
    setCategory("overall");
    setTitle("");
    setComment("");
    setFormError("");
    setChoice("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;

    if (!rating) return setFormError("Please select a star rating.");
    if (!comment.trim()) return setFormError("Please share a few words about your stay.");

    setSending(true);
    setFormError("");

    try {
      const payload = {
        rating,
        category,
        comment: comment.trim(),
      };
      if (selected) payload.reservation = idOf(selected);
      if (title.trim()) payload.title = title.trim();

      const response = await createMyFeedback(payload);
      toast.success(response.message || "Thank you for your review.");
      setThanks(true);
      reset();
      await refetch();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (loading && !data) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading feedback">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        <div className={`${styles.skel} ${styles.skelForm}`} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={styles.page}>
        <div className={styles.empty} role="alert">
          <AlertCircle size={32} strokeWidth={1.2} />
          <h2>We could not load this page</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const feedbacks = [...data.feedbacks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.headGlow} aria-hidden="true" />
        <span className={styles.headGrid} aria-hidden="true" />
        <span className={styles.headDust} aria-hidden="true" />
        <span className={styles.headSq1} aria-hidden="true" />
        <span className={styles.headSq2} aria-hidden="true" />
        <span className={styles.headSq3} aria-hidden="true" />
        <span className={styles.headRailTop} aria-hidden="true" />
        <span className={styles.headRailBottom} aria-hidden="true" />
        <span className={styles.headCornerTL} aria-hidden="true" />
        <span className={styles.headCornerBR} aria-hidden="true" />
        <span className={styles.headBadge} aria-hidden="true">
          <MessageSquareQuote size={26} strokeWidth={1.5} />
        </span>
        <div className={styles.headText}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            <Sparkles size={13} /> Your voice
          </p>
          <h1>
            Tell us about your <em>stay</em>
          </h1>
          <p className={styles.sub}>
            Share your feedback whenever you like: before, during or after your stay. Honest words help us
            refine every detail. Reviews appear publicly after our team approves them.
          </p>
        </div>
      </header>

      {thanks && (
        <div className={styles.thanks} role="status">
          <span>
            <CheckCircle2 size={22} />
          </span>
          <div>
            <strong>Thank you for your review</strong>
            <p>It is now awaiting approval. You can send more feedback at any time.</p>
          </div>
          <button type="button" onClick={() => setThanks(false)} aria-label="Dismiss">
            Dismiss
          </button>
        </div>
      )}

      <form className={styles.form} onSubmit={submit} noValidate>
        <section className={styles.block}>
          <h2 className={styles.blockTitle}>
            <span>1</span> Choose a stay (optional)
          </h2>
          <div className={styles.stays} role="radiogroup" aria-label="Stay to review">
            <button
              type="button"
              role="radio"
              aria-checked={!selected}
              className={!selected ? styles.stayOn : styles.stay}
              onClick={() => setChoice("")}
            >
              <span className={styles.stayIcon}>
                <MessageSquareQuote size={18} />
              </span>
              <span className={styles.stayText}>
                <strong>General feedback</strong>
                <small>Not about one particular stay</small>
              </span>
              {!selected && <CheckCircle2 size={18} className={styles.stayCheck} />}
            </button>

            {stays.map((stay) => {
              const active = selected && idOf(selected) === idOf(stay);
              return (
                <button
                  key={idOf(stay)}
                  type="button"
                  role="radio"
                  aria-checked={Boolean(active)}
                  className={active ? styles.stayOn : styles.stay}
                  onClick={() => setChoice(idOf(stay))}
                >
                  <span className={styles.stayIcon}>
                    <BedDouble size={18} />
                  </span>
                  <span className={styles.stayText}>
                    <strong>
                      Room {stay.room?.roomNumber ?? "-"}
                      {stay.room?.roomType?.name ? ` · ${stay.room.roomType.name}` : ""}
                    </strong>
                    <small>
                      <CalendarDays size={12} /> {formatDate(stay.checkInDate)} → {formatDate(stay.checkOutDate)}
                    </small>
                  </span>
                  {active && <CheckCircle2 size={18} className={styles.stayCheck} />}
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.block}>
          <h2 className={styles.blockTitle}>
            <span>2</span> Rate your experience
          </h2>
          <StarRating value={rating} onChange={setRating} />

          <div className={styles.field}>
            <span>What is this about?</span>
            <div className={styles.chips}>
              {CATEGORIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={category === item.value}
                  className={category === item.value ? styles.chipOn : styles.chip}
                  onClick={() => setCategory(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.block}>
          <h2 className={styles.blockTitle}>
            <span>3</span> Write your review
          </h2>

          <label className={styles.field}>
            <span>Headline (optional)</span>
            <input
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="A quiet, beautiful stay"
            />
          </label>

          <label className={styles.field}>
            <span>Your comments</span>
            <textarea
              rows={6}
              value={comment}
              maxLength={1000}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you love? What could we do better?"
            />
            <small>{comment.length}/1000</small>
          </label>

          {formError && (
            <p className={styles.formError} role="alert">
              <AlertCircle size={15} /> {formError}
            </p>
          )}

          <Button type="submit" size="lg" leftIcon={<Send size={15} />} loading={sending}>
            Submit review
          </Button>
        </section>
      </form>

      {feedbacks.length > 0 && (
        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className={styles.sectionTitle}>
            Your <em>reviews</em>
          </h2>

          <ul className={styles.list}>
            {feedbacks.map((item, index) => {
              const status = STATUS[item.status] ?? { label: item.status, tone: "muted" };
              const reservation = item.reservation && typeof item.reservation === "object" ? item.reservation : null;
              return (
                <li key={idOf(item)} className={styles.review} style={{ "--delay": `${Math.min(index, 8) * 55}ms` }}>
                  <div className={styles.reviewTop}>
                    <StaticStars value={item.rating} />
                    <span className={`${styles.pill} ${styles[`pill_${status.tone}`]}`}>{status.label}</span>
                  </div>

                  {item.title && <h3>{item.title}</h3>}
                  <p className={styles.comment}>{item.comment}</p>

                  <p className={styles.meta}>
                    {CATEGORIES.find((c) => c.value === item.category)?.label ?? "Overall"}
                    {reservation?.reservationNumber ? ` · ${reservation.reservationNumber}` : ""} ·{" "}
                    {formatDate(item.createdAt)}
                  </p>

                  {item.response && (
                    <blockquote className={styles.response}>
                      <span>
                        <MessageSquareQuote size={14} /> Reply from the hotel
                      </span>
                      {item.response}
                    </blockquote>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}