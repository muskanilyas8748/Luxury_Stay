import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Inbox,
  MessageSquareHeart,
  MessageSquareQuote,
  MessageSquareReply,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { FEEDBACK_CATEGORIES, feedbackApi, reportsApi } from "../../api/adminPanelApi";
import { formatDate, idOf, statusTone, titleCase } from "../../components/admin/adminUtils";
import { errorText, useListQuery } from "./adminHelpers";
import SentimentChip from "../../components/ai/SentimentChip";
import AiReplyButton from "../../components/ai/AiReplyButton";
import css from "./ManageFeedback.module.css";

const PAGE_SIZE = 9;
const CATEGORY_OPTIONS = [{ value: "all", label: "All categories" }, ...FEEDBACK_CATEGORIES.map((value) => ({ value, label: titleCase(value) }))];
const RATING_OPTIONS = [{ value: "all", label: "Any rating" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? "s" : ""}` }))];

const loadSummary = async () => {
  const [stats, report] = await Promise.all([feedbackApi.stats(), reportsApi.feedback()]);
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const row of report?.statusReport ?? []) {
    if (row._id in counts) counts[row._id] = row.total;
  }
  return { stats: stats?.statistics ?? {}, counts };
};


function Spinner() {
  return <span className={css.spinner} aria-hidden="true" />;
}

function Badge({ tone = "muted", children }) {
  return (
    <span className={css.badge} data-tone={tone}>
      {children}
    </span>
  );
}

function Stars({ value }) {
  const rating = Math.round(Number(value) || 0);
  return (
    <span className={css.stars} role="img" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={15} data-on={n <= rating} />
      ))}
    </span>
  );
}

function Person({ name, sub }) {
  const initials =
    String(name || "G")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 1)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "G";
  return (
    <div className={css.person}>
      <span className={css.avatar}>{initials}</span>
      <div className={css.personInfo}>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

function StatCard({ index, icon: Icon, label, value, tone, hint }) {
  return (
    <div className={css.stat} data-tone={tone} style={{ "--i": index }}>
      <span className={css.statIcon}>
        <Icon size={20} />
      </span>
      <div className={css.statContent}>
        <span className={css.statLabel}>{label}</span>
        <strong className={css.statValue}>{value}</strong>
        {hint && <small className={css.statHint}>{hint}</small>}
      </div>
      <span className={css.statDecoration} aria-hidden="true" />
    </div>
  );
}

function Chips({ label, value, onChange, options }) {
  return (
    <div className={css.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className={css.chip} data-active={value === option.value} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count !== undefined && <span className={css.chipCount}>{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className={css.select}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function PagerBar({ page, pages, total, limit, onPage }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const numbers = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) numbers.push(n);
    else if (numbers[numbers.length - 1] !== "gap") numbers.push("gap");
  }

  return (
    <nav className={css.pager} aria-label="Pagination">
      <p>
        Showing <strong>{from}–{to}</strong> of <strong>{total}</strong>
      </p>
      <div className={css.pagerButtons}>
        <button type="button" className={css.pageBtn} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={16} />
        </button>
        {numbers.map((n, i) =>
          n === "gap" ? (
            <span key={`gap-${i}`} className={css.pageGap}>
              …
            </span>
          ) : (
            <button key={n} type="button" className={css.pageBtn} data-active={n === page} onClick={() => onPage(n)} aria-current={n === page ? "page" : undefined}>
              {n}
            </button>
          )
        )}
        <button type="button" className={css.pageBtn} onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}

function Banner({ children }) {
  if (!children) return null;
  return (
    <div className={css.banner} role="alert">
      <AlertCircle size={16} />
      <span>{children}</span>
    </div>
  );
}

function Modal({ title, subtitle, onClose, footer, children }) {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    const previousOverflow = document.body.style.overflow;
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <div className={css.overlay} onMouseDown={(event) => event.target === event.currentTarget && closeRef.current()}>
      <div className={css.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <header className={css.dialogHead}>
          <div>
            <h2 className={css.dialogTitle}>{title}</h2>
            {subtitle && <p className={css.dialogSub}>{subtitle}</p>}
          </div>
          <button type="button" className={css.closeBtn} onClick={() => closeRef.current()} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className={css.dialogBody}>{children}</div>
        <footer className={css.dialogFoot}>{footer}</footer>
      </div>
    </div>,
    document.body
  );
}

function ConfirmDialog({ open, title, text, busy, onConfirm, onCancel }) {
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
          <Trash2 size={22} />
        </span>
        <h2 className={css.dialogTitle}>{title}</h2>
        <p className={css.confirmText}>{text}</p>
        <div className={css.confirmActions}>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`${css.btn} ${css.btnDanger}`} onClick={onConfirm} disabled={busy}>
            {busy ? <Spinner /> : <Trash2 size={16} />} Delete
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}


function ReplyModal({ review, onClose, onSaved }) {
  const [text, setText] = useState(review.response ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const value = text.trim();
    if (!value) return setError("Write a reply first.");
    if (value.length > 1000) return setError("A reply cannot exceed 1000 characters.");

    setSaving(true);
    setError("");
    try {
      await feedbackApi.respond(idOf(review), value);
      toast.success("Reply saved.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={review.response ? "Edit reply" : "Reply to guest"}
      subtitle={`${review.guest?.name ?? "Guest"} · ${review.rating} / 5`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="reply-form" className={`${css.btn} ${css.btnPrimary}`} disabled={saving}>
            {saving ? <Spinner /> : <MessageSquareReply size={16} />} Save reply
          </button>
        </>
      }
    >
      <form id="reply-form" className={css.form} onSubmit={submit} noValidate>
        <Banner>{error}</Banner>
        <blockquote className={css.original}>{review.comment || "No written comment."}</blockquote>
        <div className={css.field}>
          <label className={css.label} htmlFor="response">
            Your reply<span className={css.req}> *</span>
          </label>
          <AiReplyButton
            feedbackId={idOf(review)}
            disabled={saving}
            onDraft={(draft) => {
              setText(draft);
              setError("");
            }}
          />
          <textarea
            id="response"
            className={css.control}
            rows={6}
            value={text}
            placeholder="Thank you for staying with us…"
            onChange={(event) => {
              setText(event.target.value);
              setError("");
            }}
          />
          <span className={css.counter} data-over={text.trim().length > 1000}>
            {text.trim().length} / 1000
          </span>
        </div>
      </form>
    </Modal>
  );
}


export default function ManageFeedback() {
  const query = useListQuery({ status: "all", category: "all", rating: "all" });

  const summaryState = useFetch(loadSummary, []);
  const { data, loading, error, refetch } = useFetch(
    () =>
      feedbackApi.list({
        page: query.page,
        limit: PAGE_SIZE,
        status: query.filters.status,
        category: query.filters.category,
        rating: query.filters.rating,
      }),
    [query.page, query.filters.status, query.filters.category, query.filters.rating]
  );

  const reviews = data?.feedbacks ?? [];
  const total = data?.totalFeedbacks ?? 0;
  const pages = data?.totalPages ?? 1;
  const firstLoad = loading && !data;

  const counts = summaryState.data?.counts ?? { pending: 0, approved: 0, rejected: 0 };
  const stats = summaryState.data?.stats ?? {};
  const allCount = counts.pending + counts.approved + counts.rejected;
  const summaryLoading = summaryState.loading && !summaryState.data;

  const [busyId, setBusyId] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [target, setTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const reload = () => {
    refetch();
    summaryState.refetch();
  };

  const moderate = async (review, status) => {
    if (busyId) return;
    setBusyId(idOf(review));
    try {
      await feedbackApi.setStatus(idOf(review), status);
      toast.success(status === "approved" ? "Review approved and published." : status === "rejected" ? "Review rejected." : "Review moved back to pending.");
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  const remove = async () => {
    if (!target || removing) return;
    setRemoving(true);
    try {
      await feedbackApi.remove(idOf(target));
      toast.success("Review deleted.");
      setTarget(null);
      if (reviews.length === 1 && query.page > 1) query.setPage(query.page - 1);
      else refetch();
      summaryState.refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const hasError = !firstLoad && error && !data;

  return (
    <div className={css.page}>
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <MessageSquareQuote size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>07 / GUEST FEEDBACK</span>
          </div>

          <h1>
            Manage <span>Guest Feedback.</span>
          </h1>

          <p>
            Listen to the voice of your guests. Review ratings and
            comments, approve or reject submissions, reply on behalf
            of management and keep the LuxuryStay reputation
            beautifully maintained.
          </p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              REVIEWS, REPLIES & MODERATION
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <Star size={37} strokeWidth={1} />
            </span>

            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>VOICE OF OUR GUESTS</span>

            <strong>Every word counts.</strong>

            <small>RATINGS · REPLIES · REPUTATION</small>
          </div>

          <div className={css.asideNumber}>07</div>
        </div>
      </header>

      <div className={css.statGrid}>
        <StatCard index={0} icon={MessageSquareHeart} label="Total reviews" value={summaryLoading ? "–" : allCount} />
        <StatCard index={1} icon={Check} label="Approved" value={summaryLoading ? "–" : counts.approved} tone="ok" />
        <StatCard index={2} icon={Star} label="Awaiting review" value={summaryLoading ? "–" : counts.pending} tone={counts.pending ? "warn" : "ok"} />
        <StatCard index={3} icon={Star} label="Average rating" value={stats.averageRating ? Number(stats.averageRating).toFixed(1) : "–"} hint="Approved reviews only" />
      </div>

      <div className={css.toolbar}>
        <Chips
          label="Filter by status"
          value={query.filters.status}
          onChange={query.setFilter("status")}
          options={[
            { value: "all", label: "All", count: allCount },
            { value: "pending", label: "Pending", count: counts.pending },
            { value: "approved", label: "Approved", count: counts.approved },
            { value: "rejected", label: "Rejected", count: counts.rejected },
          ]}
        />
        <div className={css.selects}>
          <FilterSelect label="Category" value={query.filters.category} onChange={query.setFilter("category")} options={CATEGORY_OPTIONS} />
          <FilterSelect label="Rating" value={query.filters.rating} onChange={query.setFilter("rating")} options={RATING_OPTIONS} />
        </div>
      </div>

      {firstLoad && (
        <div className={css.reviews} aria-busy="true">
          {[0, 1, 2].map((n) => (
            <span key={n} className={css.skeleton} />
          ))}
        </div>
      )}

      {hasError && (
        <div className={css.state}>
          <span className={css.stateIcon} data-tone="bad">
            <AlertCircle size={26} />
          </span>
          <h3 className={css.stateTitle}>Something went wrong</h3>
          <p className={css.stateText}>{errorText(error)}</p>
          <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => refetch()}>
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      )}

      {!firstLoad && !hasError && reviews.length === 0 && (
        <div className={css.state}>
          <span className={css.stateIcon}>
            <Inbox size={26} />
          </span>
          <h3 className={css.stateTitle}>Nothing here</h3>
          <p className={css.stateText}>Reviews that match these filters will show up here.</p>
        </div>
      )}

      {reviews.length > 0 && (
        <>
          <div className={css.reviews} data-dim={loading}>
            {reviews.map((review, index) => {
              const busy = busyId === idOf(review);
              return (
                <article key={idOf(review)} className={css.review} data-status={review.status} style={{ "--i": index }}>
                  <span className={css.reviewAccent} aria-hidden="true" />

                  <header className={css.reviewHead}>
                    <Person name={review.guest?.name || "Guest"} sub={review.guest?.email || formatDate(review.createdAt)} />
                    <Badge tone={statusTone(review.status)}>{titleCase(review.status)}</Badge>
                  </header>

                  <div className={css.meta}>
                    <Stars value={review.rating} />
                    <Badge tone="gold">{titleCase(review.category)}</Badge>
                    {review.reservation?.reservationNumber && <Badge tone="muted">{review.reservation.reservationNumber}</Badge>}
                    <small className={css.date}>{formatDate(review.createdAt)}</small>
                  </div>

                  {review.title && <h3 className={css.reviewTitle}>{review.title}</h3>}
                  <blockquote className={css.comment}>{review.comment || "No written comment."}</blockquote>
                  {review.ai?.sentiment && (
                    <div style={{ marginBottom: 12 }}>
                      <SentimentChip ai={review.ai} />
                    </div>
                  )}

                  {review.response && (
                    <div className={css.response}>
                      <div className={css.responseHeading}>
                        <MessageSquareReply size={13} /> MANAGEMENT REPLY
                      </div>
                      <p>{review.response}</p>
                      <small>
                        Replied by {review.respondedBy?.name ?? "staff"}
                        {review.respondedAt ? ` · ${formatDate(review.respondedAt, true)}` : ""}
                      </small>
                    </div>
                  )}

                  <footer className={css.actions}>
                    {review.status !== "approved" && (
                      <button type="button" className={`${css.btn} ${css.btnPrimary}`} onClick={() => moderate(review, "approved")} disabled={busy}>
                        {busy ? <Spinner /> : <Check size={16} />} Approve
                      </button>
                    )}
                    {review.status !== "rejected" && (
                      <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={() => moderate(review, "rejected")} disabled={busy}>
                        <X size={16} /> Reject
                      </button>
                    )}
                    <button type="button" className={`${css.btn} ${css.btnReply}`} onClick={() => setReplyTo(review)}>
                      <MessageSquareReply size={16} /> {review.response ? "Edit reply" : "Reply"}
                    </button>
                    <button type="button" className={css.trash} onClick={() => setTarget(review)} aria-label="Delete review">
                      <Trash2 size={16} />
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
          <PagerBar page={query.page} pages={pages} total={total} limit={PAGE_SIZE} onPage={query.setPage} />
        </>
      )}

      {replyTo && (
        <ReplyModal
          review={replyTo}
          onClose={() => setReplyTo(null)}
          onSaved={() => {
            setReplyTo(null);
            refetch();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(target)}
        title="Delete this review?"
        text="The review will be removed permanently and disappear from the website."
        busy={removing}
        onConfirm={remove}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}