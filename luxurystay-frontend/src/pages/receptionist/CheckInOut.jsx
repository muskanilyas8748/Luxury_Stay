import { useEffect, useMemo, useRef, useState } from "react";

import { useSearchParams } from "react-router-dom";

import toast from "react-hot-toast";

import { AlertTriangle, BedDouble, Check, CheckCircle2, Clock, KeyRound, LogIn, LogOut, Printer, Receipt, RefreshCw, Wallet } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";

import { useFetch } from "../../hooks/useFetch";

import { getErrorMessage } from "../../api/axiosInstance";

import {

  Badge, Btn, EmptyState, ErrorState, Facts, Field, FormGrid, Input, Modal, Notice, Page, PageHeader, Person, SearchBox,

  Select, Skeleton, Tabs, Textarea,

} from "./DeskKit";

import {

  PAYMENT_METHODS, balanceOf, can, compact, deskApi, freeRoomsFor, guestName, idOf, invoiceMap, isArrival, matches, money, norm,

  printServerInvoice, refId, refNumber, roomLabel, roomPrice, roomTypeName, showDay, showMoment, statusLabel, todayYmd, toneOf, ymd,

} from "./receptionUtils";

import styles from "./CheckInOut.module.css";

const loadData = async () => {

  const [reservations, stays, rooms, invoices] = await Promise.allSettled([

    deskApi.reservations(),

    deskApi.stays({ status: "checked_in" }),

    deskApi.rooms(),

    deskApi.invoices(),

  ]);

  if (reservations.status === "rejected") throw reservations.reason;

  if (stays.status === "rejected") throw stays.reason;

  const ok = (r) => (r.status === "fulfilled" ? r.value : []);

  return { reservations: reservations.value, stays: stays.value, rooms: ok(rooms), invoices: ok(invoices) };

};

export default function CheckInOut() {

  const [params, setParams] = useSearchParams();

  const { data, loading, error, refetch } = useFetch(loadData, []);

  const [tab, setTab] = useState(params.get("tab") === "inhouse" ? "inhouse" : "arrivals");

  const [query, setQuery] = useState(params.get("q") ?? "");

  const [checkingIn, setCheckingIn] = useState(null);

  const [checkingOut, setCheckingOut] = useState(null);

  const [keyStay, setKeyStay] = useState(null);

  const [busyId, setBusyId] = useState("");

  const today = todayYmd();

  const reservations = useMemo(() => data?.reservations ?? [], [data]);

  const stays = useMemo(() => data?.stays ?? [], [data]);

  const invoices = useMemo(() => invoiceMap(data?.invoices ?? []), [data]);

  const preset = params.get("reservation");
  const opened = useRef(false);

  const presetReservation = useMemo(() => {
    if (!preset) return null;

    const found = reservations.find((r) => idOf(r) === preset);
    return found && norm(found.status) === "confirmed" ? found : null;
  }, [preset, reservations]);

  useEffect(() => {
    if (!preset || !data || opened.current) return;

    const found = reservations.find((r) => idOf(r) === preset);
    if (!found) {
      opened.current = true;
      return;
    }

    if (norm(found.status) === "confirmed") return;

    opened.current = true;
    toast.error(
      norm(found.status) === "pending"
        ? "Confirm this reservation before checking in."
        : `This reservation is ${statusLabel(found.status).toLowerCase()}.`
    );
  }, [preset, data, reservations]);

  const activeCheckingIn = checkingIn ?? presetReservation;

  const closeCheckIn = () => {
    setCheckingIn(null);

    if (params.has("reservation")) {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("reservation");
          return next;
        },
        { replace: true }
      );
    }
  };

  const arrivals = useMemo(() => reservations.filter((r) => isArrival(r, today) && matches(query, r.reservationNumber, r.guest?.name, r.guest?.phone, r.room?.roomNumber)), [reservations, today, query]);

  const upcoming = useMemo(

    () => reservations.filter((r) => norm(r.status) === "confirmed" && ymd(r.checkInDate) > today && matches(query, r.reservationNumber, r.guest?.name, r.guest?.phone, r.room?.roomNumber))

      .sort((a, b) => ymd(a.checkInDate).localeCompare(ymd(b.checkInDate))),

    [reservations, today, query]

  );

  const inHouse = useMemo(

    () => stays.filter((s) => matches(query, s.reservation?.reservationNumber, s.guest?.name, s.guest?.phone, s.room?.roomNumber)),

    [stays, query]

  );

  const confirm = async (reservation) => {

    setBusyId(idOf(reservation));

    try {

      const result = await deskApi.confirmReservation(idOf(reservation));

      toast.success(result?.message || "Reservation confirmed.");

      await refetch();

    } catch (err) {

      toast.error(getErrorMessage(err));

    } finally {

      setBusyId("");

    }

  };

  if (error && !data) {

    return (

      <Page>

        <PageHeader eyebrow="Front desk" title="Check-in" accent="/ out" />

        <ErrorState message={error} onRetry={() => refetch()} />

      </Page>

    );

  }

  const tabs = [

    { value: "arrivals", label: "Arrivals", count: arrivals.length },

    { value: "inhouse", label: "In house", count: inHouse.length },

    { value: "upcoming", label: "Upcoming", count: upcoming.length },

  ];

  const arrivalCard = (r) => {

    const pending = norm(r.status) === "pending";

    return (

      <li key={idOf(r)} className={styles.card}>

        <div className={styles.cardTop}>

          <Person name={guestName(r)} sub={r.guest?.phone} />

          <Badge tone={toneOf(r.status)}>{statusLabel(r.status)}</Badge>

        </div>

        <dl className={styles.meta}>

          <div><dt>Reservation</dt><dd>{refNumber(r)}</dd></div>

          <div><dt>Room</dt><dd>{roomLabel(r)}</dd></div>

          <div><dt>Stay</dt><dd>{showDay(r.checkInDate)} → {showDay(r.checkOutDate)}</dd></div>

          <div><dt>Guests</dt><dd>{r.numberOfGuests}</dd></div>

        </dl>

        {r.specialRequests && <p className={styles.request}>“{r.specialRequests}”</p>}

        <div className={styles.cardFoot}>

          {pending ? (

            <Btn variant="soft" icon={Check} loading={busyId === idOf(r)} onClick={() => confirm(r)}>Confirm first</Btn>

          ) : ymd(r.checkInDate) > today ? (

            <span className={styles.wait}><Clock size={14} /> Arrives {showDay(r.checkInDate)}</span>

          ) : (

            <Btn icon={LogIn} onClick={() => setCheckingIn(r)}>Check in</Btn>

          )}

        </div>

      </li>

    );

  };

  const stayCard = (s) => {

    const reservation = s.reservation;

    const due = ymd(reservation?.checkOutDate) <= today;

    const balance = balanceOf({ _id: refId(reservation), totalAmount: reservation?.totalAmount }, invoices);

    const keyOut = s.keysIssued > 0 && !s.keyReturnedAt;

    return (

      <li key={idOf(s)} className={styles.card} data-alert={due ? "true" : undefined}>

        <div className={styles.cardTop}>

          <Person name={s.guest?.name ?? "Guest"} sub={s.guest?.phone} />

          <div className={styles.badges}>

            {due && <Badge tone="warn">Due out</Badge>}

            <Badge tone="info">In house</Badge>

          </div>

        </div>

        <dl className={styles.meta}>

          <div><dt>Room</dt><dd>{s.room?.roomNumber ? `Room ${s.room.roomNumber}` : "–"}</dd></div>

          <div><dt>Checked in</dt><dd>{showMoment(s.actualCheckIn)}</dd></div>

          <div><dt>Departs</dt><dd>{showDay(reservation?.checkOutDate)}</dd></div>

          <div>

            <dt>Balance</dt>

            <dd data-due={balance.due > 0 ? "true" : undefined}>

              {balance.invoice ? (balance.due > 0 ? `${money(balance.due)} due` : "Settled") : "Not invoiced"}

            </dd>

          </div>

        </dl>

        <div className={styles.keyLine} data-out={keyOut ? "true" : undefined}>

          <KeyRound size={14} />

          {s.keysIssued > 0

            ? s.keyReturnedAt ? `Key ${s.keyNumber} returned` : `Key ${s.keyNumber} · ${s.keysIssued} issued`

            : "No key issued"}

        </div>

        <div className={styles.cardFoot}>

          <Btn variant="ghost" icon={KeyRound} onClick={() => setKeyStay(s)}>Key & notes</Btn>

          <Btn variant={due ? "gold" : "soft"} icon={LogOut} onClick={() => setCheckingOut(s)}>Check out</Btn>

        </div>

      </li>

    );

  };

  const rows = tab === "arrivals" ? arrivals : tab === "upcoming" ? upcoming : inHouse;

  return (

    <Page>

      <PageHeader

        eyebrow="Front desk"

        title="Check-in"

        accent="/ out"

        subtitle="Welcome arriving guests, hand over keys, settle the bill and release the room."

        actions={<Btn variant="ghost" icon={RefreshCw} onClick={() => refetch()} loading={loading && Boolean(data)}>Refresh</Btn>}

      />

      <div className={styles.toolbar}>

        <Tabs tabs={tabs} value={tab} onChange={setTab} />

        <SearchBox value={query} onChange={setQuery} placeholder="Guest, room or reservation number" />

      </div>

      {loading && !data ? (

        <Skeleton rows={4} />

      ) : rows.length === 0 ? (

        <EmptyState

          icon={tab === "inhouse" ? BedDouble : LogIn}

          title={tab === "arrivals" ? "No arrivals waiting" : tab === "inhouse" ? "No guests in house" : "No upcoming arrivals"}

          text={query ? "Nothing matches your search." : tab === "arrivals" ? "Guests due today will appear here, ready to check in." : "Checked-in guests appear here until they depart."}

        />

      ) : (

        <ul className={styles.grid}>{rows.map((row) => (tab === "inhouse" ? stayCard(row) : arrivalCard(row)))}</ul>

      )}

      {activeCheckingIn && (
        <CheckInModal
          reservation={activeCheckingIn}
          rooms={data?.rooms ?? []}
          reservations={reservations}
          onClose={closeCheckIn}
          onDone={async () => { closeCheckIn(); setTab("inhouse"); await refetch(); }}
        />
      )}
      {checkingOut && (

        <CheckoutModal

          stay={checkingOut}

          onClose={() => setCheckingOut(null)}

          onDone={async () => { setCheckingOut(null); await refetch(); }}

          onChanged={() => refetch()}

        />

      )}

      {keyStay && (

        <KeyModal

          stay={keyStay}

          onClose={() => setKeyStay(null)}

          onSaved={async () => { setKeyStay(null); await refetch(); }}

        />

      )}

    </Page>

  );

}

function CheckInModal({ reservation: r, rooms, reservations, onClose, onDone }) {

  const { user } = useAuth() ?? {};

  const canEarly = can(user, "stays.override_time");

  const originalRoom = refId(r.room);

  const [roomId, setRoomId] = useState(originalRoom);

  const [headcount, setHeadcount] = useState(String(r.numberOfGuests ?? 1));

  const [keyNumber, setKeyNumber] = useState("");

  const [keys, setKeys] = useState("2");

  const [notes, setNotes] = useState("");

  const [early, setEarly] = useState(false);

  const [saving, setSaving] = useState(false);

  const [problem, setProblem] = useState(null);

  const options = useMemo(

    () =>

      freeRoomsFor({

        rooms, reservations, reservationId: idOf(r), checkIn: ymd(r.checkInDate), checkOut: ymd(r.checkOutDate),

        guests: Number(r.numberOfGuests) || 1, currentRoomId: originalRoom,

      }).filter((room) => idOf(room) === originalRoom || ["available", "reserved"].includes(norm(room.status ?? "available"))),

    [rooms, reservations, r, originalRoom]

  );

  const chosen = rooms.find((room) => idOf(room) === roomId);

  const changed = roomId !== originalRoom;

  const submit = async () => {

    const guests = Number(headcount);

    if (!Number.isInteger(guests) || guests < 1 || guests > r.numberOfGuests) {

      setProblem({ message: `Guests must be between 1 and ${r.numberOfGuests}.` });

      return;

    }

    setSaving(true);

    setProblem(null);

    try {

      const result = await deskApi.checkIn(

        compact({

          reservation: idOf(r),

          room: changed ? roomId : undefined,

          numberOfGuests: guests,

          notes: notes.trim(),

          keyNumber: keyNumber.trim(),

          keysIssued: keyNumber.trim() ? Number(keys) || 1 : undefined,

          allowEarlyCheckIn: early ? true : undefined,

        })

      );

      toast.success(result?.message || "Guest checked in.");

      await onDone();

    } catch (err) {

      const body = err?.response?.data;

      setProblem({ message: getErrorMessage(err), early: Boolean(body?.checkInTime), time: body?.checkInTime, hours: body?.hoursEarly });

    } finally {

      setSaving(false);

    }

  };

  return (

    <Modal

      open

      size="lg"

      title={`Check in ${guestName(r)}`}

      subtitle={`${refNumber(r)} · ${showDay(r.checkInDate)} → ${showDay(r.checkOutDate)}`}

      onClose={saving ? undefined : onClose}

      footer={

        <>

          <Btn variant="ghost" onClick={onClose} disabled={saving}>Close</Btn>

          <Btn icon={LogIn} onClick={submit} loading={saving}>Check in guest</Btn>

        </>

      }

    >

      <FormGrid>

        <Field label="Room" hint={chosen ? `${roomTypeName(chosen)} · ${money(roomPrice(chosen))} per night` : undefined} span="2">

          {(id) => (

            <Select id={id} value={roomId} onChange={(e) => setRoomId(e.target.value)}>

              {options.map((room) => (

                <option key={idOf(room)} value={idOf(room)}>

                  Room {room.roomNumber} · {roomTypeName(room)}{idOf(room) === originalRoom ? " (booked)" : ""}

                </option>

              ))}

            </Select>

          )}

        </Field>

        <Field label="Guests arriving" hint={`Booked for ${r.numberOfGuests}`}>

          {(id) => <Input id={id} type="number" min="1" max={r.numberOfGuests} value={headcount} onChange={(e) => setHeadcount(e.target.value)} />}

        </Field>

        <Field label="Room key number" hint="Optional. You can also issue it later.">

          {(id) => <Input id={id} value={keyNumber} maxLength={50} onChange={(e) => setKeyNumber(e.target.value)} placeholder="e.g. K-204" />}

        </Field>

        {keyNumber.trim() && (

          <Field label="Keys handed over">

            {(id) => <Input id={id} type="number" min="1" max="10" value={keys} onChange={(e) => setKeys(e.target.value)} />}

          </Field>

        )}

        <Field label="Notes" span="2">

          {(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ID checked, deposit taken, special arrangements…" rows={2} />}

        </Field>

      </FormGrid>

      {changed && <Notice tone="info" icon={BedDouble}>The reservation will be moved to Room {chosen?.roomNumber}. If an invoice exists, the new room must have the same rate.</Notice>}

      {r.specialRequests && <Notice tone="info" icon={CheckCircle2}>Guest request: {r.specialRequests}</Notice>}

      {canEarly && (

        <label className={styles.check}>

          <input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} />

          <span>Allow early check-in<small>Only needed before the hotel's check-in time.</small></span>

        </label>

      )}

      {problem && (

        <Notice tone="bad" icon={AlertTriangle}>

          {problem.message}

          {problem.early && !canEarly && " Early check-in needs a manager or admin."}

        </Notice>

      )}

    </Modal>

  );

}

function CheckoutModal({ stay, onClose, onDone, onChanged }) {

  const { user } = useAuth() ?? {};

  const canUnpaid = can(user, "invoices.edit");

  const summary = useFetch(() => deskApi.checkoutSummary(idOf(stay)), [idOf(stay)]);

  const [busy, setBusy] = useState("");

  const [method, setMethod] = useState("cash");

  const [amount, setAmount] = useState("");

  const [txn, setTxn] = useState("");

  const [unpaid, setUnpaid] = useState(false);

  const [notes, setNotes] = useState("");

  const [problem, setProblem] = useState("");

  const d = summary.data;

  const bill = d?.billing;

  const due = Number(bill?.dueAmount) || 0;

  const reservationId = refId(stay.reservation);

  const ready = Boolean(bill?.hasInvoice) && due <= 0;

  const run = async (key, work, success) => {

    setBusy(key);

    setProblem("");

    try {

      const result = await work();

      if (success) toast.success(typeof success === "function" ? success(result) : success);

      return result;

    } catch (err) {

      setProblem(getErrorMessage(err));

      return null;

    } finally {

      setBusy("");

    }

  };

  const refresh = async () => { await summary.refetch(); onChanged(); };

  const generate = async () => {

    if (await run("bill", () => deskApi.generateBill(reservationId, { includeServices: true }), "Invoice generated.")) await refresh();

  };

  const sync = async () => {

    if (await run("sync", () => deskApi.syncServices(bill.invoiceId), (r) => r?.message || "Services added.")) await refresh();

  };

  const pay = async () => {

    const value = Number(amount || due);

    if (!(value > 0) || value > due) { setProblem(`Enter an amount between 1 and ${money(due)}.`); return; }

    const done = await run(

      "pay",

      () => deskApi.createPayment(compact({ invoice: bill.invoiceId, amount: value, paymentMethod: method, transactionId: txn.trim() })),

      "Payment recorded."

    );

    if (done) { setAmount(""); setTxn(""); await refresh(); }

  };

  const print = () => run("print", () => printServerInvoice(bill.invoiceId));

  const checkOut = async () => {

    const result = await run("out", () => deskApi.checkOut(idOf(stay), { allowUnpaid: unpaid || undefined, notes: notes.trim() || undefined }), (r) => r?.message || "Guest checked out.");

    if (result) await onDone();

  };

  return (

    <Modal

      open

      size="lg"

      title={`Check out ${stay.guest?.name ?? "guest"}`}

      subtitle={`${stay.room?.roomNumber ? `Room ${stay.room.roomNumber}` : ""} · ${stay.reservation?.reservationNumber ?? ""}`}

      onClose={busy ? undefined : onClose}

      footer={

        <>

          <Btn variant="ghost" onClick={onClose} disabled={Boolean(busy)}>Close</Btn>

          <Btn icon={LogOut} onClick={checkOut} loading={busy === "out"} disabled={!d?.canCheckOut || (!ready && !(unpaid && canUnpaid))}>

            Check out

          </Btn>

        </>

      }

    >

      {summary.loading && !d ? (

        <Skeleton rows={3} />

      ) : summary.error ? (

        <ErrorState message={summary.error} onRetry={() => summary.refetch()} />

      ) : (

        <>

          <Facts

            items={[

              ["Checked in", showMoment(stay.actualCheckIn)],

              ["Scheduled departure", showDay(stay.reservation?.checkOutDate)],

              ["Key", stay.keysIssued > 0 ? (stay.keyReturnedAt ? `${stay.keyNumber} (returned)` : `${stay.keyNumber} · ${stay.keysIssued} issued`) : "None issued"],

            ]}

          />

          {d.lateCheckOut && <Notice tone="warn" icon={Clock}>Late check-out: {d.hoursLate} hour(s) past the check-out time.</Notice>}

          {stay.keysIssued > 0 && !stay.keyReturnedAt && <Notice tone="info" icon={KeyRound}>Collect the room key before the guest leaves, then mark it returned under Key &amp; notes.</Notice>}

          <section className={styles.bill}>

            <header>

              <h3><Receipt size={16} /> Bill</h3>

              {bill.hasInvoice && <Badge tone={toneOf(bill.status)}>{statusLabel(bill.status)}</Badge>}

            </header>

            {bill.hasInvoice ? (

              <>

                <div className={styles.money}>

                  <div><span>Invoice</span><strong>{bill.invoiceNumber}</strong></div>

                  <div><span>Total</span><strong>{money(bill.totalAmount)}</strong></div>

                  <div><span>Paid</span><strong>{money(bill.paidAmount)}</strong></div>

                  <div data-due={due > 0 ? "true" : undefined}><span>Balance</span><strong>{money(due)}</strong></div>

                </div>

                <div className={styles.billActions}>

                  <Btn size="sm" variant="ghost" icon={Printer} onClick={print} loading={busy === "print"}>Print invoice</Btn>

                  {bill.unbilledServiceCount > 0 && (

                    <Btn size="sm" variant="soft" icon={Wallet} onClick={sync} loading={busy === "sync"}>

                      Add {bill.unbilledServiceCount} service(s) · {money(bill.unbilledServiceAmount)}

                    </Btn>

                  )}

                </div>

              </>

            ) : (

              <div className={styles.noBill}>

                <p>No invoice has been generated for this stay yet.</p>

                <Btn icon={Receipt} onClick={generate} loading={busy === "bill"}>Generate invoice</Btn>

              </div>

            )}

          </section>

          {bill.hasInvoice && due > 0 && (

            <section className={styles.bill}>

              <header><h3><Wallet size={16} /> Collect payment</h3></header>

              <FormGrid>

                <Field label="Amount" hint={`Balance ${money(due)}`}>

                  {(id) => <Input id={id} type="number" min="1" max={due} step="0.01" value={amount} placeholder={String(due)} onChange={(e) => setAmount(e.target.value)} />}

                </Field>

                <Field label="Method">

                  {(id) => (

                    <Select id={id} value={method} onChange={(e) => setMethod(e.target.value)}>

                      {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}

                    </Select>

                  )}

                </Field>

                {method !== "cash" && (

                  <Field label="Transaction reference" span="2">

                    {(id) => <Input id={id} value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="Slip / transfer / approval code" />}

                  </Field>

                )}

              </FormGrid>

              <Btn icon={Check} onClick={pay} loading={busy === "pay"}>Record payment</Btn>

            </section>

          )}

          <Field label="Check-out notes">

            {(id) => <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Room condition, items returned…" />}

          </Field>

          {canUnpaid && !ready && (

            <label className={styles.check}>

              <input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} />

              <span>Check out with an unpaid balance<small>Allowed for your account. The balance stays on the invoice.</small></span>

            </label>

          )}

          {!ready && !(unpaid && canUnpaid) && (

            <Notice tone="warn" icon={AlertTriangle}>{(d.warnings ?? []).join(" ") || "Generate the invoice and collect payment to check out."}</Notice>

          )}

          {problem && <Notice tone="bad" icon={AlertTriangle}>{problem}</Notice>}

        </>

      )}

    </Modal>

  );

}

function KeyModal({ stay, onClose, onSaved }) {

  const [keyNumber, setKeyNumber] = useState(stay.keyNumber ?? "");

  const [keys, setKeys] = useState(String(stay.keysIssued || 2));

  const [notes, setNotes] = useState(stay.notes ?? "");

  const [busy, setBusy] = useState("");

  const [problem, setProblem] = useState("");

  const holding = stay.keysIssued > 0 && !stay.keyReturnedAt;

  const run = async (key, work, success) => {

    setBusy(key);

    setProblem("");

    try {

      const result = await work();

      toast.success(result?.message || success);

      await onSaved();

    } catch (err) {

      setProblem(getErrorMessage(err));

      setBusy("");

    }

  };

  return (

    <Modal

      open

      title="Key & notes"

      subtitle={`${stay.guest?.name ?? "Guest"} · Room ${stay.room?.roomNumber ?? "–"}`}

      onClose={busy ? undefined : onClose}

      footer={

        <>

          <Btn variant="ghost" onClick={onClose} disabled={Boolean(busy)}>Close</Btn>

          <Btn variant="soft" onClick={() => run("notes", () => deskApi.updateStay(idOf(stay), { notes }), "Notes saved.")} loading={busy === "notes"}>Save notes</Btn>

        </>

      }

    >

      <Notice tone={holding ? "info" : "ok"} icon={KeyRound}>

        {stay.keysIssued > 0

          ? stay.keyReturnedAt ? `Key ${stay.keyNumber} was returned ${showMoment(stay.keyReturnedAt)}.` : `Key ${stay.keyNumber} · ${stay.keysIssued} issued ${showMoment(stay.keyIssuedAt)}.`

          : "No key has been issued for this stay."}

      </Notice>

      <FormGrid>

        <Field label="Key number">

          {(id) => <Input id={id} value={keyNumber} maxLength={50} onChange={(e) => setKeyNumber(e.target.value)} placeholder="e.g. K-204" />}

        </Field>

        <Field label="Keys issued">

          {(id) => <Input id={id} type="number" min="1" max="10" value={keys} onChange={(e) => setKeys(e.target.value)} />}

        </Field>

      </FormGrid>

      <div className={styles.billActions}>

        <Btn icon={KeyRound} disabled={!keyNumber.trim()} loading={busy === "issue"}

          onClick={() => run("issue", () => deskApi.issueKey(idOf(stay), { keyNumber: keyNumber.trim(), keysIssued: Number(keys) || 1 }), "Key issued.")}>

          {stay.keysIssued > 0 ? "Re-issue key" : "Issue key"}

        </Btn>

        {holding && (

          <Btn variant="success" icon={Check} loading={busy === "return"} onClick={() => run("return", () => deskApi.returnKey(idOf(stay)), "Key marked as returned.")}>

            Mark key returned

          </Btn>

        )}

      </div>

      <Field label="Stay notes">

        {(id) => <Textarea id={id} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />}

      </Field>

      {problem && <Notice tone="bad" icon={AlertTriangle}>{problem}</Notice>}

    </Modal>

  );

}
