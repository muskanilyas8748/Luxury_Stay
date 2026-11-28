import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, Ban, Check, CreditCard, Eye, FilePlus2, Mail, Plus, Printer, Receipt, RefreshCw, Trash2, Undo2, Wallet } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { useAuth } from "../../hooks/useAuth";
import {
  Badge, Btn, Chips, Confirm, EmptyState, ErrorState, Facts, Field, FormGrid, Input, Modal, Notice, Page, PageHeader, Pager, Person,
  SearchBox, Select, Skeleton, StatCard, Tabs, Textarea,
} from "./DeskKit";
import {
  PAYMENT_METHODS, addDays, can, compact, deskApi, guestName, idOf, invoiceMap, matches, money, norm, printServerInvoice,
  refNumber, roomLabel, showDay, showMoment, statusLabel, titleCase, todayYmd, toneOf, ymd,
} from "./receptionUtils";
import styles from "./Billing.module.css";

const PAGE_SIZE = 10;

const loadData = async () => {
  const [invoices, payments, reservations] = await Promise.allSettled([deskApi.invoices(), deskApi.payments(), deskApi.reservations()]);
  if (invoices.status === "rejected") throw invoices.reason;
  const ok = (r) => (r.status === "fulfilled" ? r.value : []);
  return { invoices: invoices.value, payments: ok(payments), reservations: ok(reservations) };
};

const INVOICE_FILTERS = [
  { value: "all", label: "All" },
  { value: "unpaid", label: "Unpaid" },
  { value: "partially_paid", label: "Part paid" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];
const PAYMENT_FILTERS = [
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

export default function Billing() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const canCancelInvoice = can(user, "invoices.edit");
  const canRefund = can(user, "payments.refund");
  const { data, loading, error, refetch } = useFetch(loadData, []);

  const [tab, setTab] = useState("invoices");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [viewing, setViewing] = useState(null);
  const [paying, setPaying] = useState(null);
  const [charging, setCharging] = useState(null);
  const [billing, setBilling] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [refunding, setRefunding] = useState(null);
  const [working, setWorking] = useState(false);

  const invoices = useMemo(() => data?.invoices ?? [], [data]);
  const payments = useMemo(() => data?.payments ?? [], [data]);
  const reservations = useMemo(() => data?.reservations ?? [], [data]);

  const toBill = useMemo(() => {
    const billed = invoiceMap(invoices);
    return reservations
      .filter((r) => ["confirmed", "checked_in", "checked_out"].includes(norm(r.status)) && !billed.has(idOf(r)))
      .filter((r) => matches(query, r.reservationNumber, r.guest?.name, r.room?.roomNumber))
      .sort((a, b) => ymd(b.checkInDate).localeCompare(ymd(a.checkInDate)));
  }, [reservations, invoices, query]);

  const live = invoices.filter((i) => i.status !== "cancelled");
  const outstanding = live.reduce((sum, i) => sum + (Number(i.dueAmount) || 0), 0);
  const day = todayYmd();
  const collectedToday = payments
    .filter((p) => norm(p.status) === "completed" && new Date(p.paymentDate).toLocaleDateString("en-CA") === day)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const invoiceRows = invoices.filter(
    (i) => (filter === "all" || norm(i.status) === filter) && matches(query, i.invoiceNumber, i.guest?.name, i.reservation?.reservationNumber)
  );
  const paymentRows = payments.filter(
    (p) => (filter === "all" || norm(p.status) === filter) && matches(query, p.paymentNumber, p.guest?.name, p.invoice?.invoiceNumber, p.reservation?.reservationNumber, p.paymentMethod)
  );

  const list = tab === "invoices" ? invoiceRows : tab === "payments" ? paymentRows : toBill;
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const switchTab = (value) => { setTab(value); setFilter("all"); setPage(1); };

  const afterChange = async () => {
    setPaying(null); setCharging(null); setBilling(null);
    await refetch();
  };

  const runAction = async (action, fallback, close) => {
    setWorking(true);
    try {
      const result = await action();
      toast.success(result?.message || fallback);
      close(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  const print = async (invoice) => {
    try { await printServerInvoice(idOf(invoice)); } catch (err) { toast.error(getErrorMessage(err)); }
  };

  if (error && !data) {
    return (
      <Page>
        <PageHeader eyebrow="Front desk" title="Billing" />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  const tabs = [
    { value: "invoices", label: "Invoices", count: invoices.length },
    { value: "tobill", label: "To invoice", count: toBill.length },
    { value: "payments", label: "Payments", count: payments.length },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Billing &"
        accent="payments"
        subtitle="Generate bills, add charges, collect payments and print or email invoices."
        actions={<Btn variant="ghost" icon={RefreshCw} onClick={() => refetch()} loading={loading && Boolean(data)}>Refresh</Btn>}
      />

      <div className={styles.stats}>
        <StatCard index={0} icon={Wallet} label="Outstanding" value={money(outstanding)} tone={outstanding ? "bad" : "ok"} hint={`${live.filter((i) => i.dueAmount > 0).length} invoice(s) unpaid`} />
        <StatCard index={1} icon={CreditCard} label="Collected today" value={money(collectedToday)} tone="ok" hint="Completed payments" />
        <StatCard index={2} icon={Receipt} label="Invoices" value={live.length} tone="gold" hint={`${live.filter((i) => i.status === "paid").length} fully paid`} />
        <StatCard index={3} icon={FilePlus2} label="Waiting for a bill" value={toBill.length} tone={toBill.length ? "warn" : "ok"} hint="Reservations without an invoice" />
      </div>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <Tabs tabs={tabs} value={tab} onChange={switchTab} />
          <SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Guest, invoice, payment or reservation number" />
        </div>
        {tab !== "tobill" && (
          <Chips options={tab === "invoices" ? INVOICE_FILTERS : PAYMENT_FILTERS} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} label="Status" />
        )}

        {loading && !data ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={tab === "payments" ? CreditCard : Receipt}
            title={tab === "tobill" ? "Everything is invoiced" : tab === "payments" ? "No payments found" : "No invoices found"}
            text={query || filter !== "all" ? "Nothing matches your filters." : tab === "tobill" ? "Confirmed and in-house reservations without a bill appear here." : "Records will appear here as you bill guests."}
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              {tab === "invoices" && (
                <table className={styles.table}>
                  <thead><tr><th>Invoice</th><th>Guest</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {rows.map((i) => {
                      const cancelled = i.status === "cancelled";
                      return (
                        <tr key={idOf(i)}>
                          <td data-label="Invoice"><strong className={styles.ref}>{i.invoiceNumber}</strong><small>{i.reservation?.reservationNumber} · {showDay(i.issueDate)}</small></td>
                          <td data-label="Guest"><Person name={i.guest?.name ?? "Guest"} sub={i.guest?.phone} /></td>
                          <td data-label="Total"><strong>{money(i.totalAmount)}</strong></td>
                          <td data-label="Paid">{money(i.paidAmount)}</td>
                          <td data-label="Balance"><span data-due={i.dueAmount > 0 && !cancelled ? "true" : undefined}>{cancelled ? "–" : money(i.dueAmount)}</span></td>
                          <td data-label="Status"><Badge tone={toneOf(i.status)}>{statusLabel(i.status)}</Badge></td>
                          <td>
                            <div className={styles.actions}>
                              <button type="button" title="View" aria-label="View invoice" onClick={() => setViewing(i)}><Eye size={16} /></button>
                              {!cancelled && i.dueAmount > 0 && <button type="button" data-tone="ok" title="Record payment" aria-label="Record payment" onClick={() => setPaying(i)}><Wallet size={16} /></button>}
                              {!cancelled && <button type="button" title="Print" aria-label="Print invoice" onClick={() => print(i)}><Printer size={16} /></button>}
                              {canCancelInvoice && !cancelled && <button type="button" data-tone="bad" title="Cancel invoice" aria-label="Cancel invoice" onClick={() => setCancelling(i)}><Ban size={16} /></button>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {tab === "tobill" && (
                <table className={styles.table}>
                  <thead><tr><th>Reservation</th><th>Guest</th><th>Room</th><th>Stay</th><th>Room total</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={idOf(r)}>
                        <td data-label="Reservation"><strong className={styles.ref}>{refNumber(r)}</strong></td>
                        <td data-label="Guest"><Person name={guestName(r)} sub={r.guest?.phone} /></td>
                        <td data-label="Room">{roomLabel(r)}</td>
                        <td data-label="Stay"><strong>{showDay(r.checkInDate)}</strong><small>to {showDay(r.checkOutDate)}</small></td>
                        <td data-label="Room total"><strong>{money(r.totalAmount)}</strong></td>
                        <td data-label="Status"><Badge tone={toneOf(r.status)}>{statusLabel(r.status)}</Badge></td>
                        <td><div className={styles.actions}><Btn size="sm" icon={FilePlus2} onClick={() => setBilling(r)}>Generate bill</Btn></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === "payments" && (
                <table className={styles.table}>
                  <thead><tr><th>Payment</th><th>Guest</th><th>Invoice</th><th>Method</th><th>Amount</th><th>Received</th><th>Status</th>{canRefund && <th aria-label="Actions" />}</tr></thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr key={idOf(p)}>
                        <td data-label="Payment"><strong className={styles.ref}>{p.paymentNumber}</strong>{p.transactionId && <small>Ref {p.transactionId}</small>}</td>
                        <td data-label="Guest"><Person name={p.guest?.name ?? "Guest"} sub={p.guest?.phone} /></td>
                        <td data-label="Invoice">{p.invoice?.invoiceNumber ?? "–"}</td>
                        <td data-label="Method">{titleCase(p.paymentMethod)}</td>
                        <td data-label="Amount"><strong>{money(p.amount)}</strong></td>
                        <td data-label="Received">{showMoment(p.paymentDate)}<small>{p.receivedBy?.name}</small></td>
                        <td data-label="Status"><Badge tone={toneOf(p.status)}>{statusLabel(p.status)}</Badge></td>
                        {canRefund && (
                          <td>
                            <div className={styles.actions}>
                              {norm(p.status) === "completed" && <button type="button" data-tone="bad" title="Refund payment" aria-label="Refund payment" onClick={() => setRefunding(p)}><Undo2 size={16} /></button>}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <Pager page={current} pages={pages} total={list.length} onPage={setPage} noun={tab === "payments" ? "payments" : tab === "tobill" ? "reservations" : "invoices"} />
          </>
        )}
      </section>

      {viewing && (
        <InvoiceModal
          invoice={viewing}
          onClose={() => setViewing(null)}
          onPay={() => { setPaying(viewing); setViewing(null); }}
          onCharge={() => { setCharging(viewing); setViewing(null); }}
          onChanged={refetch}
          onPrint={() => print(viewing)}
        />
      )}
      {paying && <PayModal invoice={paying} onClose={() => setPaying(null)} onDone={afterChange} />}
      {charging && <ChargeModal invoice={charging} onClose={() => setCharging(null)} onDone={afterChange} />}
      {billing && <BillModal reservation={billing} onClose={() => setBilling(null)} onDone={afterChange} />}

      <Confirm
        open={Boolean(cancelling)}
        title={`Cancel ${cancelling?.invoiceNumber ?? "invoice"}?`}
        text="The invoice is voided. An invoice that already has completed payments cannot be cancelled until those payments are refunded."
        confirmLabel="Cancel invoice"
        busy={working}
        onConfirm={() => runAction(() => deskApi.cancelInvoice(idOf(cancelling)), "Invoice cancelled.", setCancelling)}
        onCancel={() => setCancelling(null)}
      />
      <Confirm
        open={Boolean(refunding)}
        title={`Refund ${refunding?.paymentNumber ?? "payment"}?`}
        text={refunding ? `${money(refunding.amount)} will be marked as refunded and taken off the invoice's paid amount.` : ""}
        confirmLabel="Refund payment"
        busy={working}
        onConfirm={() => runAction(() => deskApi.refundPayment(idOf(refunding)), "Payment refunded.", setRefunding)}
        onCancel={() => setRefunding(null)}
      />
    </Page>
  );
}

function InvoiceModal({ invoice, onClose, onPay, onCharge, onChanged, onPrint }) {
  const paymentsOf = useFetch(() => deskApi.payments({ invoice: idOf(invoice) }), [idOf(invoice)]);
  const [current, setCurrent] = useState(invoice);
  const [busy, setBusy] = useState("");
  const [emailing, setEmailing] = useState(false);
  const [to, setTo] = useState(invoice.guest?.email ?? "");

  const cancelled = current.status === "cancelled";
  const lines = current.lineItems ?? [];

  const sync = async () => {
    setBusy("sync");
    try {
      const result = await deskApi.syncServices(idOf(current));
      toast.success(result?.message || "Invoice updated.");
      if (result?.invoice) setCurrent((c) => ({ ...c, ...result.invoice, guest: c.guest, reservation: c.reservation }));
      await onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const email = async () => {
    setBusy("mail");
    try {
      const result = await deskApi.emailInvoice(idOf(current), to.trim() || undefined);
      toast.success(result?.message || "Invoice emailed.");
      setEmailing(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={current.invoiceNumber}
      subtitle={`${current.guest?.name ?? "Guest"} · ${current.reservation?.reservationNumber ?? ""} · issued ${showDay(current.issueDate)}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="ghost" icon={Printer} onClick={onPrint} disabled={cancelled}>Print</Btn>
          <Btn variant="ghost" icon={Mail} onClick={() => setEmailing((v) => !v)} disabled={cancelled}>Email</Btn>
          <Btn variant="soft" icon={Plus} onClick={onCharge} disabled={cancelled}>Add charge</Btn>
          <Btn icon={Wallet} onClick={onPay} disabled={cancelled || !(current.dueAmount > 0)}>Record payment</Btn>
        </>
      }
    >
      <div className={styles.badgeRow}><Badge tone={toneOf(current.status)}>{statusLabel(current.status)}</Badge></div>

      {emailing && (
        <div className={styles.mailBox}>
          <Field label="Send to" hint="Defaults to the guest's email on file.">{(id) => <Input id={id} type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="guest@example.com" />}</Field>
          <Btn icon={Mail} onClick={email} loading={busy === "mail"}>Send invoice</Btn>
        </div>
      )}

      <section className={styles.sheet}>
        <h3>Charges</h3>
        <ul>
          <li><span>Room charges</span><b>{money(current.roomCharges)}</b></li>
          {lines.map((l, idx) => (
            <li key={idOf(l) || idx}><span>{l.description}{l.quantity > 1 ? ` × ${l.quantity}` : ""}</span><b>{money(l.amount)}</b></li>
          ))}
          {Number(current.serviceCharges) > 0 && lines.length === 0 && <li><span>Service charges</span><b>{money(current.serviceCharges)}</b></li>}
          {Number(current.cancellationFee) > 0 && <li><span>Cancellation fee</span><b>{money(current.cancellationFee)}</b></li>}
          <li><span>Tax</span><b>{money(current.tax)}</b></li>
          {Number(current.discount) > 0 && <li><span>Discount</span><b>− {money(current.discount)}</b></li>}
        </ul>
        <div className={styles.totals}>
          <div><span>Total</span><strong>{money(current.totalAmount)}</strong></div>
          <div><span>Paid</span><strong>{money(current.paidAmount)}</strong></div>
          <div data-due={current.dueAmount > 0 && !cancelled ? "true" : undefined}><span>Balance</span><strong>{money(cancelled ? 0 : current.dueAmount)}</strong></div>
        </div>
      </section>

      {!cancelled && (
        <Btn variant="ghost" size="sm" icon={RefreshCw} onClick={sync} loading={busy === "sync"}>Add completed service requests to this invoice</Btn>
      )}

      <section className={styles.sheet}>
        <h3>Payments</h3>
        {paymentsOf.loading ? (
          <Skeleton rows={1} />
        ) : (paymentsOf.data ?? []).length === 0 ? (
          <p className={styles.none}>No payments recorded yet.</p>
        ) : (
          <ul>
            {paymentsOf.data.map((p) => (
              <li key={idOf(p)}>
                <span>{p.paymentNumber} · {titleCase(p.paymentMethod)} · {showMoment(p.paymentDate)}</span>
                <b>{money(p.amount)} <Badge tone={toneOf(p.status)}>{statusLabel(p.status)}</Badge></b>
              </li>
            ))}
          </ul>
        )}
      </section>
      {current.notes && <Facts items={[["Notes", current.notes]]} />}
    </Modal>
  );
}

function PayModal({ invoice, onClose, onDone }) {
  const due = Number(invoice.dueAmount) || 0;
  const [amount, setAmount] = useState(String(due));
  const [method, setMethod] = useState("cash");
  const [txn, setTxn] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const value = Number(amount);

  const save = async () => {
    if (!(value > 0) || value > due) { setProblem(`Enter an amount between 1 and ${money(due)}.`); return; }
    setSaving(true);
    setProblem("");
    try {
      const result = await deskApi.createPayment(compact({ invoice: idOf(invoice), amount: value, paymentMethod: method, transactionId: txn.trim(), notes: notes.trim() }));
      toast.success(result?.message || "Payment recorded.");
      await onDone();
    } catch (err) {
      setProblem(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open title="Record payment" subtitle={`${invoice.invoiceNumber} · ${invoice.guest?.name ?? ""}`} onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={Check} onClick={save} loading={saving}>Record {money(value || 0)}</Btn></>}>
      <Facts items={[["Invoice total", money(invoice.totalAmount)], ["Already paid", money(invoice.paidAmount)], ["Balance", money(due)]]} />
      <FormGrid>
        <Field label="Amount (PKR)" required hint="Part payments are allowed.">{(id) => <Input id={id} type="number" min="1" max={due} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
        <Field label="Method">{(id) => <Select id={id} value={method} onChange={(e) => setMethod(e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>}</Field>
        {method !== "cash" && <Field label="Transaction reference" span="2">{(id) => <Input id={id} value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="Slip / transfer / approval code" />}</Field>}
        <Field label="Notes" span="2">{(id) => <Input id={id} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      </FormGrid>
      {problem && <Notice tone="bad" icon={AlertTriangle}>{problem}</Notice>}
    </Modal>
  );
}

const blankLine = () => ({ key: Math.random().toString(36).slice(2), description: "", quantity: "1", amount: "" });

function ChargeLines({ lines, setLines }) {
  const update = (key, field, value) => setLines((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  return (
    <div className={styles.lines}>
      {lines.map((l) => (
        <div key={l.key} className={styles.line}>
          <Input value={l.description} placeholder="Description (e.g. Minibar, Laundry)" maxLength={200} onChange={(e) => update(l.key, "description", e.target.value)} aria-label="Description" />
          <Input type="number" min="1" value={l.quantity} onChange={(e) => update(l.key, "quantity", e.target.value)} aria-label="Quantity" />
          <Input type="number" min="0" step="0.01" value={l.amount} placeholder="Price each" onChange={(e) => update(l.key, "amount", e.target.value)} aria-label="Price each" />
          <button type="button" onClick={() => setLines((rows) => (rows.length > 1 ? rows.filter((r) => r.key !== l.key) : [blankLine()]))} aria-label="Remove line"><Trash2 size={15} /></button>
        </div>
      ))}
      <Btn size="sm" variant="ghost" icon={Plus} onClick={() => setLines((rows) => [...rows, blankLine()])}>Add another line</Btn>
    </div>
  );
}

const toCharges = (lines) => {
  const charges = [];
  for (const l of lines) {
    const empty = !l.description.trim() && l.amount === "";
    if (empty) continue;
    const amount = Number(l.amount);
    const quantity = Number(l.quantity);
    if (l.description.trim().length < 2) return { error: "Each charge needs a description." };
    if (!(amount > 0)) return { error: `Enter a price greater than zero for “${l.description.trim()}”.` };
    if (!Number.isInteger(quantity) || quantity < 1) return { error: "Quantity must be a whole number of at least 1." };
    charges.push({ description: l.description.trim(), amount, quantity });
  }
  return { charges };
};

function ChargeModal({ invoice, onClose, onDone }) {
  const [lines, setLines] = useState([blankLine()]);
  const [applyTax, setApplyTax] = useState(true);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const save = async () => {
    const built = toCharges(lines);
    if (built.error || built.charges.length === 0) { setProblem(built.error || "Add at least one charge."); return; }
    setSaving(true);
    setProblem("");
    try {
      const result = await deskApi.addCharges(idOf(invoice), { charges: built.charges, applyTax });
      toast.success(result?.message || "Charge added.");
      await onDone();
    } catch (err) {
      setProblem(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open size="lg" title="Add charges" subtitle={`${invoice.invoiceNumber} · balance ${money(invoice.dueAmount)}`} onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={Plus} onClick={save} loading={saving}>Add to invoice</Btn></>}>
      <ChargeLines lines={lines} setLines={setLines} />
      <label className={styles.check}>
        <input type="checkbox" checked={applyTax} onChange={(e) => setApplyTax(e.target.checked)} />
        <span>Apply the hotel tax to these charges<small>Untick for tax-free items.</small></span>
      </label>
      {problem && <Notice tone="bad" icon={AlertTriangle}>{problem}</Notice>}
    </Modal>
  );
}

function BillModal({ reservation: r, onClose, onDone }) {
  const [includeServices, setIncludeServices] = useState(true);
  const [discount, setDiscount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([blankLine()]);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const preview = useFetch(
    () => deskApi.billPreview(idOf(r), { includeServices: includeServices ? "true" : "false" }),
    [idOf(r), includeServices]
  );
  const bill = preview.data?.bill;

  const extras = toCharges(lines);
  const extrasTotal = (extras.charges ?? []).reduce((s, c) => s + c.amount * c.quantity, 0);
  const base = (Number(bill?.roomCharges) || 0) + (Number(bill?.serviceCharges) || 0);
  const rate = base > 0 ? (Number(bill?.tax) || 0) / base : 0;
  const discountValue = Number(discount) || 0;
  const estimate = Math.max(0, (base + extrasTotal) * (1 + rate) - discountValue);

  const save = async () => {
    if (extras.error) { setProblem(extras.error); return; }
    if (discountValue < 0) { setProblem("Discount cannot be negative."); return; }
    setSaving(true);
    setProblem("");
    try {
      const result = await deskApi.generateBill(
        idOf(r),
        compact({
          includeServices,
          extraCharges: extras.charges?.length ? extras.charges : undefined,
          discount: discountValue || undefined,
          dueDate: dueDate || undefined,
          notes: notes.trim(),
        })
      );
      toast.success(result?.message || "Bill generated.");
      if (result?.invoice && window.confirm("Bill generated. Print the invoice now?")) {
        try { await printServerInvoice(idOf(result.invoice)); } catch (err) { toast.error(getErrorMessage(err)); }
      }
      await onDone();
    } catch (err) {
      setProblem(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open size="lg" title="Generate bill" subtitle={`${refNumber(r)} · ${guestName(r)} · ${roomLabel(r)}`} onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={FilePlus2} onClick={save} loading={saving} disabled={preview.loading || Boolean(preview.error)}>Generate bill</Btn></>}>
      {preview.loading && !bill ? (
        <Skeleton rows={3} />
      ) : preview.error ? (
        <ErrorState message={preview.error} onRetry={() => preview.refetch()} />
      ) : (
        <>
          <section className={styles.sheet}>
            <h3>From the stay</h3>
            <ul>
              <li><span>Room · {r.numberOfNights} night(s) × {money(r.pricePerNight)}</span><b>{money(bill.roomCharges)}</b></li>
              {(bill.lineItems ?? []).map((l, idx) => <li key={idx}><span>{l.description}</span><b>{money(l.amount)}</b></li>)}
              {extrasTotal > 0 && <li><span>Extra charges you add</span><b>{money(extrasTotal)}</b></li>}
              <li><span>Tax {rate > 0 ? `(${(rate * 100).toFixed(rate * 100 % 1 ? 1 : 0)}%)` : ""}</span><b>{money(bill.tax)}{extrasTotal > 0 ? " +" : ""}</b></li>
              {discountValue > 0 && <li><span>Discount</span><b>− {money(discountValue)}</b></li>}
            </ul>
            <div className={styles.totals}>
              <div><span>Estimated total</span><strong>{money(estimate)}</strong></div>
            </div>
            <small className={styles.estimate}>The server calculates the final amount when the bill is generated.</small>
          </section>

          <label className={styles.check}>
            <input type="checkbox" checked={includeServices} onChange={(e) => setIncludeServices(e.target.checked)} />
            <span>Include completed service requests<small>Priced services the guest used during the stay.</small></span>
          </label>

          <div>
            <p className={styles.sub}>Extra charges (optional)</p>
            <ChargeLines lines={lines} setLines={setLines} />
          </div>

          <FormGrid>
            <Field label="Discount (PKR)">{(id) => <Input id={id} type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />}</Field>
            <Field label="Payment due date">{(id) => <Input id={id} type="date" min={todayYmd()} max={addDays(todayYmd(), 365)} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />}</Field>
            <Field label="Invoice notes" span="2">{(id) => <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          </FormGrid>
          {problem && <Notice tone="bad" icon={AlertTriangle}>{problem}</Notice>}
        </>
      )}
    </Modal>
  );
}
