import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BedDouble, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Percent, TrendingUp, Users } from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { calendarApi } from "../../api/extrasApi";
import { formatCurrency, formatDate } from "../../utils/formatters";
import {
  Chips, EmptyState, ErrorState, Page, Pill, SearchBox, SelectBox, SkeletonRows, Stat,
  StatGrid, Toolbar, addDaysIso, dayParts, isoDay, titleCase,
} from "./ExtrasKit";
import kit from "./Extras.module.css";
import styles from "./Calendar.module.css";

const SPANS = [
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

const STATUS_LABEL = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Checked in",
  checked_out: "Checked out",
};

const localKey = (value) => isoDay(new Date(value));

const placeBar = (reservation, days) => {
  const inKey = localKey(reservation.checkInDate);
  const outKey = localKey(reservation.checkOutDate);
  const start = inKey <= days[0] ? 0 : days.indexOf(inKey);
  const end = outKey > days[days.length - 1] ? days.length : days.indexOf(outKey);
  if (start < 0 || end <= start) return null;
  return { start, end, clippedStart: inKey < days[0], clippedEnd: outKey > days[days.length - 1] };
};

const heat = (percent) => (percent >= 85 ? "hot" : percent >= 55 ? "warm" : percent > 0 ? "mild" : "cool");

export default function OccupancyCalendar() {
  const { user } = useAuth();
  const [from, setFrom] = useState(() => isoDay());
  const [span, setSpan] = useState("14");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [selected, setSelected] = useState(null);

  const { data, loading, error, refetch } = useFetch(() => calendarApi.get({ from, days: span }), [from, span]);

  const days = useMemo(() => data?.days ?? [], [data]);
  const rooms = data?.rooms;
  const today = data?.today ?? isoDay();
  const n = Number(span);

  const types = useMemo(() => {
    const names = [...new Set((rooms ?? []).map((r) => r.roomType?.name).filter(Boolean))].sort();
    return [{ value: "all", label: "All room types" }, ...names.map((name) => ({ value: name, label: name }))];
  }, [rooms]);

  const byRoom = useMemo(() => {
    const map = new Map();
    (data?.reservations ?? []).forEach((r) => {
      const key = String(r.room);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    });
    return map;
  }, [data]);

  const q = search.trim().toLowerCase();

  const visibleRooms = useMemo(
    () =>
      (rooms ?? []).filter((room) => {
        if (type !== "all" && room.roomType?.name !== type) return false;
        if (!q) return true;
        if (String(room.roomNumber).toLowerCase().includes(q)) return true;
        return (byRoom.get(String(room._id)) ?? []).some(
          (r) => r.guest?.name?.toLowerCase().includes(q) || r.reservationNumber?.toLowerCase().includes(q)
        );
      }),
    [rooms, type, q, byRoom]
  );

  const shift = (direction) => setFrom(addDaysIso(from, direction * n));
  const summary = data?.summary;

  const newReservationPath = user?.role === "receptionist" ? "/reception/new-reservation" : null;
  const fromParts = days.length ? dayParts(days[0]) : null;
  const toParts = days.length ? dayParts(days[days.length - 1]) : null;

  return (
    <Page>
      <Masthead
        title="Occupancy"
        accent="calendar"
        icon={CalendarDays}
        subtitle="See every room and every booking on one timeline. Spot gaps, busy days and who is staying where."
        actions={
          newReservationPath ? (
            <Link to={newReservationPath}>
              <Button size="sm" leftIcon={<CalendarPlus size={15} />}>New reservation</Button>
            </Link>
          ) : null
        }
      />

      <StatGrid>
        <Stat icon={BedDouble} label="Active rooms" value={summary?.totalRooms ?? 0} index={0} />
        <Stat icon={Percent} label="Average occupancy" value={summary?.averageOccupancy ?? 0} suffix="%" tone="info" index={1} hint="Across the visible period" />
        <Stat icon={TrendingUp} label="Peak day" value={summary?.peakOccupancy ?? 0} suffix="%" tone="warn" index={2} />
        <Stat icon={Users} label="Bookings in range" value={summary?.bookings ?? 0} tone="ok" index={3} />
      </StatGrid>

      <section className={kit.panel}>
        <div className={styles.bar}>
          <div className={styles.nav}>
            <button type="button" className={kit.iconBtn} aria-label="Earlier" onClick={() => shift(-1)}><ChevronLeft size={17} /></button>
            <strong>{fromParts && `${fromParts.day} ${fromParts.month} – ${toParts.day} ${toParts.month}`}</strong>
            <button type="button" className={kit.iconBtn} aria-label="Later" onClick={() => shift(1)}><ChevronRight size={17} /></button>
            <Button variant="ghost" size="sm" onClick={() => setFrom(isoDay())}>Today</Button>
            <input type="date" className={styles.date} value={from} aria-label="Jump to date" onChange={(e) => e.target.value && setFrom(e.target.value)} />
          </div>
          <Chips label="Range" value={span} onChange={setSpan} options={SPANS} />
        </div>

        <div className={styles.bar}>
          <Toolbar>
            <SearchBox value={search} onChange={setSearch} placeholder="Room number, guest or booking no…" />
            <SelectBox label="Room type" value={type} onChange={setType} options={types} />
          </Toolbar>
          <div className={styles.legend}>
            {Object.entries(STATUS_LABEL).map(([key, label]) => (
              <span key={key} data-status={key}><i /> {label}</span>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <SkeletonRows rows={8} />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : visibleRooms.length === 0 ? (
          <EmptyState icon={BedDouble} title="No rooms match" text="Change the search or room type filter." />
        ) : (
          <div className={styles.scroll}>
            <div className={styles.board} style={{ "--n": n }}>
              <div className={`${styles.row} ${styles.head}`}>
                <div className={styles.label}>Room</div>
                <div className={styles.cells}>
                  {days.map((d) => {
                    const p = dayParts(d);
                    return (
                      <div key={d} className={styles.dayHead} data-today={d === today} data-weekend={["Sat", "Sun"].includes(p.weekday)}>
                        <small>{p.weekday}</small>
                        <b>{p.day}</b>
                        <small>{p.month}</small>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={`${styles.row} ${styles.occ}`}>
                <div className={styles.label}><strong>Occupancy</strong><small>Rooms in use</small></div>
                <div className={styles.cells}>
                  {(data?.occupancy ?? []).map((o) => (
                    <div key={o.date} className={styles.occCell} data-heat={heat(o.percent)} title={`${o.occupied} of ${o.total} rooms`}>
                      <b>{o.percent}%</b>
                      <i style={{ "--p": `${o.percent}%` }} />
                    </div>
                  ))}
                </div>
              </div>

              {visibleRooms.map((room, index) => {
                const bars = (byRoom.get(String(room._id)) ?? []).map((r) => ({ r, pos: placeBar(r, days) })).filter((b) => b.pos);
                return (
                  <div key={room._id} className={styles.row} style={{ "--i": Math.min(index, 20) }}>
                    <div className={styles.label}>
                      <strong>Room {room.roomNumber}</strong>
                      <small>{room.roomType?.name || "Room"} · Floor {room.floor}</small>
                    </div>
                    <div className={styles.cells}>
                      {days.map((d, col) => (
                        <span key={d} className={styles.slot} data-today={d === today} style={{ gridColumn: col + 1, gridRow: 1 }} />
                      ))}
                      {bars.map(({ r, pos }) => (
                        <button
                          key={r._id}
                          type="button"
                          className={styles.booking}
                          data-status={r.status}
                          data-cs={pos.clippedStart}
                          data-ce={pos.clippedEnd}
                          style={{ gridColumn: `${pos.start + 1} / ${pos.end + 1}`, gridRow: 1 }}
                          onClick={() => setSelected({ reservation: r, room })}
                          title={`${r.guest?.name || "Guest"} · ${r.reservationNumber}`}
                        >
                          <b>{r.guest?.name || "Guest"}</b>
                          <small>{r.reservationNumber}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        size="md"
        title={selected?.reservation.guest?.name || "Reservation"}
        subtitle={selected?.reservation.reservationNumber}
        onClose={() => setSelected(null)}
        footer={<Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>}
      >
        {selected && (
          <dl className={styles.details}>
            <div><dt>Room</dt><dd>Room {selected.room.roomNumber} · {selected.room.roomType?.name}</dd></div>
            <div><dt>Check-in</dt><dd>{formatDate(selected.reservation.checkInDate)}</dd></div>
            <div><dt>Check-out</dt><dd>{formatDate(selected.reservation.checkOutDate)}</dd></div>
            <div><dt>Guests</dt><dd>{selected.reservation.numberOfGuests}</dd></div>
            <div><dt>Status</dt><dd><Pill tone={{ confirmed: "ok", checked_in: "info", pending: "warn" }[selected.reservation.status] || "muted"}>{STATUS_LABEL[selected.reservation.status] || titleCase(selected.reservation.status)}</Pill></dd></div>
            <div><dt>Payment</dt><dd><Pill tone={selected.reservation.paymentStatus === "paid" ? "ok" : "warn"}>{titleCase(selected.reservation.paymentStatus)}</Pill></dd></div>
            <div><dt>Total</dt><dd>{formatCurrency(selected.reservation.totalAmount)}</dd></div>
            {selected.reservation.guest?.phone && <div><dt>Phone</dt><dd>{selected.reservation.guest.phone}</dd></div>}
          </dl>
        )}
      </Modal>
    </Page>
  );
}
