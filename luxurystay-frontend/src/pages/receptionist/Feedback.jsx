
import { useState } from "react";
import toast from "react-hot-toast";
import { MessageSquarePlus, MessageSquareText, Star } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../api/axiosInstance";
import { FEEDBACK_CATEGORIES } from "../../utils/constants";
import {
  Badge,
  Btn,
  Chips,
  EmptyState,
  ErrorState,
  Field,
  FormGrid,
  Input,
  Modal,
  Notice,
  Page,
  PageHeader,
  Pager,
  SearchBox,
  Select,
  Skeleton,
  Textarea,
} from "./DeskKit";
import {
  can,
  deskApi,
  idOf,
  refNumber,
  showDay,
  titleCase,
  toneOf,
} from "./receptionUtils";
import styles from "./Feedback.module.css";

const PAGE_SIZE = 10;

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const RATING_FILTERS = [
  { value: "all", label: "Any rating" },
  ...[5, 4, 3, 2, 1].map((n) => ({
    value: String(n),
    label: `${n} star${n > 1 ? "s" : ""}`,
  })),
];

function Stars({ value, size = 15 }) {
  return (
    <span className={styles.stars} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          strokeWidth={1.6}
          data-on={n <= value ? "true" : undefined}
        />
      ))}
    </span>
  );
}

export default function Feedback() {
  const { user } = useAuth();
  const canCreate = can(user, "feedback.create");

  const [status, setStatus] = useState("all");
  const [rating, setRating] = useState("all");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const { data, loading, error, refetch } = useFetch(
    () =>
      deskApi.feedbackPage({
        page,
        limit: PAGE_SIZE,
        ...(status !== "all" ? { status } : {}),
        ...(rating !== "all" ? { rating } : {}),
      }),
    [page, status, rating]
  );

  const feedbacks = data?.feedbacks ?? [];

  if (error && !data) {
    return (
      <Page>
        <PageHeader
          eyebrow="Front desk"
          title="Guest"
          accent="feedback"
        />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Guest"
        accent="feedback"
        subtitle="See what guests say about their stay, and record feedback a guest gives you in person or by phone."
        actions={
          canCreate && (
            <Btn
              icon={MessageSquarePlus}
              onClick={() => setAdding(true)}
            >
              Add feedback
            </Btn>
          )
        }
      />

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <Chips
            options={STATUS_FILTERS}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            label="Feedback status"
          />

          <Select
            value={rating}
            onChange={(e) => {
              setRating(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by rating"
            className={styles.ratingSelect}
          >
            {RATING_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>

        {loading && !data ? (
          <Skeleton rows={4} />
        ) : feedbacks.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="No feedback found"
            text={
              status !== "all" || rating !== "all"
                ? "Nothing matches these filters."
                : "Guest feedback will appear here."
            }
            action={
              canCreate && (
                <Btn
                  icon={MessageSquarePlus}
                  onClick={() => setAdding(true)}
                >
                  Add feedback
                </Btn>
              )
            }
          />
        ) : (
          <>
            <ul className={styles.list}>
              {feedbacks.map((f) => (
                <li key={idOf(f)} className={styles.item}>
                  <div className={styles.head}>
                    <div>
                      <strong>{f.guest?.name ?? "Guest"}</strong>
                      <small>
                        {showDay(f.createdAt)}
                        {f.reservation?.reservationNumber
                          ? ` · ${f.reservation.reservationNumber}`
                          : ""}
                      </small>
                    </div>

                    <div className={styles.meta}>
                      <Stars value={Number(f.rating) || 0} />
                      <Badge tone="muted">
                        {titleCase(f.category)}
                      </Badge>
                      <Badge tone={toneOf(f.status)}>
                        {titleCase(f.status)}
                      </Badge>
                    </div>
                  </div>

                  {f.title && (
                    <h3 className={styles.title}>{f.title}</h3>
                  )}

                  <p className={styles.comment}>{f.comment}</p>

                  {f.response && (
                    <blockquote className={styles.reply}>
                      <small>
                        Hotel reply
                        {f.respondedBy?.name
                          ? ` · ${f.respondedBy.name}`
                          : ""}
                      </small>
                      {f.response}
                    </blockquote>
                  )}
                </li>
              ))}
            </ul>

            <Pager
              page={page}
              pages={data?.totalPages ?? 1}
              total={data?.totalFeedbacks ?? feedbacks.length}
              onPage={setPage}
              noun="reviews"
            />
          </>
        )}
      </section>

      {adding && (
        <AddFeedback
          onClose={() => setAdding(false)}
          onSaved={async () => {
            setAdding(false);
            await refetch();
          }}
        />
      )}
    </Page>
  );
}


function AddFeedback({ onClose, onSaved }) {
  const [term, setTerm] = useState("");
  const [guest, setGuest] = useState(null);

  const [reservation, setReservation] = useState({
    guestId: "",
    value: "",
  });

  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState("overall");
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const search = useDebounce(term.trim(), 350);
  const guestId = guest ? idOf(guest) : "";

  const selectedReservation =
    reservation.guestId === guestId ? reservation.value : "";

  const found = useFetch(
    () =>
      search.length >= 2 && !guest
        ? deskApi.guestsPage({
            page: 1,
            limit: 6,
            search,
          })
        : Promise.resolve(null),
    [search, guest]
  );

  const stays = useFetch(
    () =>
      guestId
        ? deskApi.reservations({
            guest: guestId,
            status: "checked_out",
          })
        : Promise.resolve([]),
    [guestId]
  );

  const choices = found.data?.guests ?? [];
  const past = stays.data ?? [];

  const save = async () => {
    const next = {};

    if (!guestId) {
      next.guest = "Choose the guest this feedback is from.";
    }

    if (!rating) {
      next.rating = "Pick a rating from 1 to 5.";
    }

    if (!comment.trim()) {
      next.comment = "Write what the guest said.";
    }

    setErrors(next);

    if (Object.keys(next).length) return;

    setSaving(true);

    try {
      await deskApi.createFeedback({
        guest: guestId,
        rating,
        category,
        comment: comment.trim(),
        ...(selectedReservation
          ? { reservation: selectedReservation }
          : {}),
        ...(title.trim() ? { title: title.trim() } : {}),
      });

      toast.success(
        "Feedback recorded. It is waiting for approval."
      );

      await onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Add guest feedback"
      subtitle="Record feedback on behalf of a guest."
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Btn
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Btn>

          <Btn
            onClick={save}
            loading={saving}
            icon={MessageSquarePlus}
          >
            Save feedback
          </Btn>
        </>
      }
    >
      <FormGrid>
        <Field
          label="Guest"
          required
          span="2"
          error={errors.guest}
        >
          {guest ? (
            <div className={styles.picked}>
              <div>
                <strong>{guest.name}</strong>
                <small>
                  {[guest.phone, guest.email]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>

              <Btn
                size="sm"
                variant="ghost"
                onClick={() => {
                  setGuest(null);
                  setTerm("");
                  setErrors((e) => ({
                    ...e,
                    guest: undefined,
                  }));
                }}
              >
                Change
              </Btn>
            </div>
          ) : (
            <>
              <SearchBox
                value={term}
                onChange={setTerm}
                placeholder="Search guest by name, phone or email"
                label="Search guests"
              />

              {search.length >= 2 && (
                <ul className={styles.results}>
                  {found.loading ? (
                    <li className={styles.hintRow}>
                      Searching…
                    </li>
                  ) : choices.length === 0 ? (
                    <li className={styles.hintRow}>
                      No guest found.
                    </li>
                  ) : (
                    choices.map((g) => (
                      <li key={idOf(g)}>
                        <button
                          type="button"
                          onClick={() => {
                            setGuest(g);
                            setErrors((e) => ({
                              ...e,
                              guest: undefined,
                            }));
                          }}
                        >
                          <strong>{g.name}</strong>
                          <small>
                            {[g.phone, g.email]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </>
          )}
        </Field>

        <Field
          label="Stay (optional)"
          span="2"
          hint="Only completed stays of this guest can be linked."
        >
          {(id) => (
            <Select
              id={id}
              value={selectedReservation}
              onChange={(e) =>
                setReservation({
                  guestId,
                  value: e.target.value,
                })
              }
              disabled={!guestId || stays.loading}
            >
              <option value="">Not linked to a stay</option>

              {past.map((r) => (
                <option key={idOf(r)} value={idOf(r)}>
                  {refNumber(r)} · {showDay(r.checkInDate)} –{" "}
                  {showDay(r.checkOutDate)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field
          label="Rating"
          required
          error={errors.rating}
        >
          <div
            className={styles.picker}
            role="radiogroup"
            aria-label="Rating"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                data-on={n <= rating ? "true" : undefined}
                onClick={() => {
                  setRating(n);
                  setErrors((e) => ({
                    ...e,
                    rating: undefined,
                  }));
                }}
              >
                <Star size={24} strokeWidth={1.6} />
              </button>
            ))}
          </div>
        </Field>

        <Field label="Category">
          {(id) => (
            <Select
              id={id}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {titleCase(c)}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Title (optional)" span="2">
          {(id) => (
            <Input
              id={id}
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="A few words that sum it up"
            />
          )}
        </Field>

        <Field
          label="What the guest said"
          required
          span="2"
          error={errors.comment}
          hint={`${comment.length}/1000`}
        >
          {(id) => (
            <Textarea
              id={id}
              rows={4}
              value={comment}
              maxLength={1000}
              onChange={(e) => {
                setComment(e.target.value);
                setErrors((er) => ({
                  ...er,
                  comment: undefined,
                }));
              }}
              placeholder="Write the feedback in the guest's own words."
            />
          )}
        </Field>
      </FormGrid>

      <Notice tone="info">
        New feedback is saved as pending. A manager reviews it before
        it can appear on the website.
      </Notice>
    </Modal>
  );
}
