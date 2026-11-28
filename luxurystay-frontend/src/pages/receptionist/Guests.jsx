import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, CalendarPlus, Mail, MapPin, Pencil, Phone, ScrollText, UserPlus, Users } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  Avatar, Badge, Btn, Chips, EmptyState, ErrorState, Facts, Field, FormGrid, Input, Modal, Notice, Page, PageHeader, Pager,
  SearchBox, Skeleton, Tabs, Textarea,
} from "./DeskKit";
import { compact, deskApi, idOf, money, showDay, showMoment, statusLabel, toneOf } from "./receptionUtils";
import styles from "./Guests.module.css";

const PAGE_SIZE = 12;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FILTERS = [
  { value: "all", label: "All guests" },
  { value: "false", label: "Active" },
  { value: "true", label: "Blocked" },
];

export default function Guests() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);

  const term = useDebounce(query.trim(), 350);
  const { data, loading, error, refetch } = useFetch(
    () => deskApi.guestsPage({ page, limit: PAGE_SIZE, ...(term ? { search: term } : {}), ...(filter !== "all" ? { isBlocked: filter } : {}) }),
    [page, term, filter]
  );

  const guests = data?.guests ?? [];

  if (error && !data) {
    return (
      <Page>
        <PageHeader eyebrow="Front desk" title="Guests" />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Guest"
        accent="directory"
        subtitle="Look up a guest, update their details or review everything they have booked with us."
        actions={<Btn icon={UserPlus} onClick={() => setEditing({})}>Add guest</Btn>}
      />

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder="Search by name, phone or email" />
          <Chips options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} label="Guest status" />
        </div>

        {loading && !data ? (
          <Skeleton rows={5} />
        ) : guests.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No guests found"
            text={term ? "Nothing matches your search." : "Guests you register will appear here."}
            action={<Btn icon={UserPlus} onClick={() => setEditing({})}>Add guest</Btn>}
          />
        ) : (
          <>
            <ul className={styles.grid}>
              {guests.map((g) => (
                <li key={idOf(g)} className={styles.card} data-blocked={g.isBlocked ? "true" : undefined}>
                  <div className={styles.top}>
                    <Avatar name={g.name} size={48} />
                    <div>
                      <strong>{g.name}</strong>
                      <small>Since {showDay(g.createdAt)}</small>
                    </div>
                    {g.isBlocked && <Badge tone="bad">Blocked</Badge>}
                  </div>
                  <ul className={styles.contact}>
                    <li><Phone size={14} /> {g.phone}</li>
                    {g.email && <li><Mail size={14} /> {g.email}</li>}
                    {g.nationality && <li><MapPin size={14} /> {g.nationality}</li>}
                  </ul>
                  {g.isBlocked && <p className={styles.reason}>{g.blockReason || "No reason recorded."}</p>}
                  <div className={styles.foot}>
                    <Btn size="sm" variant="ghost" icon={ScrollText} onClick={() => setHistory(g)}>History</Btn>
                    <Btn size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(g)}>Edit</Btn>
                    {!g.isBlocked && (
                      <Link to={`/reception/new-reservation?guest=${idOf(g)}`} className={styles.book}>
                        <CalendarPlus size={14} /> Book
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Pager page={page} pages={data?.totalPages ?? 1} total={data?.totalGuests ?? guests.length} onPage={setPage} noun="guests" />
          </>
        )}
      </section>

      {editing && (
        <GuestForm
          guest={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await refetch(); }}
        />
      )}
      {history && <HistoryModal guest={history} onClose={() => setHistory(null)} />}
    </Page>
  );
}

function GuestForm({ guest, onClose, onSaved }) {
  const isNew = !idOf(guest);
  const [form, setForm] = useState({
    name: guest.name ?? "",
    phone: guest.phone ?? "",
    email: guest.email ?? "",
    nationality: guest.nationality ?? "",
    address: guest.address ?? "",
    notes: guest.notes ?? "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = "Enter the guest's full name.";
    if (!form.phone.trim()) next.phone = "A phone number is required.";
    if (form.email.trim() && !EMAIL.test(form.email.trim())) next.email = "Enter a valid email address.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      if (isNew) {
        await deskApi.createGuest(compact({ ...form, name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() }));
        toast.success("Guest added.");
      } else {
        await deskApi.updateGuest(idOf(guest), { ...form, name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() });
        toast.success("Guest updated.");
      }
      await onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={isNew ? "Add guest" : "Edit guest"}
      subtitle={isNew ? "Register a new guest profile." : guest.name}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn>
          <Btn onClick={save} loading={saving}>{isNew ? "Add guest" : "Save changes"}</Btn>
        </>
      }
    >
      <FormGrid>
        <Field label="Full name" required error={errors.name}>{(id) => <Input id={id} value={form.name} onChange={set("name")} />}</Field>
        <Field label="Phone" required error={errors.phone}>{(id) => <Input id={id} type="tel" value={form.phone} onChange={set("phone")} />}</Field>
        <Field label="Email" error={errors.email} hint="Needed to email invoices and confirmations.">{(id) => <Input id={id} type="email" value={form.email} onChange={set("email")} />}</Field>
        <Field label="Nationality">{(id) => <Input id={id} value={form.nationality} onChange={set("nationality")} />}</Field>
        <Field label="Address" span="2">{(id) => <Input id={id} value={form.address} onChange={set("address")} />}</Field>
        <Field label="Notes" span="2" hint="Preferences, allergies, VIP remarks (up to 1000 characters).">
          {(id) => <Textarea id={id} value={form.notes} onChange={set("notes")} maxLength={1000} />}
        </Field>
      </FormGrid>
      {!isNew && guest.isBlocked && (
        <Notice tone="bad" icon={AlertTriangle}>This guest is blocked{guest.blockReason ? `: ${guest.blockReason}` : ""}. Only a manager or admin can unblock them.</Notice>
      )}
    </Modal>
  );
}

function HistoryModal({ guest, onClose }) {
  const { data, loading, error, refetch } = useFetch(() => deskApi.guestHistory(idOf(guest)), [idOf(guest)]);
  const [tab, setTab] = useState("reservations");
  const s = data?.summary;

  const lists = {
    reservations: data?.reservations ?? [],
    stays: data?.stays ?? [],
    invoices: data?.invoices ?? [],
  };

  return (
    <Modal open size="xl" title={guest.name} subtitle={[guest.phone, guest.email].filter(Boolean).join(" · ")} onClose={onClose}>
      {loading && !data ? (
        <Skeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => refetch()} />
      ) : (
        <>
          <Facts
            items={[
              ["Reservations", s?.totalReservations ?? 0],
              ["Completed stays", s?.completedStays ?? 0],
              ["Nights stayed", s?.totalNights ?? 0],
              ["Total billed", money(s?.totalBilled)],
              ["Total paid", money(s?.totalPaid)],
              ["Outstanding", money(s?.totalDue)],
            ]}
          />
          {data?.guest?.notes && <Notice tone="info">{data.guest.notes}</Notice>}
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "reservations", label: "Reservations", count: lists.reservations.length },
              { value: "stays", label: "Stays", count: lists.stays.length },
              { value: "invoices", label: "Invoices", count: lists.invoices.length },
            ]}
          />
          {lists[tab].length === 0 ? (
            <p className={styles.none}>Nothing recorded yet.</p>
          ) : (
            <ul className={styles.history}>
              {tab === "reservations" && lists.reservations.map((r) => (
                <li key={idOf(r)}>
                  <div><strong>{r.reservationNumber}</strong><small>Room {r.room?.roomNumber ?? "–"} · {showDay(r.checkInDate)} → {showDay(r.checkOutDate)}</small></div>
                  <div><span>{money(r.totalAmount)}</span><Badge tone={toneOf(r.status)}>{statusLabel(r.status)}</Badge></div>
                </li>
              ))}
              {tab === "stays" && lists.stays.map((st) => (
                <li key={idOf(st)}>
                  <div><strong>{st.reservation?.reservationNumber ?? "Stay"}</strong><small>Room {st.room?.roomNumber ?? "–"} · in {showMoment(st.actualCheckIn)}{st.actualCheckOut ? ` · out ${showMoment(st.actualCheckOut)}` : ""}</small></div>
                  <div><Badge tone={toneOf(st.status)}>{statusLabel(st.status)}</Badge></div>
                </li>
              ))}
              {tab === "invoices" && lists.invoices.map((inv) => (
                <li key={idOf(inv)}>
                  <div><strong>{inv.invoiceNumber}</strong><small>{inv.reservation?.reservationNumber ?? ""} · {showDay(inv.issueDate)} · paid {money(inv.paidAmount)}</small></div>
                  <div><span>{money(inv.totalAmount)}</span><Badge tone={toneOf(inv.status)}>{statusLabel(inv.status)}</Badge></div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
}
