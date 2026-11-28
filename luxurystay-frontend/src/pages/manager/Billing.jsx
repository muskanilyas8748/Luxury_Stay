import { useState } from "react";
import { Eye, Info } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { INVOICE_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, invoicesApi, paymentsApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { filterOptions, formatDate, money, statusTone, titleCase, useListQuery } from "./managerHelpers";
import { Badge, Chips, DataTable, DetailList, IconButton, Page, PageHeader, Panel, Person, SearchBox, SelectBox, Spinner, Toolbar } from "./managerUi";
import styles from "./Billing.module.css";

const LIMIT = 10;
const TABS = [
  { value: "invoices", label: "Invoices" },
  { value: "payments", label: "Payments" },
];
const INVOICE_STATUS_OPTIONS = filterOptions("All", INVOICE_STATUSES);
const PAYMENT_STATUS_OPTIONS = filterOptions("All", PAYMENT_STATUSES);
const METHOD_OPTIONS = filterOptions("All methods", PAYMENT_METHODS);

function InvoiceModal({ id, onClose }) {
  const { data, loading, error } = useFetch(() => invoicesApi.get(id), [id]);
  const invoice = data?.invoice;

  return (
    <Modal open size="lg" title={invoice?.invoiceNumber ?? "Invoice"} subtitle="Invoice details" onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
      {loading ? (
        <p className={styles.muted}>
          <Spinner /> Loading…
        </p>
      ) : error ? (
        <p className={styles.muted}>{error}</p>
      ) : (
        <>
          <DetailList
            rows={[
              ["Status", <Badge key="s" tone={statusTone(invoice.status)}>{titleCase(invoice.status)}</Badge>],
              ["Guest", invoice.guest?.name],
              ["Reservation", invoice.reservation?.reservationNumber],
              ["Stay", invoice.reservation ? `${formatDate(invoice.reservation.checkInDate)} → ${formatDate(invoice.reservation.checkOutDate)}` : "–"],
              ["Issued", formatDate(invoice.issueDate)],
              ["Due", formatDate(invoice.dueDate)],
              ["Notes", invoice.notes],
            ]}
          />

          {invoice.lineItems?.length > 0 && (
            <div className={styles.lines}>
              <h3>Line items</h3>
              <ul>
                {invoice.lineItems.map((item, index) => (
                  <li key={item._id ?? index}>
                    <span>
                      {item.description}
                      <small>
                        {item.quantity} × {money(item.unitPrice)}
                      </small>
                    </span>
                    <strong>{money(item.amount)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className={styles.totals}>
            <div>
              <dt>Room charges</dt>
              <dd>{money(invoice.roomCharges)}</dd>
            </div>
            <div>
              <dt>Service charges</dt>
              <dd>{money(invoice.serviceCharges)}</dd>
            </div>
            {invoice.cancellationFee > 0 && (
              <div>
                <dt>Cancellation fee</dt>
                <dd>{money(invoice.cancellationFee)}</dd>
              </div>
            )}
            <div>
              <dt>Tax</dt>
              <dd>{money(invoice.tax)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>− {money(invoice.discount)}</dd>
            </div>
            <div data-strong="true">
              <dt>Total</dt>
              <dd>{money(invoice.totalAmount)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{money(invoice.paidAmount)}</dd>
            </div>
            <div data-strong="true" data-due={invoice.dueAmount > 0}>
              <dt>Balance due</dt>
              <dd>{money(invoice.dueAmount)}</dd>
            </div>
          </dl>
        </>
      )}
    </Modal>
  );
}

export default function Billing() {
  const query = useListQuery({ tab: "invoices", invoiceStatus: "all", paymentStatus: "all", method: "all" });
  const { tab, invoiceStatus, paymentStatus, method } = query.filters;
  const isInvoices = tab === "invoices";

  const { data, loading, error, refetch } = useFetch(
    () =>
      isInvoices
        ? invoicesApi.list({ page: query.page, limit: LIMIT, status: invoiceStatus, search: query.debouncedSearch })
        : paymentsApi.list({ page: query.page, limit: LIMIT, status: paymentStatus, paymentMethod: method, search: query.debouncedSearch }),
    [tab, query.page, invoiceStatus, paymentStatus, method, query.debouncedSearch]
  );
  const [invoiceId, setInvoiceId] = useState(null);
  const [payment, setPayment] = useState(null);

  const invoiceColumns = [
    { key: "no", label: "Invoice", render: (i) => <strong>{i.invoiceNumber}</strong> },
    { key: "guest", label: "Guest", render: (i) => <Person name={i.guest?.name ?? "Guest"} sub={i.reservation?.reservationNumber} /> },
    { key: "issued", label: "Issued", render: (i) => formatDate(i.issueDate) },
    { key: "total", label: "Total", render: (i) => <strong>{money(i.totalAmount)}</strong> },
    { key: "paid", label: "Paid", render: (i) => money(i.paidAmount) },
    { key: "due", label: "Balance", render: (i) => (i.dueAmount > 0 ? <span className={styles.due}>{money(i.dueAmount)}</span> : money(0)) },
    { key: "status", label: "Status", render: (i) => <Badge tone={statusTone(i.status)}>{titleCase(i.status)}</Badge> },
  ];

  const paymentColumns = [
    { key: "no", label: "Payment", render: (p) => <strong>{p.paymentNumber}</strong> },
    { key: "guest", label: "Guest", render: (p) => <Person name={p.guest?.name ?? "Guest"} sub={p.invoice?.invoiceNumber} /> },
    { key: "date", label: "Date", render: (p) => formatDate(p.paymentDate, true) },
    { key: "method", label: "Method", render: (p) => titleCase(p.paymentMethod) },
    { key: "amount", label: "Amount", render: (p) => <strong>{money(p.amount)}</strong> },
    { key: "status", label: "Status", render: (p) => <Badge tone={statusTone(p.status)}>{titleCase(p.status)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Finance"
        title="Billing"
        accent="overview"
        subtitle="Review invoices and the payments received against them. Payments are recorded by the reception desk."
      />

      <p className={styles.notice}>
        <Info size={16} />
        <span>Managers can view billing records. Creating invoices, taking payments and refunds are done by reception or the administrator.</span>
      </p>

      <Panel flush>
        <Toolbar>
          <Chips label="Billing" options={TABS} value={tab} onChange={query.setFilter("tab")} />
          <SearchBox value={query.search} onChange={query.setSearch} placeholder={isInvoices ? "Search invoice number" : "Search payment number"} />
          {!isInvoices && <SelectBox label="Method" value={method} onChange={query.setFilter("method")} options={METHOD_OPTIONS} />}
          {isInvoices ? (
            <Chips label="Invoice status" options={INVOICE_STATUS_OPTIONS} value={invoiceStatus} onChange={query.setFilter("invoiceStatus")} />
          ) : (
            <Chips label="Payment status" options={PAYMENT_STATUS_OPTIONS} value={paymentStatus} onChange={query.setFilter("paymentStatus")} />
          )}
        </Toolbar>

        <DataTable
          key={tab}
          columns={isInvoices ? invoiceColumns : paymentColumns}
          rows={(isInvoices ? data?.invoices : data?.payments) ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(isInvoices ? data?.invoices : data?.payments)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={isInvoices ? (data?.totalInvoices ?? 0) : (data?.totalPayments ?? 0)}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle={isInvoices ? "No invoices found" : "No payments found"}
          emptyText="Try another status or search."
          actions={(row) =>
            isInvoices ? (
              <IconButton icon={Eye} label="View invoice" onClick={() => setInvoiceId(row._id)} />
            ) : (
              <IconButton icon={Eye} label="View payment" onClick={() => setPayment(row)} />
            )
          }
        />
      </Panel>

      {invoiceId && <InvoiceModal id={invoiceId} onClose={() => setInvoiceId(null)} />}

      {payment && (
        <Modal open size="md" title={payment.paymentNumber} subtitle="Payment details" onClose={() => setPayment(null)} footer={<Button onClick={() => setPayment(null)}>Close</Button>}>
          <DetailList
            rows={[
              ["Status", <Badge key="s" tone={statusTone(payment.status)}>{titleCase(payment.status)}</Badge>],
              ["Amount", money(payment.amount)],
              ["Method", titleCase(payment.paymentMethod)],
              ["Transaction ID", payment.transactionId],
              ["Guest", payment.guest?.name],
              ["Invoice", payment.invoice?.invoiceNumber],
              ["Reservation", payment.reservation?.reservationNumber],
              ["Paid on", formatDate(payment.paymentDate, true)],
              ["Received by", payment.receivedBy?.name],
              ["Notes", payment.notes],
            ]}
          />
        </Modal>
      )}
    </Page>
  );
}
