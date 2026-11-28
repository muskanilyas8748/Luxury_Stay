import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CalendarX2,
  Check,
  CheckCircle2,
  Clock3,
  ConciergeBell,
  CreditCard,
  Eye,
  ImageOff,
  KeyRound,
  Moon,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  cancelMyReservation,
  getCancellationTerms,
  getMyFeedback,
  getMyInvoices,
  getMyReservations,
  mediaUrl,
} from "../../api/guestApi";
import { formatCurrency, formatDate, formatDateTime } from "../../utils/formatters";

import Modal from "../../components/common/Modal/Modal";
import Button from "../../components/common/Button/Button";

import styles from "./MyBookings.module.css";

const idOf = (row) => row?._id ?? row?.id ?? "";

const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const STATUS = {
  pending: { label: "Pending", tone: "warn" },
  confirmed: { label: "Confirmed", tone: "info" },
  checked_in: { label: "In-house", tone: "good" },
  checked_out: { label: "Completed", tone: "muted" },
  cancelled: { label: "Cancelled", tone: "bad" },
  no_show: { label: "No-show", tone: "bad" },
};

const PAYMENT = {
  unpaid: { label: "Unpaid", tone: "warn" },
  partially_paid: { label: "Part paid", tone: "info" },
  paid: { label: "Paid", tone: "good" },
  refunded: { label: "Refunded", tone: "muted" },
};

const TABS = [
  { key: "all", label: "All", match: () => true },
  { key: "upcoming", label: "Upcoming", match: (r) => ["pending", "confirmed"].includes(r.status) },
  { key: "inhouse", label: "In-house", match: (r) => r.status === "checked_in" },
  { key: "past", label: "Completed", match: (r) => r.status === "checked_out" },
  { key: "cancelled", label: "Cancelled", match: (r) => ["cancelled", "no_show"].includes(r.status) },
];

const canCancel = (reservation) =>
  ["pending", "confirmed"].includes(reservation.status) &&
  !["paid", "partially_paid"].includes(reservation.paymentStatus);

const load = async () => {
  const [reservations, feedback, invoices] = await Promise.allSettled([
    getMyReservations(),
    getMyFeedback(),
    getMyInvoices(),
  ]);

  if (reservations.status === "rejected") throw reservations.reason;

  return {
    reservations: reservations.value?.reservations ?? [],
    feedbacks: feedback.status === "fulfilled" ? feedback.value?.feedbacks ?? [] : [],
    invoices: invoices.status === "fulfilled" ? invoices.value?.invoices ?? [] : [],
  };
};

function Pill({ tone = "muted", icon: Icon, children }) {
  return (
    <span className={`${styles.pill} ${styles[`pill_${tone}`]}`}>
      {Icon && <Icon size={11} />}
      {children}
    </span>
  );
}

function Photo({ src, alt }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={styles.photoFallback} aria-hidden="true">
        <ImageOff size={24} strokeWidth={1.3} />
      </span>
    );
  }

  return <img src={src} alt={alt} loading="lazy" className={styles.photoImg} onError={() => setFailed(true)} />;
}

function Timeline({ reservation }) {
  const status = reservation.status;
  const cancelled = ["cancelled", "no_show"].includes(status);
  const rank = { pending: 0, confirmed: 1, checked_in: 2, checked_out: 3 }[status] ?? 0;

  const steps = cancelled
    ? [
        { label: "Booked", note: formatDateTime(reservation.createdAt), state: "done" },
        {
          label: status === "no_show" ? "No-show" : "Cancelled",
          note: reservation.cancelledAt ? formatDateTime(reservation.cancelledAt) : "",
          state: "bad",
        },
      ]
    : [
        { label: "Booked", note: formatDateTime(reservation.createdAt), state: "done" },
        { label: "Confirmed", note: "", state: rank >= 1 ? "done" : "wait" },
        { label: "Checked in", note: "", state: rank >= 2 ? "done" : "wait" },
        { label: "Checked out", note: "", state: rank >= 3 ? "done" : "wait" },
      ];

  const current = steps.findIndex((step) => step.state === "wait") - 1;

  return (
    <ol className={styles.timeline}>
      {steps.map((step, index) => (
        <li
          key={step.label}
          data-state={step.state}
          data-current={!cancelled && index === current ? "true" : undefined}
        >
          <span className={styles.timelineDot}>
            {step.state === "done" && <Check size={11} strokeWidth={3} />}
            {step.state === "bad" && <X size={11} strokeWidth={3} />}
          </span>
          <strong>{step.label}</strong>
          {step.note && <small>{step.note}</small>}
        </li>
      ))}
    </ol>
  );
}

export default function MyBookings() {
  const { data, loading, error, refetch } = useFetch(load, []);

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [terms, setTerms] = useState({ loading: false, error: "", data: null });
  const [cancelling, setCancelling] = useState(false);

  const reservations = useMemo(() => data?.reservations ?? [], [data]);

  const reviewedIds = useMemo(
    () =>
      new Set(
        (data?.feedbacks ?? [])
          .map((item) => idOf(item.reservation) || item.reservation)
          .filter(Boolean)
      ),
    [data]
  );

  const invoiceByReservation = useMemo(() => {
    const map = new Map();
    (data?.invoices ?? []).forEach((item) => {
      const key = idOf(item.reservation) || item.reservation;
      if (key) map.set(key, item);
    });
    return map;
  }, [data]);

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((item) => [item.key, reservations.filter(item.match).length])),
    [reservations]
  );

  const visible = useMemo(() => {
    const active = TABS.find((item) => item.key === tab) ?? TABS[0];
    const needle = search.trim().toLowerCase();

    const list = reservations.filter((item) => {
      if (!active.match(item)) return false;
      if (!needle) return true;
      return [item.reservationNumber, item.room?.roomNumber, item.room?.roomType?.name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });

    const direction = tab === "upcoming" ? 1 : -1;
    return list.sort((a, b) => direction * (new Date(a.checkInDate) - new Date(b.checkInDate)));
  }, [reservations, tab, search]);

  const openCancel = async (reservation) => {
    setCancelTarget(reservation);
    setTerms({ loading: true, error: "", data: null });

    try {
      const response = await getCancellationTerms(idOf(reservation));
      setTerms({ loading: false, error: "", data: response });
    } catch (err) {
      setTerms({ loading: false, error: getErrorMessage(err), data: null });
    }
  };

  const closeCancel = () => {
    if (cancelling) return;
    setCancelTarget(null);
  };

  const confirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);

    try {
      const response = await cancelMyReservation(idOf(cancelTarget));
      toast.success(response.message || "Your reservation has been cancelled.");
      setCancelTarget(null);
      setDetail(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setTerms((prev) => ({ ...prev, error: getErrorMessage(err) }));
    } finally {
      setCancelling(false);
    }
  };

  const cancellation = terms.data?.cancellation;

  const renderActions = (reservation, { inModal = false } = {}) => {
    const reviewed = reviewedIds.has(idOf(reservation));
    const linkedInvoice = invoiceByReservation.get(idOf(reservation));

    return (
      <div className={styles.actions}>
        {!inModal && (
          <Button variant="secondary" size="sm" leftIcon={<Eye size={14} />} onClick={() => setDetail(reservation)}>
            Details
          </Button>
        )}

        {reservation.status === "checked_in" && (
          <Link to="/guest/services" className={styles.linkBtn}>
            <ConciergeBell size={14} /> Request service
          </Link>
        )}

        {reservation.status === "checked_out" && !reviewed && (
          <Link to={`/guest/feedback?reservation=${idOf(reservation)}`} className={styles.linkBtnGold}>
            <Star size={14} /> Leave a review
          </Link>
        )}

        {reservation.status === "checked_out" && reviewed && (
          <span className={styles.reviewed}>
            <CheckCircle2 size={14} /> Reviewed
          </span>
        )}

        {linkedInvoice && (
          <Link to={`/guest/invoices?reservation=${idOf(reservation)}`} className={styles.linkBtn}>
            <Receipt size={14} /> Invoice
          </Link>
        )}

        {canCancel(reservation) && (
          <Button variant="danger" size="sm" leftIcon={<CalendarX2 size={14} />} onClick={() => openCancel(reservation)}>
            Cancel
          </Button>
        )}
      </div>
    );
  };

  if (loading && !data) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading your bookings">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        {[0, 1, 2].map((n) => (
          <div key={n} className={`${styles.skel} ${styles.skelCard}`} />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className={styles.page}>
        <div className={styles.empty} role="alert">
          <AlertCircle size={32} strokeWidth={1.2} />
          <h2>We could not load your bookings</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.headAura} aria-hidden="true" />
        <span className={styles.headFrameOuter} aria-hidden="true" />
        <span className={styles.headFrameInner} aria-hidden="true" />
        <span className={styles.headGrid} aria-hidden="true" />
        <span className={styles.headDust} aria-hidden="true" />
        <span className={styles.headRailTop} aria-hidden="true" />
        <span className={styles.headRailBottom} aria-hidden="true" />
        <span className={styles.headCornerTL} aria-hidden="true" />
        <span className={styles.headCornerBR} aria-hidden="true" />

        <div className={styles.headContent}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            <Sparkles size={13} /> Reservations
          </p>
          <h1 className={styles.title}>
            My <em>bookings</em>
          </h1>
          <p className={styles.sub}>
            Every stay in one place. Review details, follow progress or cancel an upcoming
            reservation.
          </p>

          <ul className={styles.headStats}>
            <li>
              <strong>{counts.all}</strong>
              <span>Total</span>
            </li>
            <li>
              <strong>{counts.upcoming}</strong>
              <span>Upcoming</span>
            </li>
            <li>
              <strong>{counts.inhouse}</strong>
              <span>In-house</span>
            </li>
          </ul>
        </div>

        <aside className={styles.headSide}>
          <div className={styles.headCard}>
            <span className={styles.headCardMark} aria-hidden="true" />
            <p className={styles.headCardLabel}>Concierge</p>
            <p className={styles.headCardLine}>
              <Clock3 size={13} /> Check-in from 14:00
            </p>
            <p className={styles.headCardLine}>
              <Clock3 size={13} /> Check-out by 12:00
            </p>
            <Link to="/guest/book" className={styles.bookBtn}>
              <BedDouble size={16} /> Book a room
            </Link>
          </div>
        </aside>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Filter bookings">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={tab === item.key ? styles.tabActive : styles.tab}
              onClick={() => setTab(item.key)}
            >
              {item.label}
              <span>{counts[item.key]}</span>
            </button>
          ))}
        </div>

        <label className={styles.search}>
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by reservation or room"
            aria-label="Search bookings"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          <CalendarDays size={32} strokeWidth={1.2} />
          <h2>{reservations.length === 0 ? "No bookings yet" : "Nothing matches"}</h2>
          <p>
            {reservations.length === 0
              ? "When you book a room it will appear here with its full status."
              : "Try another tab or clear the search to see more reservations."}
          </p>
          {reservations.length === 0 ? (
            <Link to="/guest/book" className={styles.bookBtn}>
              <BedDouble size={16} /> Find a room
            </Link>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                setTab("all");
                setSearch("");
              }}
            >
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <ul className={styles.list}>
          {visible.map((reservation, index) => {
            const status = STATUS[reservation.status] ?? { label: titleCase(reservation.status), tone: "muted" };
            const payment = PAYMENT[reservation.paymentStatus] ?? PAYMENT.unpaid;
            const showPayment = !["cancelled", "no_show"].includes(reservation.status);

            return (
              <li
                key={idOf(reservation)}
                className={styles.card}
                data-status={reservation.status}
                style={{ "--delay": `${Math.min(index, 8) * 55}ms` }}
              >
                <div className={styles.media}>
                  <Photo
                    src={mediaUrl(reservation.room?.imageUrl)}
                    alt={`Room ${reservation.room?.roomNumber ?? ""}`}
                  />
                  <span className={styles.mediaShade} aria-hidden="true" />
                  <span className={styles.mediaRoom}>Room {reservation.room?.roomNumber ?? "-"}</span>
                </div>

                <div className={styles.body}>
                  <div className={styles.topRow}>
                    <span className={styles.number}>{reservation.reservationNumber}</span>
                    <div className={styles.pills}>
                      <Pill tone={status.tone}>{status.label}</Pill>
                      {showPayment && <Pill tone={payment.tone} icon={CreditCard}>{payment.label}</Pill>}
                    </div>
                  </div>

                  <h2 className={styles.title}>
                    {reservation.room?.roomType?.name ?? "Suite"}
                    {reservation.room?.roomType?.bedType && (
                      <small> · {titleCase(reservation.room.roomType.bedType)} bed</small>
                    )}
                  </h2>

                  <div className={styles.dates}>
                    <div>
                      <span>Check-in</span>
                      <strong>{formatDate(reservation.checkInDate)}</strong>
                    </div>
                    <span className={styles.datesMid}>
                      <Moon size={12} />
                      {reservation.numberOfNights}
                      <ArrowRight size={14} />
                    </span>
                    <div>
                      <span>Check-out</span>
                      <strong>{formatDate(reservation.checkOutDate)}</strong>
                    </div>
                  </div>

                  <div className={styles.meta}>
                    <span>
                      <Users size={13} /> {reservation.numberOfGuests} guest
                      {reservation.numberOfGuests > 1 ? "s" : ""}
                    </span>
                    <span className={styles.total}>{formatCurrency(reservation.totalAmount)}</span>
                    {reservation.cancellationFee > 0 && (
                      <span className={styles.fee}>
                        Cancellation fee {formatCurrency(reservation.cancellationFee)}
                      </span>
                    )}
                  </div>

                  {renderActions(reservation)}

                  {["pending", "confirmed"].includes(reservation.status) &&
                    ["paid", "partially_paid"].includes(reservation.paymentStatus) && (
                      <p className={styles.hint}>
                        <AlertCircle size={13} /> A payment is recorded on this booking. Please contact
                        the front desk if you need to cancel.
                      </p>
                    )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        size="lg"
        title={detail ? `Reservation ${detail.reservationNumber}` : ""}
        subtitle={detail ? `Room ${detail.room?.roomNumber ?? "-"} · ${detail.room?.roomType?.name ?? ""}` : ""}
        footer={
          detail && (
            <>
              {renderActions(detail, { inModal: true })}
              <Button variant="secondary" onClick={() => setDetail(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {detail && (
          <div className={styles.detail}>
            <div className={styles.detailMedia}>
              <Photo src={mediaUrl(detail.room?.imageUrl)} alt={`Room ${detail.room?.roomNumber ?? ""}`} />
              <span className={styles.mediaShade} aria-hidden="true" />
            </div>

            <div className={styles.detailBody}>
              <div className={styles.pills}>
                <Pill tone={(STATUS[detail.status] ?? STATUS.pending).tone}>
                  {(STATUS[detail.status] ?? { label: titleCase(detail.status) }).label}
                </Pill>
                {!["cancelled", "no_show"].includes(detail.status) && (
                  <Pill tone={(PAYMENT[detail.paymentStatus] ?? PAYMENT.unpaid).tone} icon={CreditCard}>
                    {(PAYMENT[detail.paymentStatus] ?? PAYMENT.unpaid).label}
                  </Pill>
                )}
              </div>

              <Timeline reservation={detail} />

              <dl className={styles.facts}>
                <div>
                  <dt>Check-in</dt>
                  <dd>{formatDate(detail.checkInDate)}</dd>
                </div>
                <div>
                  <dt>Check-out</dt>
                  <dd>{formatDate(detail.checkOutDate)}</dd>
                </div>
                <div>
                  <dt>Nights</dt>
                  <dd>{detail.numberOfNights}</dd>
                </div>
                <div>
                  <dt>Guests</dt>
                  <dd>{detail.numberOfGuests}</dd>
                </div>
                <div>
                  <dt>Rate / night</dt>
                  <dd>{formatCurrency(detail.pricePerNight)}</dd>
                </div>
                <div>
                  <dt>Room total</dt>
                  <dd>{formatCurrency(detail.totalAmount)}</dd>
                </div>
                <div>
                  <dt>Floor</dt>
                  <dd>{detail.room?.floor ?? "-"}</dd>
                </div>
                <div>
                  <dt>Booked on</dt>
                  <dd>{formatDate(detail.createdAt)}</dd>
                </div>
              </dl>

              {detail.cancellationFee > 0 && (
                <p className={styles.hint}>
                  <AlertCircle size={13} /> A cancellation fee of {formatCurrency(detail.cancellationFee)} was
                  added to your invoice.
                </p>
              )}

              {detail.specialRequests && (
                <blockquote className={styles.quote}>
                  <span>Your request</span>
                  {detail.specialRequests}
                </blockquote>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={closeCancel}
        size="md"
        title="Cancel reservation"
        subtitle={cancelTarget ? `${cancelTarget.reservationNumber} · Room ${cancelTarget.room?.roomNumber ?? "-"}` : ""}
        closeOnOverlay={!cancelling}
        footer={
          <>
            <Button variant="secondary" onClick={closeCancel} disabled={cancelling}>
              Keep my booking
            </Button>
            <Button
              variant="danger"
              loading={cancelling}
              disabled={terms.loading || Boolean(terms.error) || (cancellation && !cancellation.canCancelOnline)}
              onClick={confirmCancel}
            >
              Yes, cancel it
            </Button>
          </>
        }
      >
        {terms.loading && (
          <div className={styles.termsLoading}>
            <span className={styles.spinner} aria-hidden="true" />
            Checking cancellation terms…
          </div>
        )}

        {!terms.loading && terms.error && (
          <p className={styles.termsBad} role="alert">
            <AlertTriangle size={16} /> {terms.error}
          </p>
        )}

        {!terms.loading && cancellation && (
          <div className={styles.terms}>
            {!cancellation.canCancelOnline ? (
              <p className={styles.termsBad} role="alert">
                <AlertTriangle size={16} />
                Free cancellation ended {cancellation.freeCancellationHours} hours before check-in, so
                this booking can no longer be cancelled online. Please contact the front desk.
              </p>
            ) : cancellation.cancellationFee > 0 ? (
              <p className={styles.termsWarn}>
                <AlertTriangle size={16} />
                This is a late cancellation. A fee of{" "}
                <strong>{formatCurrency(cancellation.cancellationFee, cancellation.currency)}</strong> (
                {cancellation.cancellationFeePercentage}% of your room total) will be added to your invoice.
              </p>
            ) : (
              <p className={styles.termsGood}>
                <CheckCircle2 size={16} />
                Good news, this cancellation is free of charge.
              </p>
            )}

            <dl className={styles.termsGrid}>
              <div>
                <dt>Room total</dt>
                <dd>{formatCurrency(terms.data.totalAmount, cancellation.currency)}</dd>
              </div>
              <div>
                <dt>Time until check-in</dt>
                <dd>
                  <Clock3 size={13} />
                  {cancellation.hoursBeforeCheckIn > 0
                    ? `${Math.floor(cancellation.hoursBeforeCheckIn)} hours`
                    : "Already started"}
                </dd>
              </div>
              <div>
                <dt>Free until</dt>
                <dd>{cancellation.freeCancellationHours}h before arrival</dd>
              </div>
              <div>
                <dt>Fee</dt>
                <dd>{formatCurrency(cancellation.cancellationFee, cancellation.currency)}</dd>
              </div>
            </dl>

            <p className={styles.termsNote}>
              <KeyRound size={13} /> Cancelling releases the room immediately. This cannot be undone.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}