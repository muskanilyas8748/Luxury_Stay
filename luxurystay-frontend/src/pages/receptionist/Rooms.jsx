import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BedDouble, CalendarCheck, ImageOff, RefreshCw, Sparkles, Users, Wrench } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { fileUrl } from "../../utils/fileUrl";
import { Badge, Btn, Chips, EmptyState, ErrorState, Field, FormGrid, Input, Modal, Page, PageHeader, SearchBox, Select, Skeleton, StatCard, Textarea } from "./DeskKit";
import {
  CLEANING_TYPES, ISSUE_CATEGORIES, PRIORITIES, ROOM_STATUS_ORDER, compact, deskApi, guestName, idOf, liveRoomStatus, matches, money,
  roomCapacity, roomHolder, roomPrice, roomTypeName, showDay, sortRooms, statusLabel, titleCase, toneOf, todayYmd,
} from "./receptionUtils";
import styles from "./Rooms.module.css";

const loadData = async () => {
  const [rooms, board, bookings] = await Promise.allSettled([deskApi.rooms(), deskApi.roomBoard(), deskApi.reservations()]);
  if (rooms.status === "rejected") throw rooms.reason;
  const tasks = new Map();
  if (board.status === "fulfilled") (board.value?.rooms ?? []).forEach((r) => tasks.set(idOf(r), r.openTasks ?? []));
  return { rooms: rooms.value, tasks, reservations: bookings.status === "fulfilled" ? bookings.value : [] };
};

const STATUSES = ROOM_STATUS_ORDER;

export default function Rooms() {
  const { data, loading, error, refetch } = useFetch(loadData, []);
  const [status, setStatus] = useState("all");
  const [floor, setFloor] = useState("all");
  const [query, setQuery] = useState("");
  const [cleaning, setCleaning] = useState(null);
  const [issue, setIssue] = useState(null);

  // Each room carries the status it has TODAY (a booking for today makes it "reserved" even though the room itself is still free).
  const rooms = useMemo(() => {
    const day = todayYmd();
    const reservations = data?.reservations ?? [];
    return sortRooms((data?.rooms ?? []).filter((r) => r.isActive !== false)).map((room) => ({
      ...room,
      liveStatus: liveRoomStatus(room, reservations, day),
      holder: roomHolder(room, reservations, day),
    }));
  }, [data]);
  const floors = useMemo(() => [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b), [rooms]);

  const counts = useMemo(() => {
    const acc = {};
    rooms.forEach((r) => { acc[r.liveStatus] = (acc[r.liveStatus] ?? 0) + 1; });
    return acc;
  }, [rooms]);

  const shown = rooms.filter(
    (r) =>
      (status === "all" || r.liveStatus === status) &&
      (floor === "all" || String(r.floor) === floor) &&
      matches(query, r.roomNumber, roomTypeName(r))
  );

  if (error && !data) {
    return (
      <Page>
        <PageHeader eyebrow="Front desk" title="Room" accent="board" />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  const chips = [{ value: "all", label: "All", count: rooms.length }, ...STATUSES.filter((s) => counts[s]).map((s) => ({ value: s, label: titleCase(s), count: counts[s] }))];

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Room"
        accent="board"
        subtitle="See which rooms are ready, occupied or being cleaned. Ask housekeeping for a clean or report a fault."
        actions={<Btn variant="ghost" icon={RefreshCw} onClick={() => refetch()} loading={loading && Boolean(data)}>Refresh</Btn>}
      />

      <div className={styles.stats}>
        <StatCard index={0} icon={BedDouble} label="Ready to sell" value={counts.available ?? 0} tone="ok" />
        <StatCard index={1} icon={CalendarCheck} label="Booked today" value={counts.reserved ?? 0} tone="warn" />
        <StatCard index={2} icon={Users} label="Occupied" value={counts.occupied ?? 0} tone="info" />
        <StatCard index={3} icon={Sparkles} label="Being cleaned" value={counts.cleaning ?? 0} tone="warn" />
        <StatCard index={4} icon={Wrench} label="Out of order" value={(counts.maintenance ?? 0) + (counts.inactive ?? 0)} tone="bad" />
      </div>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchBox value={query} onChange={setQuery} placeholder="Room number or type" />
          <label className={styles.floor}>
            <span>Floor</span>
            <Select value={floor} onChange={(e) => setFloor(e.target.value)} aria-label="Floor">
              <option value="all">All floors</option>
              {floors.map((f) => <option key={f} value={String(f)}>Floor {f}</option>)}
            </Select>
          </label>
        </div>
        <Chips options={chips} value={status} onChange={setStatus} label="Room status" />

        {loading && !data ? (
          <Skeleton rows={5} />
        ) : shown.length === 0 ? (
          <EmptyState icon={BedDouble} title="No rooms match" text="Try another status, floor or search." />
        ) : (
          <ul className={styles.grid}>
            {shown.map((room) => {
              const open = data?.tasks.get(idOf(room)) ?? [];
              const image = fileUrl(room.imageUrl);
              return (
                <li key={idOf(room)} className={styles.room} data-tone={toneOf(room.liveStatus)}>
                  <div className={styles.photo}>
                    {image ? <img src={image} alt="" loading="lazy" /> : <ImageOff size={22} />}
                    <Badge tone={toneOf(room.liveStatus)}>{statusLabel(room.liveStatus)}</Badge>
                  </div>
                  <div className={styles.body}>
                    <div className={styles.title}>
                      <strong>Room {room.roomNumber}</strong>
                      <b>{money(roomPrice(room))}</b>
                    </div>
                    <small>{roomTypeName(room)} · Floor {room.floor} · Sleeps {roomCapacity(room)}</small>
                    {room.holder && (
                      <p className={styles.holder}>
                        <Users size={13} /> {guestName(room.holder)} · {showDay(room.holder.checkInDate)} → {showDay(room.holder.checkOutDate)}
                      </p>
                    )}
                    {open.length > 0 && (
                      <p className={styles.tasks}><Sparkles size={13} /> {open.length} open cleaning task{open.length === 1 ? "" : "s"}</p>
                    )}
                    <div className={styles.foot}>
                      <Btn size="sm" variant="ghost" icon={Sparkles} onClick={() => setCleaning(room)}>Cleaning</Btn>
                      <Btn size="sm" variant="ghost" icon={Wrench} onClick={() => setIssue(room)}>Report issue</Btn>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {cleaning && <CleaningModal room={cleaning} onClose={() => setCleaning(null)} onDone={async () => { setCleaning(null); await refetch(); }} />}
      {issue && <IssueModal room={issue} onClose={() => setIssue(null)} onDone={() => setIssue(null)} />}
    </Page>
  );
}

/* ---------------------------------------------------------------------- */

function CleaningModal({ room, onClose, onDone }) {
  const [form, setForm] = useState({ taskType: "room_cleaning", priority: "medium", description: "" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setSaving(true);
    try {
      const result = await deskApi.requestCleaning(compact({ room: idOf(room), ...form, description: form.description.trim() }));
      toast.success(result?.message || "Cleaning task created.");
      await onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Request cleaning · Room ${room.roomNumber}`} subtitle="Housekeeping is notified straight away." onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={Sparkles} onClick={save} loading={saving}>Create task</Btn></>}>
      <FormGrid>
        <Field label="Type">{(id) => <Select id={id} value={form.taskType} onChange={set("taskType")}>{CLEANING_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
        <Field label="Priority">{(id) => <Select id={id} value={form.priority} onChange={set("priority")}>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>}</Field>
        <Field label="Details" span="2">{(id) => <Textarea id={id} value={form.description} onChange={set("description")} placeholder="Spill on carpet, extra towels needed…" />}</Field>
      </FormGrid>
    </Modal>
  );
}

function IssueModal({ room, onClose, onDone }) {
  const [form, setForm] = useState({ title: "", category: "other", priority: "medium", description: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    const next = {};
    if (form.title.trim().length < 2) next.title = "Give the issue a short title.";
    if (!form.description.trim()) next.description = "Describe what is wrong.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const result = await deskApi.reportIssue({ room: idOf(room), ...form, title: form.title.trim(), description: form.description.trim() });
      toast.success(result?.message || "Maintenance request created.");
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Report issue · Room ${room.roomNumber}`} subtitle="The maintenance team and managers are notified." onClose={saving ? undefined : onClose}
      footer={<><Btn variant="ghost" onClick={onClose} disabled={saving}>Cancel</Btn><Btn icon={Wrench} onClick={save} loading={saving}>Send report</Btn></>}>
      <FormGrid>
        <Field label="Title" required error={errors.title} span="2">{(id) => <Input id={id} value={form.title} maxLength={100} onChange={set("title")} placeholder="AC not cooling" />}</Field>
        <Field label="Category">{(id) => <Select id={id} value={form.category} onChange={set("category")}>{ISSUE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>}</Field>
        <Field label="Priority">{(id) => <Select id={id} value={form.priority} onChange={set("priority")}>{PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>}</Field>
        <Field label="Description" required error={errors.description} span="2">{(id) => <Textarea id={id} value={form.description} onChange={set("description")} />}</Field>
      </FormGrid>
    </Modal>
  );
}