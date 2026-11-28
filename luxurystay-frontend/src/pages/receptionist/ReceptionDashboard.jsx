import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeftRight,
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
  CalendarPlus,
  Check,
  ConciergeBell,
  LogIn,
  LogOut,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { Badge, Btn, ErrorState, Page, Person, Skeleton, StatCard } from "./DeskKit";
import {
  deskApi,
  guestName,
  idOf,
  invoiceMap,
  isArrival,
  isDeparture,
  isInHouse,
  loadDesk,
  money,
  norm,
  refNumber,
  roomHolder,
  roomLabel,
  roomStatusSummary,
  ROOM_STATUS_ORDER,
  showDay,
  statusLabel,
  titleCase,
  toneOf,
  todayYmd,
} from "./receptionUtils";
import DonutChart from "../../components/charts/DonutChart";
import chartStyles from "../../components/charts/Charts.module.css";
import styles from "./ReceptionDashboard.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

const QUICK = [
  { to: "/reception/new-reservation", label: "New reservation", hint: "Walk-in or phone booking", icon: CalendarPlus },
  { to: "/reception/check-in-out", label: "Check-in / out", hint: "Arrivals, keys and departures", icon: ArrowLeftRight },
  { to: "/reception/reservations", label: "Reservations", hint: "Confirm, edit or cancel", icon: CalendarCheck },
  { to: "/reception/guests", label: "Guests", hint: "Profiles and stay history", icon: Users },
  { to: "/reception/services", label: "Service requests", hint: "Room service, laundry, spa", icon: ConciergeBell },
  { to: "/reception/billing", label: "Billing", hint: "Invoices and payments", icon: Receipt },
];

const CLOSED_SERVICE = ["completed", "cancelled"];

export default function ReceptionDashboard() {
  const { user } = useAuth() ?? {};
  const { data, loading, error, refetch } = useFetch(loadDesk, []);
  const [busyId, setBusyId] = useState("");

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = String(user?.name ?? "").split(" ")[0] || "there";
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const view = useMemo(() => {
    const reservations = data?.reservations ?? [];
    const rooms = data?.rooms ?? [];
    const invoices = data?.invoices ?? [];
    const services = data?.services ?? [];
    const day = todayYmd();
    const byReservation = invoiceMap(invoices);

    const liveInvoices = invoices.filter((invoice) => invoice.status !== "cancelled");
    const outstanding = liveInvoices.reduce((sum, invoice) => sum + (Number(invoice.dueAmount) || 0), 0);
    const unpaidInvoices = liveInvoices.filter((invoice) => Number(invoice.dueAmount) > 0).length;
    const inHouse = reservations.filter(isInHouse);
    const notInvoiced = inHouse.filter((r) => !byReservation.get(idOf(r))).length;

    const summary = roomStatusSummary(rooms, reservations, day);
    const roomStatus = ROOM_STATUS_ORDER.map((status) => [status, summary.counts[status] ?? 0]);
    const roomTiles = ROOM_STATUS_ORDER.map((status) => ({
      status,
      count: summary.counts[status] ?? 0,
      rooms: summary.list
        .filter((item) => item.status === status)
        .map((item) => ({ room: item.room, holder: roomHolder(item.room, reservations, day) })),
    }));

    return {
      rooms,
      roomStatus,
      roomTiles,
      roomCounts: summary.counts,
      arrivals: reservations.filter((r) => isArrival(r, day)),
      departures: reservations.filter((r) => isDeparture(r, day)),
      pending: reservations.filter((r) => norm(r.status) === "pending"),
      inHouse: inHouse.length,
      available: summary.counts.available ?? 0,
      outstanding,
      unpaidInvoices,
      notInvoiced,
      openServices: services.filter((s) => !CLOSED_SERVICE.includes(norm(s.status))),
    };
  }, [data]);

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

  if (error || data?.allFailed) {
    return (
      <Page>
        <ErrorState message={error || getErrorMessage(data?.firstError)} onRetry={() => refetch()} />
      </Page>
    );
  }

  const initial = loading && !data;

  const stats = [
    { icon: LogIn, label: "Arrivals today", value: view.arrivals.length, tone: "info", hint: "Waiting to check in" },
    { icon: LogOut, label: "Due out", value: view.departures.length, tone: "warn", hint: "Departing today or overdue" },
    { icon: Users, label: "Guests in house", value: view.inHouse, tone: "ok", hint: view.notInvoiced ? `${view.notInvoiced} not invoiced yet` : "All invoiced" },
    { icon: BedDouble, label: "Rooms available", value: view.available, tone: "gold", hint: `${view.roomCounts.reserved ?? 0} booked · ${view.rooms.length} in total` },
    {
      icon: Wallet,
      label: "Outstanding",
      value: money(view.outstanding),
      tone: view.outstanding ? "bad" : "ok",
      hint: `${view.unpaidInvoices} invoice(s) unpaid`,
    },
  ];

  const stayRow = (r, action) => (
    <li key={idOf(r)}>
      <Person name={guestName(r)} sub={`${roomLabel(r)} · ${showDay(r.checkInDate)} → ${showDay(r.checkOutDate)}`} />
      <div className={styles.rowEnd}>
        <Badge tone={toneOf(r.status)}>{statusLabel(r.status)}</Badge>
        {action}
      </div>
    </li>
  );

  const list = (rows, empty, action) =>
    rows.length === 0 ? (
      <p className={styles.muted}>{empty}</p>
    ) : (
      <ul className={styles.list}>{rows.slice(0, 6).map((r) => stayRow(r, action?.(r)))}</ul>
    );

  return (
    <Page>
      <Masthead
        eyebrow={today}
        title={`${greeting},`}
        accent={`${firstName}.`}
        subtitle="Your front desk at a glance: who is arriving, who is leaving, what is unpaid and what guests are asking for."
        actions={
          <>
          <Link to="/reception/new-reservation" className={styles.primary}>
            <CalendarPlus size={16} /> New reservation
          </Link>
          <Link to="/reception/check-in-out" className={styles.secondary}>
            <ArrowLeftRight size={16} /> Check-in / out
          </Link>
          </>
        }
      />

      {data?.failed > 0 && !loading && (
        <p className={styles.warning}>Some information could not be loaded, so a few cards may show zero.</p>
      )}

      <div className={styles.stats}>
        {stats.map((stat, i) => (
          <StatCard key={stat.label} index={i} {...stat} value={initial ? "–" : stat.value} />
        ))}
      </div>

      {initial ? (
        <Skeleton rows={4} />
      ) : (
        <>
          <div className={styles.cols}>
            <section className={styles.panel}>
              <header>
                <h2>Arriving today</h2>
                <Link to="/reception/check-in-out">
                  Check in <ArrowUpRight size={14} />
                </Link>
              </header>
              {list(view.arrivals, "No arrivals waiting.", (r) =>
                norm(r.status) === "pending" ? (
                  <Btn size="sm" variant="soft" icon={Check} loading={busyId === idOf(r)} onClick={() => confirm(r)}>
                    Confirm
                  </Btn>
                ) : (
                  <Link className={styles.rowLink} to={`/reception/check-in-out?reservation=${idOf(r)}`}>
                    Check in
                  </Link>
                )
              )}
            </section>

            <section className={styles.panel}>
              <header>
                <h2>Leaving today</h2>
                <Link to="/reception/check-in-out?tab=inhouse">
                  Check out <ArrowUpRight size={14} />
                </Link>
              </header>
              {list(view.departures, "No guests due out.", (r) => (
                <Link className={styles.rowLink} to={`/reception/check-in-out?tab=inhouse&q=${encodeURIComponent(refNumber(r))}`}>
                  Check out
                </Link>
              ))}
            </section>
          </div>

          <div className={styles.cols}>
            <section className={styles.panel}>
              <header>
                <h2>Waiting for confirmation</h2>
                <Link to="/reception/reservations">
                  All reservations <ArrowUpRight size={14} />
                </Link>
              </header>
              {list(view.pending, "Nothing is waiting for confirmation.", (r) => (
                <Btn size="sm" variant="soft" icon={Check} loading={busyId === idOf(r)} onClick={() => confirm(r)}>
                  Confirm
                </Btn>
              ))}
            </section>

            <section className={styles.panel}>
              <header>
                <h2>Open service requests</h2>
                <Link to="/reception/services">
                  Open <ArrowUpRight size={14} />
                </Link>
              </header>
              {view.openServices.length === 0 ? (
                <p className={styles.muted}>No open requests.</p>
              ) : (
                <ul className={styles.list}>
                  {view.openServices.slice(0, 6).map((s) => (
                    <li key={idOf(s)}>
                      <Person name={s.guest?.name ?? "Guest"} sub={`${titleCase(s.serviceType)}${s.room?.roomNumber ? ` · Room ${s.room.roomNumber}` : ""}`} />
                      <div className={styles.rowEnd}>
                        <Badge tone={toneOf(s.status)}>{statusLabel(s.status)}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className={`${styles.panel} ${styles.roomPanel}`}>
            <header>
              <h2>Room status · today</h2>
              <Link to="/reception/rooms">
                Room board <ArrowUpRight size={14} />
              </Link>
            </header>
            {view.rooms.length === 0 ? (
              <p className={styles.muted}>No rooms to show.</p>
            ) : (
              <div className={styles.roomStatus}>
                <DonutChart
                  className={chartStyles.bare}
                  size={190}
                  centerLabel="Rooms"
                  data={view.roomStatus.map(([status, count]) => ({ label: titleCase(status), key: status, value: count }))}
                />
                <ul className={styles.tiles}>
                  {view.roomTiles.map(({ status, count, rooms: list }) => (
                    <li key={status} className={styles.tile} data-tone={toneOf(status)} data-empty={count === 0}>
                      <div className={styles.tileHead}>
                        <span>{statusLabel(status)}</span>
                        <strong>{count}</strong>
                      </div>
                      <span className={styles.track}>
                        <i style={{ "--w": `${view.rooms.length ? Math.round((count / view.rooms.length) * 100) : 0}%` }} data-tone={toneOf(status)} />
                      </span>
                      {count > 0 && (
                        <div className={styles.chips}>
                          {list.slice(0, 14).map(({ room, holder }) => (
                            <Link
                              key={idOf(room)}
                              to="/reception/rooms"
                              title={holder ? `${guestName(holder)} · ${showDay(holder.checkInDate)} → ${showDay(holder.checkOutDate)}` : `Room ${room.roomNumber}`}
                            >
                              {room.roomNumber}
                            </Link>
                          ))}
                          {list.length > 14 && <em>+{list.length - 14}</em>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

            <section className={styles.panel}>
              <header>
                <h2>Quick access</h2>
              </header>
              <ul className={styles.quick}>
                {QUICK.map(({ to, label, hint, icon: Icon }) => (
                  <li key={to}>
                    <Link to={to}>
                      <span>
                        <Icon size={18} strokeWidth={1.5} />
                      </span>
                      <div>
                        <strong>{label}</strong>
                        <small>{hint}</small>
                      </div>
                      <ArrowUpRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
        </>
      )}
    </Page>
  );
}