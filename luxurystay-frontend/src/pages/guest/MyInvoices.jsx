import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  Mail,
  Printer,
  Receipt,
  RefreshCw,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { emailMyInvoice, getInvoiceHtml, getMyInvoices } from "../../api/guestApi";
import { formatCurrency, formatDate } from "../../utils/formatters";

import Modal from "../../components/common/Modal/Modal";
import Button from "../../components/common/Button/Button";

import styles from "./MyInvoices.module.css";

const idOf = (row) => row?._id ?? row?.id ?? "";

const STATUS = {
  unpaid: { label: "Unpaid", tone: "warn" },
  partially_paid: { label: "Partially paid", tone: "info" },
  paid: { label: "Paid", tone: "good" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

const TABS = [
  { key: "all", label: "All", match: () => true },
  { key: "unpaid", label: "Unpaid", match: (i) => i.status === "unpaid" },
  { key: "partially_paid", label: "Part paid", match: (i) => i.status === "partially_paid" },
  { key: "paid", label: "Paid", match: (i) => i.status === "paid" },
];

const num = (value) => Number(value) || 0;

const isOverdue = (invoice) =>
  invoice.dueDate &&
  num(invoice.dueAmount) > 0 &&
  new Date(invoice.dueDate).getTime() < Date.now();

const reservationOf = (invoice) =>
  invoice.reservation && typeof invoice.reservation === "object" ? invoice.reservation : null;

const breakdownOf = (invoice) => {
  const rows = [{ label: "Room charges", value: num(invoice.roomCharges) }];

  if (num(invoice.serviceCharges) > 0)
    rows.push({ label: "Service charges", value: num(invoice.serviceCharges) });
  if (num(invoice.cancellationFee) > 0)
    rows.push({ label: "Cancellation fee", value: num(invoice.cancellationFee) });
  if (num(invoice.tax) > 0) rows.push({ label: "Taxes", value: num(invoice.tax) });
  if (num(invoice.discount) > 0)
    rows.push({ label: "Discount", value: -num(invoice.discount), good: true });

  return rows;
};

export default function MyInvoices() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const reservationFilter = params.get("reservation") || "";

  const { data, loading, error, refetch } = useFetch(getMyInvoices, []);

  const [tab, setTab] = useState("all");
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState({ id: "", action: "" });

  const invoices = useMemo(() => data?.invoices ?? [], [data]);

  const scoped = useMemo(
    () =>
      reservationFilter
        ? invoices.filter(
            (item) =>
              idOf(reservationOf(item)) === reservationFilter ||
              item.reservation === reservationFilter
          )
        : invoices,
    [invoices, reservationFilter]
  );

  const totals = useMemo(
    () => ({
      billed: scoped.reduce((sum, item) => sum + num(item.totalAmount), 0),
      paid: scoped.reduce((sum, item) => sum + num(item.paidAmount), 0),
      due: scoped.reduce((sum, item) => sum + num(item.dueAmount), 0),
    }),
    [scoped]
  );

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((item) => [item.key, scoped.filter(item.match).length])),
    [scoped]
  );

  const visible = useMemo(() => {
    const active = TABS.find((item) => item.key === tab) ?? TABS[0];
    return scoped
      .filter(active.match)
      .sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate));
  }, [scoped, tab]);

  const openInvoice = async (invoice, autoPrint) => {
    const action = autoPrint ? "print" : "view";
    if (busy.id) return;

    const win = window.open("", "_blank");
    if (!win) {
      toast.error("Please allow pop-ups for this site to open your invoice.");
      return;
    }
    win.document.write(
      '<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0f0b10;color:#bea595;font-family:sans-serif;letter-spacing:.2em;font-size:12px;text-transform:uppercase">Preparing your invoice…</body>'
    );

    setBusy({ id: idOf(invoice), action });

    try {
      const html = await getInvoiceHtml(idOf(invoice), { autoPrint });
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      win.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    } catch (err) {
      win.close();
      toast.error(getErrorMessage(err));
    } finally {
      setBusy({ id: "", action: "" });
    }
  };

  const sendEmail = async (invoice) => {
    if (busy.id) return;
    setBusy({ id: idOf(invoice), action: "email" });

    try {
      const response = await emailMyInvoice(idOf(invoice));
      toast.success(response.message || `Invoice emailed to ${user?.email}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy({ id: "", action: "" });
    }
  };

  const clearReservationFilter = () => {
    const next = new URLSearchParams(params);
    next.delete("reservation");
    setParams(next, { replace: true });
  };

  const renderActions = (invoice) => {
    const id = idOf(invoice);
    const working = (action) => busy.id === id && busy.action === action;

    return (
      <div className={styles.actions}>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Eye size={14} />}
          loading={working("view")}
          disabled={Boolean(busy.id) && !working("view")}
          onClick={() => openInvoice(invoice, false)}
        >
          View
        </Button>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Printer size={14} />}
          loading={working("print")}
          disabled={Boolean(busy.id) && !working("print")}
          onClick={() => openInvoice(invoice, true)}
        >
          Print / PDF
        </Button>
        <Button
          size="sm"
          leftIcon={<Mail size={14} />}
          loading={working("email")}
          disabled={Boolean(busy.id) && !working("email")}
          onClick={() => sendEmail(invoice)}
          title={`Send to ${user?.email ?? "your email"}`}
        >
          Email me
        </Button>
      </div>
    );
  };

  if (loading && !data) {
    return (
      <div className={styles.page} aria-busy="true" aria-label="Loading your invoices">
        <div className={`${styles.skel} ${styles.skelHead}`} />
        <div className={styles.skelRow}>
          {[0, 1, 2].map((n) => (
            <div key={n} className={`${styles.skel} ${styles.skelStat}`} />
          ))}
        </div>
        {[0, 1].map((n) => (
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
          <h2>We could not load your invoices</h2>
          <p>{error}</p>
          <Button leftIcon={<RefreshCw size={15} />} onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const detailReservation = detail ? reservationOf(detail) : null;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.headGlow} aria-hidden="true" />
        <span className={styles.headGrid} aria-hidden="true" />
        <span className={styles.headDust} aria-hidden="true" />
        <span className={styles.headRailTop} aria-hidden="true" />
        <span className={styles.headRailBottom} aria-hidden="true" />
        <span className={styles.headCornerTL} aria-hidden="true" />
        <span className={styles.headCornerBR} aria-hidden="true" />
        <span className={styles.headBadge} aria-hidden="true">
          <FileText size={22} strokeWidth={1.5} />
        </span>

        <div className={styles.headText}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowMark} aria-hidden="true" />
            <Sparkles size={13} /> Billing
          </p>
          <h1>
            My <em>Invoices</em>
          </h1>
          <p className={styles.sub}>
            View, print or email a statement for any of your stays. Cancelled invoices are not shown.
          </p>
        </div>
      </header>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statIcon}>
            <Receipt size={18} strokeWidth={1.5} />
          </span>
          <span>Total billed</span>
          <strong>{formatCurrency(totals.billed)}</strong>
        </div>
        <div className={styles.stat}>
          <span className={styles.statIcon}>
            <CheckCircle2 size={18} strokeWidth={1.5} />
          </span>
          <span>Paid so far</span>
          <strong>{formatCurrency(totals.paid)}</strong>
        </div>
        <div className={`${styles.stat} ${totals.due > 0 ? styles.statDue : ""}`}>
          <span className={styles.statIcon}>
            <Wallet size={18} strokeWidth={1.5} />
          </span>
          <span>Balance due</span>
          <strong>{totals.due > 0 ? formatCurrency(totals.due) : "Settled"}</strong>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Filter invoices">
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

        {reservationFilter && (
          <button type="button" className={styles.filterChip} onClick={clearReservationFilter}>
            Showing one reservation <X size={13} />
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className={styles.empty}>
          <FileText size={32} strokeWidth={1.2} />
          <h2>{invoices.length === 0 ? "No invoices yet" : "Nothing in this view"}</h2>
          <p>
            {invoices.length === 0
              ? "An invoice is created for each booking. Once you reserve a room it will show up here."
              : "Try a different tab to see your other invoices."}
          </p>
          {invoices.length === 0 ? (
            <Link to="/guest/book" className={styles.goldLink}>
              Book a room
            </Link>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                setTab("all");
                if (reservationFilter) clearReservationFilter();
              }}
            >
              Show all invoices
            </Button>
          )}
        </div>
      ) : (
        <ul className={styles.list}>
          {visible.map((invoice, index) => {
            const status = STATUS[invoice.status] ?? { label: invoice.status, tone: "muted" };
            const reservation = reservationOf(invoice);
            const total = num(invoice.totalAmount);
            const percent =
              total > 0 ? Math.min(100, Math.round((num(invoice.paidAmount) / total) * 100)) : 100;
            const overdue = isOverdue(invoice);

            return (
              <li
                key={idOf(invoice)}
                className={styles.card}
                style={{ "--delay": `${Math.min(index, 8) * 55}ms` }}
              >
                <div className={styles.cardMain}>
                  <div className={styles.cardTop}>
                    <div>
                      <span className={styles.number}>{invoice.invoiceNumber}</span>
                      <h2>
                        {reservation?.room?.roomNumber
                          ? `Room ${reservation.room.roomNumber}`
                          : "Hotel invoice"}
                        {reservation?.reservationNumber && (
                          <small> · {reservation.reservationNumber}</small>
                        )}
                      </h2>
                    </div>
                    <div className={styles.pills}>
                      {overdue && (
                        <span className={`${styles.pill} ${styles.pill_bad}`}>Overdue</span>
                      )}
                      <span className={`${styles.pill} ${styles[`pill_${status.tone}`]}`}>
                        {status.label}
                      </span>
                    </div>
                  </div>

                  <div className={styles.dates}>
                    <span>
                      <CalendarDays size={13} /> Issued {formatDate(invoice.issueDate)}
                    </span>
                    {invoice.dueDate && <span>Due {formatDate(invoice.dueDate)}</span>}
                    {reservation?.checkInDate && (
                      <span>
                        Stay {formatDate(reservation.checkInDate)} →{" "}
                        {formatDate(reservation.checkOutDate)}
                      </span>
                    )}
                  </div>

                  <div className={styles.progress} aria-label={`${percent}% paid`}>
                    <span style={{ width: `${percent}%` }} />
                  </div>

                  {renderActions(invoice)}
                </div>

                <div className={styles.amounts}>
                  <div>
                    <span>Total</span>
                    <strong>{formatCurrency(invoice.totalAmount)}</strong>
                  </div>
                  <div>
                    <span>Paid</span>
                    <strong>{formatCurrency(invoice.paidAmount)}</strong>
                  </div>
                  <div className={num(invoice.dueAmount) > 0 ? styles.amountDue : ""}>
                    <span>Balance</span>
                    <strong>{formatCurrency(invoice.dueAmount)}</strong>
                  </div>
                  <button
                    type="button"
                    className={styles.detailBtn}
                    onClick={() => setDetail(invoice)}
                  >
                    Full breakdown
                  </button>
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
        title={detail ? `Invoice ${detail.invoiceNumber}` : ""}
        subtitle={detail ? `Issued ${formatDate(detail.issueDate)}` : ""}
        footer={
          detail && (
            <>
              {renderActions(detail)}
              <Button variant="secondary" onClick={() => setDetail(null)}>
                Close
              </Button>
            </>
          )
        }
      >
        {detail && (
          <div className={styles.statement}>
            {detailReservation && (
              <dl className={styles.stay}>
                <div>
                  <dt>Reservation</dt>
                  <dd>{detailReservation.reservationNumber}</dd>
                </div>
                <div>
                  <dt>Room</dt>
                  <dd>{detailReservation.room?.roomNumber ?? "-"}</dd>
                </div>
                <div>
                  <dt>Stay</dt>
                  <dd>
                    {formatDate(detailReservation.checkInDate)} →{" "}
                    {formatDate(detailReservation.checkOutDate)}
                  </dd>
                </div>
                <div>
                  <dt>Nights × rate</dt>
                  <dd>
                    {detailReservation.numberOfNights} ×{" "}
                    {formatCurrency(detailReservation.pricePerNight)}
                  </dd>
                </div>
              </dl>
            )}

            {Array.isArray(detail.lineItems) && detail.lineItems.length > 0 && (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Charge</th>
                      <th>Qty</th>
                      <th>Unit</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.lineItems.map((line, index) => (
                      <tr key={idOf(line) || index}>
                        <td>
                          {line.description}
                          {line.addedAt && <small>{formatDate(line.addedAt)}</small>}
                        </td>
                        <td>{line.quantity}</td>
                        <td>{formatCurrency(line.unitPrice)}</td>
                        <td>{formatCurrency(line.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className={styles.sum}>
              {breakdownOf(detail).map((row) => (
                <div key={row.label} className={row.good ? styles.sumGood : ""}>
                  <span>{row.label}</span>
                  <span>
                    {row.value < 0 ? "−" : ""}
                    {formatCurrency(Math.abs(row.value))}
                  </span>
                </div>
              ))}
              <div className={styles.sumTotal}>
                <span>Total</span>
                <strong>{formatCurrency(detail.totalAmount)}</strong>
              </div>
              <div>
                <span>Paid</span>
                <span>{formatCurrency(detail.paidAmount)}</span>
              </div>
              <div className={styles.sumDue}>
                <span>
                  <Banknote size={14} /> Balance due
                </span>
                <strong>{formatCurrency(detail.dueAmount)}</strong>
              </div>
            </div>

            {detail.notes && <p className={styles.notes}>{detail.notes}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}