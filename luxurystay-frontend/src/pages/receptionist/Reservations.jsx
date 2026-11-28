
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, CalendarCheck, Check, Eye, LogIn, Pencil, Plus, Receipt, RefreshCw, X } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  Badge, Btn, Chips, Confirm, EmptyState, ErrorState, Facts, Field, FormGrid, Input, Modal, Notice, Page, PageHeader,
  Pager, Person, SearchBox, Select, Skeleton, Textarea,
} from "./DeskKit";
import {
  addDays, balanceOf, deskApi, freeRoomsFor, guestName, idOf, invoiceMap, matches, money, nightsBetween, norm, refId,
  refNumber, roomCapacity, roomLabel, roomPrice, roomTypeName, showDay, statusLabel, titleCase, todayYmd, toneOf, ymd,
} from "./receptionUtils";
import styles from "./Reservations.module.css";

const PAGE_SIZE = 10;

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "In house" },
  { value: "checked_out", label: "Departed" },
  { value: "cancelled", label: "Cancelled" },
];

const loadData = async () => {
  const [reservations, invoices, rooms] = await Promise.allSettled([
    deskApi.reservations(),
    deskApi.invoices(),
    deskApi.rooms(),
  ]);

  if (reservations.status === "rejected") throw reservations.reason;

  return {
    reservations: reservations.value,
    invoices: invoices.status === "fulfilled" ? invoices.value : [],
    rooms: rooms.status === "fulfilled" ? rooms.value : [],
  };
};

export default function Reservations() {
  const [params] = useSearchParams();
  const { data, loading, error, refetch } = useFetch(loadData, []);

  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [arrival, setArrival] = useState("");
  const [page, setPage] = useState(1);

  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busyId, setBusyId] = useState("");

  const reservations = useMemo(() => data?.reservations ?? [], [data]);
  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const invoices = useMemo(() => invoiceMap(data?.invoices ?? []), [data]);

  const filtered = useMemo(
    () =>
      reservations.filter((r) => {
        if (status !== "all" && norm(r.status) !== status) return false;
        if (arrival && ymd(r.checkInDate) !== arrival) return false;

        return matches(
          query,
          r.reservationNumber,
          r.guest?.name,
          r.guest?.phone,
          r.guest?.email,
          r.room?.roomNumber
        );
      }),
    [reservations, status, query, arrival]
  );

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const chips = STATUS_FILTERS.map((f) => ({
    ...f,
    count:
      f.value === "all"
        ? reservations.length
        : reservations.filter((r) => norm(r.status) === f.value).length,
  }));

  const confirm = async (reservation) => {
    setBusyId(idOf(reservation));

    try {
      const result = await deskApi.confirmReservation(idOf(reservation));

      toast.success(result?.message || "Reservation confirmed.");
      setViewing(null);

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
        <PageHeader eyebrow="Front desk" title="Reservations" />
        <ErrorState message={error} onRetry={() => refetch()} />
      </Page>
    );
  }

  const actionsFor = (r) => {
    const s = norm(r.status);
    const open = s === "pending" || s === "confirmed";

    const arrivalDue =
      s === "confirmed" &&
      ymd(r.checkInDate) <= todayYmd() &&
      ymd(r.checkOutDate) > todayYmd();

    return (
      <div className={styles.actions}>
        <button
          type="button"
          title="View details"
          aria-label="View details"
          onClick={() => setViewing(r)}
        >
          <Eye size={16} />
        </button>

        {s === "pending" && (
          <button
            type="button"
            title="Confirm"
            aria-label="Confirm"
            data-tone="ok"
            disabled={busyId === idOf(r)}
            onClick={() => confirm(r)}
          >
            <Check size={16} />
          </button>
        )}

        {arrivalDue && (
          <Link
            to={`/reception/check-in-out?reservation=${idOf(r)}`}
            title="Check in"
            aria-label="Check in"
            data-tone="gold"
          >
            <LogIn size={16} />
          </Link>
        )}

        {open && (
          <button
            type="button"
            title="Edit"
            aria-label="Edit"
            onClick={() => setEditing(r)}
          >
            <Pencil size={16} />
          </button>
        )}

        {open && (
          <button
            type="button"
            title="Cancel reservation"
            aria-label="Cancel reservation"
            data-tone="bad"
            onClick={() => setCancelling(r)}
          >
            <X size={16} />
          </button>
        )}
      </div>
    );
  };

  return (
    <Page>
      <PageHeader
        eyebrow="Front desk"
        title="Reservations"
        subtitle="Every booking in one place. Confirm, edit, cancel or send the guest to check-in."
        actions={
          <>
            <Btn
              variant="ghost"
              icon={RefreshCw}
              onClick={() => refetch()}
              loading={loading && Boolean(data)}
            >
              Refresh
            </Btn>

            <Link to="/reception/new-reservation" className={styles.newLink}>
              <Plus size={16} /> New reservation
            </Link>
          </>
        }
      />

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchBox
            value={query}
            onChange={(v) => {
              setQuery(v);
              setPage(1);
            }}
            placeholder="Search guest, phone, room or reservation number"
          />

          <label className={styles.dateFilter}>
            <span>Arriving on</span>

            <Input
              type="date"
              value={arrival}
              onChange={(e) => {
                setArrival(e.target.value);
                setPage(1);
              }}
            />

            {arrival && (
              <button
                type="button"
                onClick={() => setArrival("")}
                aria-label="Clear date"
              >
                <X size={14} />
              </button>
            )}
          </label>
        </div>

        <Chips
          options={chips}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          label="Reservation status"
        />

        {loading && !data ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title="No reservations found"
            text={
              reservations.length
                ? "Try a different filter or search."
                : "Bookings you create will appear here."
            }
            action={
              <Link to="/reception/new-reservation" className={styles.newLink}>
                <Plus size={16} /> New reservation
              </Link>
            }
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Reservation</th>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Stay</th>
                    <th>Billing</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>

                <tbody>
                  {rows.map((r) => {
                    const balance = balanceOf(r, invoices);

                    return (
                      <tr key={idOf(r)}>
                        <td data-label="Reservation">
                          <strong className={styles.ref}>{refNumber(r)}</strong>
                          <small>{titleCase(r.bookingSource ?? "admin")}</small>
                        </td>

                        <td data-label="Guest">
                          <Person name={guestName(r)} sub={r.guest?.phone} />
                        </td>

                        <td data-label="Room">
                          <strong>{roomLabel(r)}</strong>
                          <small>
                            {r.numberOfGuests} guest
                            {r.numberOfGuests === 1 ? "" : "s"}
                          </small>
                        </td>

                        <td data-label="Stay">
                          <strong>{showDay(r.checkInDate)}</strong>
                          <small>
                            to {showDay(r.checkOutDate)} · {r.numberOfNights} night
                            {r.numberOfNights === 1 ? "" : "s"}
                          </small>
                        </td>

                        <td data-label="Billing">
                          <strong>{money(balance.total)}</strong>
                          <small data-due={balance.due > 0 ? "true" : undefined}>
                            {balance.state === "cancelled"
                              ? "Invoice cancelled"
                              : balance.due > 0
                                ? `${money(balance.due)} due`
                                : "Settled"}
                          </small>
                        </td>

                        <td data-label="Status">
                          <Badge tone={toneOf(r.status)}>
                            {statusLabel(r.status)}
                          </Badge>
                        </td>

                        <td>{actionsFor(r)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pager
              page={current}
              pages={pages}
              total={filtered.length}
              onPage={setPage}
              noun="reservations"
            />
          </>
        )}
      </section>

      {viewing && (
        <DetailModal
          reservation={viewing}
          balance={balanceOf(viewing, invoices)}
          busy={busyId === idOf(viewing)}
          onClose={() => setViewing(null)}
          onConfirm={() => confirm(viewing)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
          onCancel={() => {
            setCancelling(viewing);
            setViewing(null);
          }}
        />
      )}

      {editing && (
        <EditModal
          reservation={editing}
          rooms={rooms}
          reservations={reservations}
          hasInvoice={
            Boolean(balanceOf(editing, invoices).invoice) &&
            balanceOf(editing, invoices).state !== "cancelled"
          }
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refetch();
          }}
        />
      )}

      {cancelling && (
        <CancelModal
          reservation={cancelling}
          onClose={() => setCancelling(null)}
          onDone={async () => {
            setCancelling(null);
            await refetch();
          }}
        />
      )}
    </Page>
  );
}

function DetailModal({
  reservation: r,
  balance,
  busy,
  onClose,
  onConfirm,
  onEdit,
  onCancel,
}) {
  const s = norm(r.status);
  const open = s === "pending" || s === "confirmed";

  return (
    <Modal
      open
      size="lg"
      title={refNumber(r)}
      subtitle={`${guestName(r)} · ${roomLabel(r)}`}
      onClose={onClose}
      footer={
        <>
          <Link
            to={`/reception/billing?q=${encodeURIComponent(refNumber(r))}`}
            className={styles.footLink}
          >
            <Receipt size={15} /> Billing
          </Link>

          {open && (
            <Btn variant="ghost" icon={Pencil} onClick={onEdit}>
              Edit
            </Btn>
          )}

          {open && (
            <Btn variant="danger" icon={X} onClick={onCancel}>
              Cancel reservation
            </Btn>
          )}

          {s === "pending" && (
            <Btn icon={Check} onClick={onConfirm} loading={busy}>
              Confirm
            </Btn>
          )}

          {s === "confirmed" && (
            <Link
              to={`/reception/check-in-out?reservation=${idOf(r)}`}
              className={styles.footGold}
            >
              <LogIn size={15} /> Check in
            </Link>
          )}
        </>
      }
    >
      <div className={styles.detailHead}>
        <Badge tone={toneOf(r.status)}>{statusLabel(r.status)}</Badge>

        <Badge tone={toneOf(r.paymentStatus ?? "unpaid")}>
          {`Payment: ${statusLabel(r.paymentStatus ?? "unpaid")}`}
        </Badge>
      </div>

      <Facts
        items={[
          ["Guest", guestName(r)],
          ["Phone", r.guest?.phone],
          ["Email", r.guest?.email],
          ["Room", roomLabel(r)],
          ["Check-in", showDay(r.checkInDate)],
          ["Check-out", showDay(r.checkOutDate)],
          ["Nights", r.numberOfNights],
          ["Guests", r.numberOfGuests],
          ["Rate per night", money(r.pricePerNight)],
          ["Room total", money(r.totalAmount)],
          ["Booked via", titleCase(r.bookingSource ?? "admin")],
          ["Booked by", r.createdBy?.name],
        ]}
      />

      {r.specialRequests && (
        <div className={styles.note}>
          <strong>Special requests</strong>
          <p>{r.specialRequests}</p>
        </div>
      )}

      <div className={styles.money}>
        <div>
          <span>Invoice total</span>
          <strong>{money(balance.total)}</strong>
        </div>

        <div>
          <span>Paid</span>
          <strong>{money(balance.paid)}</strong>
        </div>

        <div data-due={balance.due > 0 ? "true" : undefined}>
          <span>Balance</span>
          <strong>{money(balance.due)}</strong>
        </div>
      </div>

      {!balance.invoice && s !== "cancelled" && (
        <Notice tone="warn" icon={Receipt}>
          No invoice yet. Generate the bill from Billing.
        </Notice>
      )}

      {s === "cancelled" && (
        <Notice tone="bad" icon={AlertTriangle}>
          Cancelled {r.cancelledAt ? showDay(r.cancelledAt) : ""}
          {Number(r.cancellationFee) > 0
            ? ` · cancellation fee ${money(r.cancellationFee)}`
            : ""}
          .
        </Notice>
      )}
    </Modal>
  );
}

function EditModal({
  reservation: r,
  rooms,
  reservations,
  hasInvoice,
  onClose,
  onSaved,
}) {
  const today = todayYmd();
  const originalIn = ymd(r.checkInDate);
  const originalOut = ymd(r.checkOutDate);
  const originalRoom = refId(r.room);

  const [checkIn, setCheckIn] = useState(originalIn);
  const [checkOut, setCheckOut] = useState(originalOut);
  const [headcount, setHeadcount] = useState(String(r.numberOfGuests ?? 1));
  const [roomId, setRoomId] = useState(originalRoom);
  const [requests, setRequests] = useState(r.specialRequests ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const nights = nightsBetween(checkIn, checkOut);
  const guests = Math.max(1, Number(headcount) || 1);

  const options = useMemo(
    () =>
      freeRoomsFor({
        rooms,
        reservations,
        reservationId: idOf(r),
        checkIn: hasInvoice ? originalIn : checkIn,
        checkOut: hasInvoice ? originalOut : checkOut,
        guests,
        currentRoomId: originalRoom,
      }),
    [
      rooms,
      reservations,
      r,
      hasInvoice,
      originalIn,
      originalOut,
      checkIn,
      checkOut,
      guests,
      originalRoom,
    ]
  );

  const selectedRoomId = useMemo(() => {
    const selectedStillAvailable = options.some(
      (room) => idOf(room) === roomId
    );

    if (selectedStillAvailable) return roomId;

    const originalStillAvailable = options.some(
      (room) => idOf(room) === originalRoom
    );

    if (originalStillAvailable) return originalRoom;

    return "";
  }, [options, roomId, originalRoom]);

  const chosen = rooms.find(
    (room) => idOf(room) === selectedRoomId
  );

  const save = async () => {
    setError("");

    if (!selectedRoomId) {
      setError("Please select an available room.");
      return;
    }

    if (
      !hasInvoice &&
      (nights < 1 ||
        checkIn < (originalIn < today ? originalIn : today))
    ) {
      setError(
        nights < 1
          ? "Check-out must be after check-in."
          : "Check-in cannot be in the past."
      );
      return;
    }

    if (chosen && guests > roomCapacity(chosen)) {
      setError(
        `Room ${chosen.roomNumber} sleeps up to ${roomCapacity(chosen)} guests.`
      );
      return;
    }

    setSaving(true);

    try {
      if (hasInvoice) {
        if (selectedRoomId !== originalRoom) {
          await deskApi.assignRoom(idOf(r), selectedRoomId);
        }

        if (
          guests !== r.numberOfGuests ||
          requests !== (r.specialRequests ?? "")
        ) {
          await deskApi.updateReservation(idOf(r), {
            numberOfGuests: guests,
            specialRequests: requests,
          });
        }
      } else {
        await deskApi.updateReservation(idOf(r), {
          room: selectedRoomId,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          numberOfGuests: guests,
          specialRequests: requests,
        });
      }

      toast.success("Reservation updated.");
      await onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title={`Edit ${refNumber(r)}`}
      subtitle={`${guestName(r)} · currently ${roomLabel(r)}`}
      onClose={saving ? undefined : onClose}
      footer={
        <>
          <Btn
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            Close
          </Btn>

          <Btn
            onClick={save}
            loading={saving}
            icon={Check}
          >
            Save changes
          </Btn>
        </>
      }
    >
      {hasInvoice && (
        <Notice tone="warn">
          An invoice already exists, so the dates are locked. You can still
          change the guest count, the notes, or move the guest to a room with
          the same rate.
        </Notice>
      )}

      <FormGrid>
        <Field label="Check-in">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={checkIn}
              disabled={hasInvoice}
              onChange={(e) => {
                setCheckIn(e.target.value);

                if (checkOut <= e.target.value) {
                  setCheckOut(addDays(e.target.value, 1));
                }
              }}
            />
          )}
        </Field>

        <Field label="Check-out">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={checkOut}
              min={addDays(checkIn, 1)}
              disabled={hasInvoice}
              onChange={(e) => setCheckOut(e.target.value)}
            />
          )}
        </Field>

        <Field label="Guests">
          {(id) => (
            <Input
              id={id}
              type="number"
              min="1"
              max="20"
              value={headcount}
              onChange={(e) => setHeadcount(e.target.value)}
            />
          )}
        </Field>

        <Field
          label="Room"
          hint={
            chosen
              ? `${roomTypeName(chosen)} · sleeps ${roomCapacity(chosen)} · ${money(roomPrice(chosen))} per night`
              : undefined
          }
        >
          {(id) => (
            <Select
              id={id}
              value={selectedRoomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              {!options.length && (
                <option value="">No available rooms</option>
              )}

              {options.map((room) => (
                <option key={idOf(room)} value={idOf(room)}>
                  Room {room.roomNumber} · {roomTypeName(room)} ·{" "}
                  {money(roomPrice(room))}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Special requests" span="2">
          {(id) => (
            <Textarea
              id={id}
              value={requests}
              onChange={(e) => setRequests(e.target.value)}
              maxLength={500}
            />
          )}
        </Field>
      </FormGrid>

      {!hasInvoice && nights > 0 && chosen && (
        <p className={styles.recalc}>
          New room total:{" "}
          <strong>{money(roomPrice(chosen) * nights)}</strong> for{" "}
          {nights} night{nights === 1 ? "" : "s"}.
        </p>
      )}

      {error && (
        <Notice tone="bad" icon={AlertTriangle}>
          {error}
        </Notice>
      )}
    </Modal>
  );
}

function CancelModal({ reservation: r, onClose, onDone }) {
  const terms = useFetch(
    () => deskApi.cancellationTerms(idOf(r)),
    [idOf(r)]
  );

  const [busy, setBusy] = useState(false);
  const c = terms.data?.cancellation;

  const cancel = async () => {
    setBusy(true);

    try {
      const result = await deskApi.cancelReservation(idOf(r));

      toast.success(result?.message || "Reservation cancelled.");

      if (Number(result?.refundDue) > 0) {
        toast(
          `Refund due to the guest: ${money(result.refundDue)}.`,
          { icon: "↩" }
        );
      }

      await onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Confirm
      open
      title={`Cancel ${refNumber(r)}?`}
      text={`${guestName(r)} · ${roomLabel(r)} · ${showDay(r.checkInDate)} to ${showDay(r.checkOutDate)}. The room is released and the guest is notified.`}
      confirmLabel="Cancel reservation"
      cancelLabel="Keep it"
      busy={busy}
      onConfirm={cancel}
      onCancel={onClose}
    >
      {terms.loading ? (
        <Skeleton rows={1} />
      ) : c ? (
        c.cancellationFee > 0 ? (
          <Notice tone="warn" icon={AlertTriangle}>
            Late cancellation (
            {Math.max(0, Math.round(c.hoursBeforeCheckIn))} h before check-in,
            free until {c.freeCancellationHours} h). A fee of{" "}
            <strong>{money(c.cancellationFee)}</strong>{" "}
            ({c.cancellationFeePercentage}%) is added to the invoice. Only a
            manager can waive it.
          </Notice>
        ) : (
          <Notice tone="ok" icon={Check}>
            No cancellation fee applies.
          </Notice>
        )
      ) : terms.error ? (
        <Notice tone="bad">{terms.error}</Notice>
      ) : null}
    </Confirm>
  );
}
