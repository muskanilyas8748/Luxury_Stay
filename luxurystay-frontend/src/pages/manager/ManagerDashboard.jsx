import { Link } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  Bell,
  CalendarCheck,
  CalendarPlus,
  ConciergeBell,
  KeyRound,
  Receipt,
  Sparkles,
  Ticket,
  Star,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { managerApi, reportsApi, reservationsApi, staysApi } from "../../api/managerApi";
import AreaChart from "../../components/charts/AreaChart";
import DonutChart from "../../components/charts/DonutChart";
import GaugeCard from "../../components/charts/GaugeCard";
import { addDaysIso, errorText, formatDate, idOf, isoDay, money, statusTone, titleCase } from "./managerHelpers";
import { Badge, ErrorState, Page, PageHeader, Panel, StatCard, StatGrid, Stars } from "./managerUi";
import styles from "./ManagerDashboard.module.css";

const ACTIVITY_ICON = {
  reservation: CalendarCheck,
  payment: Wallet,
  housekeeping: Sparkles,
  maintenance: Wrench,
  service: ConciergeBell,
  feedback: Star,
};
const ROOM_ORDER = ["available", "occupied", "reserved", "cleaning", "maintenance"];

const settle = (promise) => promise.then((value) => ({ value }), (error) => ({ error }));

const loadDashboard = async () => {
  const today = isoDay();
  const [summary, trend, pending, complaints, inHouse, confirmed] = await Promise.all([
    settle(reportsApi.dashboard()),
    settle(managerApi.occupancy({ startDate: addDaysIso(today, -6), endDate: today })),
    settle(reservationsApi.list({ status: "pending", limit: 5 })),
    settle(managerApi.complaints({ limit: 4, unanswered: "true" })),
    settle(staysApi.list({ status: "checked_in", limit: 1 })),
    settle(reservationsApi.list({ status: "confirmed", limit: 1 })),
  ]);
  return { summary, trend, pending, complaints, inHouse, confirmed };
};

const QUICK = [
  { to: "/manager/reservations", icon: CalendarPlus, label: "New reservation", text: "Book a room for a guest" },
  { to: "/manager/check-in-out", icon: KeyRound, label: "Check-in / out", text: "Arrivals and departures" },
  { to: "/manager/housekeeping", icon: Sparkles, label: "Cleaning tasks", text: "Create and assign work" },
  { to: "/manager/billing", icon: Receipt, label: "Billing", text: "Invoices and payments" },
  { to: "/manager/coupons", icon: Ticket, label: "Promo codes", text: "Create and manage offers" },
];

export default function ManagerDashboard() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch(loadDashboard, []);
  const waiting = loading && !data;

  if (error && !data) {
    return (
      <Page>
        <ErrorState message={errorText(error)} onRetry={() => refetch()} />
      </Page>
    );
  }

  const d = data?.summary?.value?.dashboard;
  const days = data?.trend?.value?.days ?? [];
  const pending = data?.pending?.value?.reservations ?? [];
  const pendingTotal = data?.pending?.value?.totalReservations ?? 0;
  const complaints = data?.complaints?.value?.complaints ?? [];
  const activities = d?.recentActivities ?? [];
  const rooms = d?.rooms;
  const inHouse = data?.inHouse?.value?.totalStays;
  const confirmed = data?.confirmed?.value?.totalReservations;
  const show = (value) => (waiting || value === undefined ? "–" : value);

  return (
    <Page>
      <PageHeader
        eyebrow="Hotel operations"
        title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        accent="overview"
        subtitle="Today's hotel performance, bookings waiting for approval and the work your team has open."
      />

      {data?.summary?.error && <ErrorState message={errorText(data.summary.error)} onRetry={() => refetch()} />}

      <StatGrid>
        <StatCard index={0} icon={CalendarCheck} label="Active reservations" value={show(d?.reservations?.active)} hint={d ? `${d.reservations?.total ?? 0} in total` : undefined} />
        <StatCard index={1} icon={BedDouble} label="Occupancy" value={show(rooms?.occupancyRate)} tone="info" hint={rooms ? `${rooms.occupied} of ${rooms.total} rooms` : undefined} />
        <StatCard index={2} icon={KeyRound} label="Guests in house" value={show(inHouse)} tone="info" hint={confirmed !== undefined ? `${confirmed} arrivals confirmed` : undefined} />
        <StatCard index={3} icon={BedDouble} label="Rooms available" value={show(rooms?.available)} tone="ok" />
        <StatCard index={4} icon={Wallet} label="Revenue" value={waiting || !d ? "–" : money(d.revenue?.total)} hint="Completed payments" />
        <StatCard index={5} icon={Receipt} label="Unpaid invoices" value={show(d?.invoices?.pending)} tone={d?.invoices?.pending ? "warn" : "ok"} hint={d ? `${d.invoices?.total ?? 0} invoices in total` : undefined} />
        <StatCard index={6} icon={Sparkles} label="Cleaning tasks open" value={show(d?.operations?.pendingHousekeepingTasks)} tone={d?.operations?.pendingHousekeepingTasks ? "warn" : "ok"} />
        <StatCard index={7} icon={Wrench} label="Repairs open" value={show(d?.operations?.pendingMaintenanceRequests)} tone={d?.operations?.pendingMaintenanceRequests ? "warn" : "ok"} />
        <StatCard index={8} icon={Users} label="Active staff" value={show(d?.users?.activeStaff)} hint={d ? `${d.guests?.total ?? 0} guest profiles` : undefined} />
      </StatGrid>

      <nav className={styles.quick} aria-label="Quick actions">
        {QUICK.map(({ to, icon: Icon, label, text }, index) => (
          <Link key={to} to={to} className={styles.quickItem} style={{ "--i": index }}>
            <span>
              <Icon size={20} strokeWidth={1.5} />
            </span>
            <div>
              <strong>{label}</strong>
              <small>{text}</small>
            </div>
            <ArrowRight size={16} />
          </Link>
        ))}
      </nav>

      <div className={styles.cols}>
        <Panel
          title={`Waiting for approval${pendingTotal ? ` (${pendingTotal})` : ""}`}
          action={
            <Link to="/manager/reservations" className={styles.link}>
              View all
            </Link>
          }
        >
          {data?.pending?.error ? (
            <p className={styles.muted}>{errorText(data.pending.error)}</p>
          ) : pending.length === 0 ? (
            <p className={styles.muted}>{waiting ? "Loading…" : "No reservations are waiting for approval."}</p>
          ) : (
            <ul className={styles.list}>
              {pending.map((r) => (
                <li key={idOf(r)}>
                  <div>
                    <strong>{r.guest?.name ?? "Guest"}</strong>
                    <small>
                      {r.reservationNumber} · Room {r.room?.roomNumber ?? "–"} · {formatDate(r.checkInDate)} → {formatDate(r.checkOutDate)}
                    </small>
                  </div>
                  <div className={styles.listEnd}>
                    <strong>{money(r.totalAmount)}</strong>
                    <Badge tone={statusTone(r.status)}>{titleCase(r.status)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Room status"
          action={
            <Link to="/manager/rooms" className={styles.link}>
              Open rooms
            </Link>
          }
        >
          {!rooms ? (
            <p className={styles.muted}>{waiting ? "Loading…" : "Room data is not available."}</p>
          ) : (
            <ul className={styles.bars}>
              {ROOM_ORDER.map((status) => (
                <li key={status}>
                  <div>
                    <span>{titleCase(status)}</span>
                    <strong>{rooms[status] ?? 0}</strong>
                  </div>
                  <span className={styles.track}>
                    <i data-tone={statusTone(status)} style={{ "--w": `${rooms.total ? ((rooms[status] ?? 0) / rooms.total) * 100 : 0}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {days.length > 0 && (
        <AreaChart
          title="Occupancy – last 7 days"
          subtitle={`Average ${data.trend.value.summary?.averageOccupancyRate ?? 0}%`}
          badge="7 days"
          data={days.map((day) => ({ label: day.date.slice(5), value: Number.parseFloat(day.occupancyRate) || 0 }))}
          formatValue={(n) => `${n}%`}
          formatTick={(n) => `${n}%`}
        />
      )}

      {rooms && rooms.total > 0 && (
        <div className={styles.cols}>
          <DonutChart
            title="Room mix"
            subtitle="Every room by current status"
            centerLabel="Rooms"
            data={ROOM_ORDER.map((status) => ({ label: titleCase(status), key: status, value: rooms[status] ?? 0 }))}
          />
          <GaugeCard
            title="Today at a glance"
            subtitle="Occupancy and workload"
            items={[
              { label: "Occupancy", value: Number.parseFloat(rooms.occupancyRate) || 0, color: "#c9a27a" },
              { label: "Rooms available", value: rooms.available ?? 0, max: Math.max(rooms.total, 1), color: "#7fa88b" },
              { label: "Invoices paid", value: Math.max((d?.invoices?.total ?? 0) - (d?.invoices?.pending ?? 0), 0), max: Math.max(d?.invoices?.total ?? 0, 1), color: "#d9bf9c" },
            ]}
          />
        </div>
      )}

      <div className={styles.cols}>
        <Panel
          title="Complaints to answer"
          action={
            <Link to="/manager/feedback" className={styles.link}>
              Open feedback
            </Link>
          }
        >
          {data?.complaints?.error ? (
            <p className={styles.muted}>{errorText(data.complaints.error)}</p>
          ) : complaints.length === 0 ? (
            <p className={styles.muted}>{waiting ? "Loading…" : "No unanswered complaints. Great work!"}</p>
          ) : (
            <ul className={styles.list}>
              {complaints.map((item) => (
                <li key={idOf(item)}>
                  <div>
                    <strong>{item.guest?.name ?? "Guest"}</strong>
                    <small>{item.comment || item.title || titleCase(item.category)}</small>
                  </div>
                  <div className={styles.listEnd}>
                    <Stars value={item.rating} size={13} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent activity"
          action={
            <Link to="/manager/staff" className={styles.link}>
              Staff workload
            </Link>
          }
        >
          {activities.length === 0 ? (
            <p className={styles.muted}>{waiting ? "Loading…" : "Nothing has happened yet."}</p>
          ) : (
            <ul className={styles.feed}>
              {activities.map((item, i) => {
                const Icon = ACTIVITY_ICON[item.type] ?? Bell;
                return (
                  <li key={`${item.type}-${item.id ?? i}`}>
                    <span className={styles.feedIcon}>
                      <Icon size={16} strokeWidth={1.5} />
                    </span>
                    <div>
                      <p>{item.message}</p>
                      <small>
                        {titleCase(item.type)} · {formatDate(item.createdAt, true)}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </Page>
  );
}
