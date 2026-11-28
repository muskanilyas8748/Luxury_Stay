import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BedDouble, CalendarPlus, CheckCircle2, Eye, Pencil, UserPlus, Users, XCircle } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../api/axiosInstance";
import { BOOKING_SOURCES, RESERVATION_STATUSES, guestsApi, reservationsApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import PromoField, { activePromo } from "../../components/offers/PromoField";
import {
  filterOptions,
  formatDate,
  idOf,
  isoDay,
  money,
  nightsBetween,
  statusTone,
  titleCase,
  useListQuery,
  usePermissions,
} from "./managerHelpers";
import {
  Badge,
  Chips,
  DataTable,
  DetailList,
  Field,
  FormBanner,
  FormGrid,
  IconButton,
  Page,
  PageHeader,
  Panel,
  Person,
  SearchBox,
  Spinner,
  Toolbar,
} from "./managerUi";
import styles from "./Reservations.module.css";

const LIMIT = 10;
const STATUS_OPTIONS = filterOptions("All", RESERVATION_STATUSES);
const SOURCE_OPTIONS = BOOKING_SOURCES.map((value) => ({ value, label: titleCase(value) }));
const EDITABLE = ["pending", "confirmed"];
const dayOf = (value) => (value ? isoDay(new Date(value)) : "");

function GuestPicker({ guestId, onGuestId, newGuest, onNewGuest, mode, onMode, current }) {
  const [term, setTerm] = useState("");
  const debounced = useDebounce(term.trim(), 350);
  const { data, loading } = useFetch(() => guestsApi.list({ search: debounced, limit: 20, isBlocked: "false" }), [debounced]);

  const options = useMemo(() => {
    const list = (data?.guests ?? []).map((guest) => ({
      value: idOf(guest),
      label: `${guest.name} · ${guest.phone}${guest.email ? ` · ${guest.email}` : ""}`,
    }));
    if (current && !list.some((item) => item.value === idOf(current))) {
      list.unshift({ value: idOf(current), label: `${current.name}${current.phone ? ` · ${current.phone}` : ""}` });
    }
    return list;
  }, [data, current]);

  return (
    <div className={styles.guestBox}>
      <div className={styles.modeSwitch} role="tablist" aria-label="Guest">
        <button type="button" role="tab" aria-selected={mode === "existing"} data-active={mode === "existing"} onClick={() => onMode("existing")}>
          <Users size={15} /> Existing guest
        </button>
        <button type="button" role="tab" aria-selected={mode === "new"} data-active={mode === "new"} onClick={() => onMode("new")}>
          <UserPlus size={15} /> New guest
        </button>
      </div>

      {mode === "existing" ? (
        <FormGrid>
          <Field label="Find a guest" span="full" value={term} onChange={setTerm} placeholder="Type a name, phone or email" />
          <Field
            label="Guest"
            type="select"
            required
            span="full"
            value={guestId}
            onChange={onGuestId}
            emptyLabel={loading ? "Searching…" : options.length ? "Select a guest" : "No guests found"}
            options={options}
          />
        </FormGrid>
      ) : (
        <FormGrid>
          <Field label="Full name" required value={newGuest.name} onChange={(value) => onNewGuest({ ...newGuest, name: value })} maxLength={100} />
          <Field label="Phone" type="tel" required value={newGuest.phone} onChange={(value) => onNewGuest({ ...newGuest, phone: value })} />
          <Field label="Email (optional)" type="email" span="full" value={newGuest.email} onChange={(value) => onNewGuest({ ...newGuest, email: value })} />
        </FormGrid>
      )}
    </div>
  );
}

function ReservationFormModal({ reservation, onClose, onSaved }) {
  const editing = Boolean(reservation);
  const today = isoDay();

  const [mode, setMode] = useState("existing");
  const [guestId, setGuestId] = useState(editing ? (idOf(reservation.guest) ?? reservation.guest ?? "") : "");
  const [newGuest, setNewGuest] = useState({ name: "", phone: "", email: "" });
  const [checkIn, setCheckIn] = useState(editing ? dayOf(reservation.checkInDate) : today);
  const [checkOut, setCheckOut] = useState(editing ? dayOf(reservation.checkOutDate) : "");
  const [guests, setGuests] = useState(String(reservation?.numberOfGuests ?? 1));
  const [roomId, setRoomId] = useState(editing ? (idOf(reservation.room) ?? reservation.room ?? "") : "");
  const [source, setSource] = useState(reservation?.bookingSource ?? "walk_in");
  const [requests, setRequests] = useState(reservation?.specialRequests ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [promo, setPromo] = useState(null);

  const nights = nightsBetween(checkIn, checkOut);
  const guestCount = Number(guests);
  const ready = Boolean(nights) && Number.isInteger(guestCount) && guestCount >= 1;

  const availability = useFetch(
    () =>
      ready
        ? reservationsApi.availability({ checkInDate: checkIn, checkOutDate: checkOut, guests: guestCount })
        : Promise.resolve(null),
    [ready, checkIn, checkOut, guestCount]
  );

  const rooms = useMemo(() => {
    const free = availability.data?.availableRooms ?? [];
    const list = [...free];
    if (editing && roomId && !list.some((room) => idOf(room) === roomId)) {
      const own = availability.data?.unavailableRooms?.find((item) => idOf(item.room) === roomId)?.room;
      if (own) list.unshift(own);
    }
    return list;
  }, [availability.data, editing, roomId]);

  const selectedRoom = rooms.find((room) => idOf(room) === roomId);
  const total = selectedRoom && nights ? selectedRoom.pricePerNight * nights : null;
  const livePromo = !editing && total !== null ? activePromo(promo, total, nights, mode === "existing" ? guestId : "") : null;
  const discount = livePromo ? livePromo.discount : 0;

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");

    if (mode === "existing" && !guestId) return setFormError("Choose a guest, or switch to “New guest”.");
    if (mode === "new") {
      if (newGuest.name.trim().length < 2) return setFormError("Guest name must contain at least 2 characters.");
      if (!newGuest.phone.trim()) return setFormError("Guest phone number is required.");
      if (newGuest.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newGuest.email.trim())) return setFormError("Please enter a valid email address.");
    }
    if (!checkIn || !checkOut) return setFormError("Please choose the check-in and check-out dates.");
    if (!nights) return setFormError("Check-out date must be after the check-in date.");
    if (!Number.isInteger(guestCount) || guestCount < 1) return setFormError("Number of guests must be at least 1.");
    if (!roomId) return setFormError("Please select a room.");
    if (selectedRoom && guestCount > selectedRoom.capacity) return setFormError(`Room ${selectedRoom.roomNumber} fits only ${selectedRoom.capacity} guest(s).`);

    setSaving(true);
    try {
      let guest = guestId;
      if (mode === "new") {
        const created = await guestsApi.create({
          name: newGuest.name.trim(),
          phone: newGuest.phone.trim(),
          ...(newGuest.email.trim() ? { email: newGuest.email.trim() } : {}),
        });
        guest = idOf(created.guest);
      }

      const payload = { guest, room: roomId, checkInDate: checkIn, checkOutDate: checkOut, numberOfGuests: guestCount, specialRequests: requests.trim() };
      const result = editing
        ? await reservationsApi.update(idOf(reservation), payload)
        : await reservationsApi.create({ ...payload, bookingSource: source, ...(livePromo ? { couponCode: livePromo.code } : {}) });

      toast.success(result.message || (editing ? "Reservation updated." : "Reservation created."));
      onSaved();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="xl"
      title={editing ? `Edit ${reservation.reservationNumber}` : "New reservation"}
      subtitle={editing ? "Only pending or confirmed reservations can be changed." : "Pick a guest, the dates and a free room."}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="reservation-form" loading={saving} leftIcon={<CalendarPlus size={16} />}>
            {editing ? "Save changes" : "Create reservation"}
          </Button>
        </>
      }
    >
      <form id="reservation-form" className={styles.form} onSubmit={submit} noValidate>
        <FormBanner>{formError}</FormBanner>

        <section>
          <h3 className={styles.step}>
            <span>1</span> Guest
          </h3>
          <GuestPicker
            guestId={guestId}
            onGuestId={setGuestId}
            newGuest={newGuest}
            onNewGuest={setNewGuest}
            mode={mode}
            onMode={setMode}
            current={editing && typeof reservation.guest === "object" ? reservation.guest : null}
          />
        </section>

        <section>
          <h3 className={styles.step}>
            <span>2</span> Dates and guests
          </h3>
          <FormGrid>
            <Field label="Check-in" type="date" required value={checkIn} min={editing ? undefined : today} onChange={(value) => { setCheckIn(value); setRoomId(""); }} />
            <Field label="Check-out" type="date" required value={checkOut} min={checkIn || today} onChange={(value) => { setCheckOut(value); setRoomId(""); }} />
            <Field label="Number of guests" type="number" required min={1} value={guests} onChange={(value) => { setGuests(value); setRoomId(""); }} />
            {!editing && <Field label="Booking source" type="select" value={source} onChange={setSource} options={SOURCE_OPTIONS} />}
          </FormGrid>
        </section>

        <section>
          <h3 className={styles.step}>
            <span>3</span> Room
            {nights ? <em>{nights} night{nights > 1 ? "s" : ""}</em> : null}
          </h3>

          {!ready ? (
            <p className={styles.hint}>Choose valid dates to see the rooms that are free.</p>
          ) : availability.loading ? (
            <p className={styles.hint}>
              <Spinner /> Checking availability…
            </p>
          ) : availability.error ? (
            <p className={styles.hint} data-error="true">
              {availability.error}
            </p>
          ) : rooms.length === 0 ? (
            <p className={styles.hint}>No room is free for these dates and this many guests. Try different dates.</p>
          ) : (
            <>
              <p className={styles.hint}>
                {availability.data?.summary?.available ?? rooms.length} room(s) free · {availability.data?.summary?.booked ?? 0} booked ·{" "}
                {availability.data?.summary?.outOfService ?? 0} out of service
              </p>
              <div className={styles.rooms} role="radiogroup" aria-label="Rooms">
                {rooms.map((room) => {
                  const id = idOf(room);
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={roomId === id}
                      className={styles.room}
                      data-active={roomId === id}
                      onClick={() => setRoomId(id)}
                    >
                      <span className={styles.roomIcon}>
                        <BedDouble size={18} strokeWidth={1.5} />
                      </span>
                      <strong>Room {room.roomNumber}</strong>
                      <small>
                        {room.roomType?.name ?? "Room"} · Floor {room.floor} · up to {room.capacity}
                      </small>
                      <b>{money(room.pricePerNight)}<i> / night</i></b>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        <Field label="Special requests (optional)" type="textarea" span="full" rows={2} value={requests} onChange={setRequests} placeholder="Late arrival, extra pillows, quiet floor…" />

        {total !== null && !editing && (
          <div style={{ gridColumn: "1 / -1" }}>
            <PromoField
              subtotal={total}
              nights={nights}
              guestId={mode === "existing" ? guestId : ""}
              applied={promo}
              onApply={setPromo}
            />
          </div>
        )}

        {total !== null && (
          <div className={styles.total}>
            <span>
              {money(selectedRoom.pricePerNight)} × {nights} night{nights > 1 ? "s" : ""}
              {discount > 0 ? ` − promo ${livePromo.code}` : ""}
            </span>
            <strong>{money(Math.max(0, total - discount))}</strong>
          </div>
        )}
      </form>
    </Modal>
  );
}

function DetailModal({ id, onClose, can, onConfirm, onEdit, onCancel }) {
  const { data, loading, error } = useFetch(() => reservationsApi.get(id), [id]);
  const r = data?.reservation;
  const editable = r && EDITABLE.includes(r.status);

  return (
    <Modal
      open
      size="lg"
      title={r ? r.reservationNumber : "Reservation"}
      subtitle="Full booking details"
      onClose={onClose}
      footer={
        <>
          {editable && can("reservations.manage") && (
            <>
              {r.status === "pending" && (
                <Button variant="secondary" leftIcon={<CheckCircle2 size={16} />} onClick={() => onConfirm(r)}>
                  Confirm
                </Button>
              )}
              <Button variant="secondary" leftIcon={<Pencil size={16} />} onClick={() => onEdit(r)}>
                Edit
              </Button>
              <Button variant="danger" leftIcon={<XCircle size={16} />} onClick={() => onCancel(r)}>
                Cancel booking
              </Button>
            </>
          )}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {loading ? (
        <p className={styles.hint}>
          <Spinner /> Loading…
        </p>
      ) : error ? (
        <p className={styles.hint} data-error="true">
          {error}
        </p>
      ) : (
        <DetailList
          rows={[
            ["Status", <Badge key="s" tone={statusTone(r.status)}>{titleCase(r.status)}</Badge>],
            ["Guest", r.guest?.name],
            ["Phone", r.guest?.phone],
            ["Email", r.guest?.email],
            ["Room", r.room ? `Room ${r.room.roomNumber} · Floor ${r.room.floor}` : "–"],
            ["Check-in", formatDate(r.checkInDate)],
            ["Check-out", formatDate(r.checkOutDate)],
            ["Nights", r.numberOfNights],
            ["Guests", r.numberOfGuests],
            ["Price per night", money(r.pricePerNight)],
            ["Total", money(r.totalAmount)],
            ["Payment", <Badge key="p" tone={statusTone(r.paymentStatus)}>{titleCase(r.paymentStatus)}</Badge>],
            ["Booked via", titleCase(r.bookingSource)],
            ["Special requests", r.specialRequests],
            ...(r.status === "cancelled"
              ? [["Cancelled on", formatDate(r.cancelledAt, true)], ["Cancellation fee", money(r.cancellationFee)]]
              : []),
            ["Created by", r.createdBy?.name],
            ["Created on", formatDate(r.createdAt, true)],
          ]}
        />
      )}
    </Modal>
  );
}

function CancelModal({ reservation, onClose, onDone, canWaive }) {
  const { data, loading, error } = useFetch(() => reservationsApi.terms(idOf(reservation)), [reservation]);
  const [waive, setWaive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const terms = data?.cancellation;

  const submit = async () => {
    setSaving(true);
    setFormError("");
    try {
      const result = await reservationsApi.cancel(idOf(reservation), canWaive && waive);
      toast.success(result.message || "Reservation cancelled.");
      if (result.refundDue > 0) toast(`Refund due to the guest: ${money(result.refundDue)}`, { icon: "💳" });
      onDone();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title={`Cancel ${reservation.reservationNumber}?`}
      subtitle="The guest is notified and the room becomes free again."
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Keep booking
          </Button>
          <Button variant="danger" loading={saving} disabled={loading || Boolean(error)} onClick={submit}>
            Cancel reservation
          </Button>
        </>
      }
    >
      <FormBanner>{formError}</FormBanner>
      {loading ? (
        <p className={styles.hint}>
          <Spinner /> Checking the cancellation policy…
        </p>
      ) : error ? (
        <p className={styles.hint} data-error="true">
          {error}
        </p>
      ) : (
        <div className={styles.terms}>
          <DetailList
            rows={[
              ["Hours before check-in", terms.hoursBeforeCheckIn],
              ["Free cancellation until", `${terms.freeCancellationHours} h before check-in`],
              ["Late cancellation", terms.isLateCancellation ? `Yes — ${terms.cancellationFeePercentage}% fee` : "No"],
              ["Cancellation fee", <strong key="fee">{money(waive ? 0 : terms.cancellationFee)}</strong>],
            ]}
          />
          {canWaive && terms.cancellationFee > 0 && (
            <label className={styles.check}>
              <input type="checkbox" checked={waive} onChange={(event) => setWaive(event.target.checked)} />
              <span>Waive the cancellation fee</span>
            </label>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function Reservations() {
  const { can } = usePermissions();
  const query = useListQuery({ status: "all", date: "" });
  const { status, date } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () =>
      reservationsApi.list({
        page: query.page,
        limit: LIMIT,
        status,
        search: query.debouncedSearch,
        checkInDate: date,
      }),
    [query.page, status, query.debouncedSearch, date]
  );

  const [detailId, setDetailId] = useState(null);
  const [formTarget, setFormTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const canManage = can("reservations.manage");

  const afterChange = () => {
    setFormTarget(null);
    setCancelTarget(null);
    setDetailId(null);
    refetch();
  };

  const runConfirm = async () => {
    if (!confirmTarget) return;
    setConfirming(true);
    try {
      const result = await reservationsApi.confirm(idOf(confirmTarget));
      toast.success(result.message || "Reservation confirmed.");
      setConfirmTarget(null);
      setDetailId(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  const columns = [
    {
      key: "number",
      label: "Reservation",
      render: (r) => (
        <div className={styles.cellStack}>
          <strong>{r.reservationNumber}</strong>
          <small>{titleCase(r.bookingSource)}</small>
        </div>
      ),
    },
    { key: "guest", label: "Guest", render: (r) => <Person name={r.guest?.name ?? "Guest"} sub={r.guest?.phone} /> },
    { key: "room", label: "Room", render: (r) => (r.room?.roomNumber ? `Room ${r.room.roomNumber}` : "–") },
    {
      key: "stay",
      label: "Stay",
      render: (r) => (
        <div className={styles.cellStack}>
          <span>
            {formatDate(r.checkInDate)} → {formatDate(r.checkOutDate)}
          </span>
          <small>
            {r.numberOfNights} night{r.numberOfNights > 1 ? "s" : ""} · {r.numberOfGuests} guest{r.numberOfGuests > 1 ? "s" : ""}
          </small>
        </div>
      ),
    },
    { key: "total", label: "Total", render: (r) => <strong>{money(r.totalAmount)}</strong> },
    { key: "payment", label: "Payment", render: (r) => <Badge tone={statusTone(r.paymentStatus)}>{titleCase(r.paymentStatus)}</Badge> },
    { key: "status", label: "Status", render: (r) => <Badge tone={statusTone(r.status)}>{titleCase(r.status)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Front office"
        title="Reservations"
        accent="desk"
        subtitle="Approve online bookings, create reservations for walk-in and phone guests, and handle changes or cancellations."
        actions={
          canManage && (
            <Button leftIcon={<CalendarPlus size={17} />} onClick={() => setFormTarget("new")}>
              New reservation
            </Button>
          )
        }
      />

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search reservation number" />
          <label className={styles.dateFilter}>
            <span>Check-in</span>
            <input type="date" value={date} onChange={(event) => query.setFilter("date")(event.target.value)} aria-label="Filter by check-in date" />
          </label>
          {date && (
            <button type="button" className={styles.clear} onClick={() => query.setFilter("date")("")}>
              Clear date
            </button>
          )}
          <Chips label="Status" options={STATUS_OPTIONS} value={status} onChange={query.setFilter("status")} />
        </Toolbar>

        <DataTable
          columns={columns}
          rows={data?.reservations ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(data)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={data?.totalReservations ?? 0}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle="No reservations found"
          emptyText="Try another status or date, or create a new reservation."
          actions={(r) => (
            <>
              <IconButton icon={Eye} label="View details" onClick={() => setDetailId(idOf(r))} />
              {canManage && r.status === "pending" && <IconButton icon={CheckCircle2} tone="ok" label="Confirm" onClick={() => setConfirmTarget(r)} />}
              {canManage && EDITABLE.includes(r.status) && <IconButton icon={Pencil} label="Edit" onClick={() => setFormTarget(r)} />}
              {canManage && EDITABLE.includes(r.status) && <IconButton icon={XCircle} tone="danger" label="Cancel" onClick={() => setCancelTarget(r)} />}
            </>
          )}
        />
      </Panel>

      {detailId && (
        <DetailModal
          id={detailId}
          can={can}
          onClose={() => setDetailId(null)}
          onConfirm={(r) => setConfirmTarget(r)}
          onEdit={(r) => {
            setDetailId(null);
            setFormTarget(r);
          }}
          onCancel={(r) => {
            setDetailId(null);
            setCancelTarget(r);
          }}
        />
      )}

      {formTarget && (
        <ReservationFormModal
          key={formTarget === "new" ? "new" : idOf(formTarget)}
          reservation={formTarget === "new" ? null : formTarget}
          onClose={() => setFormTarget(null)}
          onSaved={afterChange}
        />
      )}

      {cancelTarget && <CancelModal reservation={cancelTarget} canWaive={can("reservations.waive_fee")} onClose={() => setCancelTarget(null)} onDone={afterChange} />}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        variant="info"
        title="Confirm this reservation?"
        message={confirmTarget ? `${confirmTarget.reservationNumber} for ${confirmTarget.guest?.name ?? "the guest"} will be confirmed and a confirmation email is sent.` : ""}
        confirmText="Confirm booking"
        loading={confirming}
        onConfirm={runConfirm}
        onCancel={() => setConfirmTarget(null)}
      />
    </Page>
  );
}
