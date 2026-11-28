import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowUpRight,
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  ConciergeBell,
  CreditCard,
  Fingerprint,
  Info,
  Layers,
  LayoutDashboard,
  Megaphone,
  MessageSquareHeart,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
  Wallet,
  Wrench,
  Zap,
} from "lucide-react";

import Logo from "../../components/common/Logo/Logo";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";

import {
  feedbackApi,
  reportsApi,
  usersApi,
} from "../../api/adminPanelApi";

import {
  formatDate,
  idOf,
  money,
  titleCase,
} from "../../components/admin/adminUtils";

import AreaChart from "../../components/charts/AreaChart";
import DonutChart from "../../components/charts/DonutChart";
import GaugeCard from "../../components/charts/GaugeCard";
import RankBars from "../../components/charts/RankBars";
import { errorText } from "./adminHelpers";
import AdminOperations from "./AdminOperations";
import styles from "./AdminDashboard.module.css";

const useLiveClock = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let raf = 0;
    let last = 0;

    const tick = (ts) => {
      if (ts - last >= 250) {
        last = ts;
        setNow(new Date());
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pad = (n) => String(n).padStart(2, "0");

  return {
    hours: pad(now.getHours()),
    minutes: pad(now.getMinutes()),
    seconds: pad(now.getSeconds()),
    dateLabel: now.toLocaleDateString(undefined, {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
};

const QUICK = [
  { to: "/admin/reservations", label: "Reservations", sub: "Bookings & arrivals", icon: CalendarCheck },
  { to: "/admin/maintenance", label: "Maintenance", sub: "Repairs & technicians", icon: Wrench },
  { to: "/admin/housekeeping", label: "Housekeeping", sub: "Cleaning tasks", icon: Sparkles },
  { to: "/admin/billing", label: "Billing", sub: "Invoices & payments", icon: CreditCard },
  { to: "/admin/users", label: "Users", sub: "People & access", icon: Users },
  { to: "/admin/rooms", label: "Rooms", sub: "Property inventory", icon: BedDouble },
  { to: "/admin/room-types", label: "Room types", sub: "Accommodation", icon: Layers },
  { to: "/admin/services", label: "Services", sub: "Guest experience", icon: ConciergeBell },
  { to: "/admin/feedback", label: "Feedback", sub: "Guest reviews", icon: MessageSquareHeart },
  { to: "/admin/about", label: "About page", sub: "Brand identity", icon: Info },
  { to: "/admin/broadcast", label: "Broadcast", sub: "Announcements", icon: Megaphone },
  { to: "/admin/reports", label: "Reports", sub: "Business insights", icon: BarChart3 },
  { to: "/admin/settings", label: "Settings", sub: "System controls", icon: Settings },
];

const ACTIVITY_ICON = {
  reservation: CalendarCheck,
  payment: CreditCard,
  housekeeping: Sparkles,
  maintenance: Wrench,
  feedback: MessageSquareHeart,
};

const ROOM_ROWS = [
  ["available", "Available"],
  ["occupied", "Occupied"],
  ["reserved", "Reserved"],
  ["cleaning", "Cleaning"],
  ["maintenance", "Maintenance"],
];

const MAX_DOTS = 160;

const timeAgo = (value) => {
  const time = new Date(value ?? 0).getTime();
  if (!Number.isFinite(time) || time <= 0) return "";
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : formatDate(value);
};

const initials = (name) =>
  String(name ?? "?")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const load = async () => {
  const [dashboard, pending, latestUsers, revenue] = await Promise.allSettled([
    reportsApi.dashboard(),
    feedbackApi.list({ status: "pending", limit: 1 }),
    usersApi.list({ limit: 5 }),
    reportsApi.revenue(new Date().getFullYear()),
  ]);

  if (dashboard.status === "rejected") {
    throw dashboard.reason;
  }

  return {
    dashboard: dashboard.value?.dashboard ?? {},
    pendingReviews:
      pending.status === "fulfilled"
        ? pending.value?.totalFeedbacks ?? 0
        : null,
    latestUsers:
      latestUsers.status === "fulfilled"
        ? latestUsers.value?.users ?? []
        : [],
    revenue: revenue.status === "fulfilled" ? revenue.value ?? null : null,
  };
};

const buildRoomMap = (rooms) => {
  const total = Math.max(0, Number(rooms.total) || 0);

  if (!total) {
    return { cells: [], per: 1 };
  }

  const entries = ROOM_ROWS.map(([key, label]) => ({
    key,
    label,
    count: Math.max(0, Number(rooms[key]) || 0),
  }));

  const counted = entries.reduce((sum, item) => sum + item.count, 0);
  const target = Math.min(total, MAX_DOTS);
  const per = Math.ceil(total / target);
  const cells = [];

  entries.forEach((item) => {
    const amount = Math.min(
      Math.round(item.count / per),
      target - cells.length
    );

    for (let i = 0; i < amount; i += 1) {
      cells.push({ key: item.key, label: item.label });
    }
  });

  const rest = Math.max(0, total - counted);

  for (
    let i = 0;
    i < Math.min(Math.round(rest / per), target - cells.length);
    i += 1
  ) {
    cells.push({ key: "other", label: "Other" });
  }

  return { cells, per };
};

function Panel({
  title,
  note,
  to,
  linkLabel = "Explore",
  children,
  className = "",
  number,
}) {
  return (
    <section className={`${styles.panel} ${className}`}>
      <header className={styles.panelHead}>
        <div className={styles.panelTitleGroup}>
          {number && <span className={styles.panelNumber}>{number}</span>}
          <div>
            <h2>{title}</h2>
            {note && <p>{note}</p>}
          </div>
        </div>
        {to && (
          <Link to={to} className={styles.panelLink}>
            {linkLabel}
            <ArrowUpRight size={15} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function StatCard({ icon: Icon, label, value, note, index, accent }) {
  return (
    <article
      className={styles.statCard}
      data-accent={accent}
      style={{ "--delay": `${index * 90}ms` }}
    >
      <div className={styles.statCardTop}>
        <span className={styles.statIcon}>
          <Icon size={21} strokeWidth={1.65} />
        </span>
        <span className={styles.statIndex}>0{index + 1}</span>
        <span className={styles.statCorner}>
          <ArrowUpRight size={17} />
        </span>
      </div>
      <div className={styles.statCardBody}>
        <span className={styles.statLabel}>{label}</span>
        <strong className={styles.statValue}>{value}</strong>
        <span className={styles.statNote}>
          <span className={styles.statNoteDot} />
          {note}
        </span>
      </div>
      <span className={styles.statDecoration} />
      <span className={styles.statBottomLine} />
      <span className={styles.statShine} aria-hidden="true" />
    </article>
  );
}

function EmptyState({
  icon: Icon = Activity,
  title,
  description,
  to,
  action,
}) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon}>
        <Icon size={25} strokeWidth={1.5} />
      </span>
      <strong>{title}</strong>
      <p>{description}</p>
      {to && (
        <Link to={to} className={styles.emptyAction}>
          {action}
          <ArrowUpRight size={15} />
        </Link>
      )}
    </div>
  );
}

function LiveClock() {
  const { hours, minutes, seconds } = useLiveClock();

  return (
    <div className={styles.liveClock} role="timer" aria-live="polite">
      <span className={styles.liveClockDot} />
      <div className={styles.liveClockTime}>
        <span>{hours}</span>
        <i className={styles.clockColon}>:</i>
        <span>{minutes}</span>
        <i className={styles.clockColon}>:</i>
        <span className={styles.clockSeconds}>{seconds}</span>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth() ?? {};

  const { data, loading, error, refetch } = useFetch(load, []);

  const displayName =
    String(user?.name ?? "").trim().split(/\s+/)[0] || "Admin";

  const userRole = titleCase(user?.role ?? "administrator");

  if (error && !data) {
    return (
      <div className={styles.page}>
        <section className={styles.errorBox} role="alert">
          <div className={styles.errorLogo}>
            <Logo />
          </div>
          <span className={styles.eyebrow}>CONNECTION INTERRUPTED</span>
          <h2>Something needs attention</h2>
          <p>{errorText(error)}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className={styles.retryButton}
          >
            <RefreshCw size={16} />
            Reconnect dashboard
          </button>
        </section>
      </div>
    );
  }

  const d = data?.dashboard ?? {};
  const rooms = d.rooms ?? {};
  const waiting = loading && !data;

  const show = (value) => (waiting ? "–" : value ?? 0);

  const roomTotal = Number(rooms.total) || 0;

  const occupancy = Math.max(
    0,
    Math.min(
      100,
      parseFloat(String(rooms.occupancyRate ?? "0").replace("%", "")) || 0
    )
  );

  const { cells, per } = buildRoomMap(rooms);

  const monthlyRevenue = (data?.revenue?.monthlyRevenue ?? []).map((m, i) => ({
    label: MONTHS_SHORT[i] ?? String(m.month).slice(0, 3),
    value: Number(m.revenue) || 0,
  }));
  const revenueTotal = monthlyRevenue.reduce((sum, m) => sum + m.value, 0);
  const bestMonth = monthlyRevenue.reduce((best, m) => (m.value > (best?.value ?? -1) ? m : best), null);
  const roomDonut = ROOM_ROWS.map(([key, label]) => ({ key, label, value: Number(rooms[key]) || 0 }));
  const reservationTotal = Number(d.reservations?.total) || 0;
  const reservationActive = Number(d.reservations?.active) || 0;
  const invoiceTotal = Number(d.invoices?.total) || 0;
  const invoicePaid = Math.max(0, invoiceTotal - (Number(d.invoices?.pending) || 0));
  const workload = [
    { label: "Unpaid invoices", value: Number(d.invoices?.pending) || 0, color: "#c9a27a" },
    { label: "Reviews to moderate", value: Number(data?.pendingReviews) || 0, color: "#d9bf9c" },
    { label: "Open cleaning tasks", value: Number(d.operations?.pendingHousekeepingTasks) || 0, color: "#e3d0c4" },
    { label: "Open maintenance", value: Number(d.operations?.pendingMaintenanceRequests) || 0, color: "#c0615f" },
  ];

  const activities = d.recentActivities ?? [];
  const latestUsers = data?.latestUsers ?? [];

  const stats = [
    {
      icon: Wallet,
      label: "Revenue collected",
      value: waiting ? "–" : money(d.revenue?.total ?? 0),
      note: "Completed payments",
      accent: "gold",
    },
    {
      icon: BedDouble,
      label: "Total rooms",
      value: show(rooms.total),
      note: `${rooms.available ?? 0} available`,
      accent: "green",
    },
    {
      icon: CalendarCheck,
      label: "Active reservations",
      value: show(d.reservations?.active),
      note: `${d.reservations?.total ?? 0} total reservations`,
      accent: "purple",
    },
    {
      icon: Users,
      label: "Registered users",
      value: show(d.users?.total),
      note: `${d.users?.staff ?? 0} staff members`,
      accent: "rose",
    },
  ];

  const ledger = [
    {
      icon: Users,
      label: "Total users",
      value: show(d.users?.total),
      hint: `${d.users?.staff ?? 0} staff · ${d.guests?.total ?? 0} guest profiles`,
      accent: "rose",
    },
    {
      icon: BedDouble,
      label: "Total rooms",
      value: show(rooms.total),
      hint: `${rooms.available ?? 0} available · ${rooms.occupancyRate ?? "0%"} occupied`,
      accent: "green",
    },
    {
      icon: CalendarCheck,
      label: "Active reservations",
      value: show(d.reservations?.active),
      hint: `${d.reservations?.total ?? 0} reservations in total`,
      accent: "purple",
    },
    {
      icon: Receipt,
      label: "Unpaid invoices",
      value: show(d.invoices?.pending),
      hint: `${d.invoices?.total ?? 0} invoices`,
      accent: "gold",
    },
  ];

  const attention = [
    {
      icon: Receipt,
      label: "Unpaid invoices",
      count: d.invoices?.pending,
      to: "/admin/billing",
    },
    {
      icon: MessageSquareHeart,
      label: "Reviews to moderate",
      count: data?.pendingReviews,
      to: "/admin/feedback",
    },
    {
      icon: Sparkles,
      label: "Open cleaning tasks",
      count: d.operations?.pendingHousekeepingTasks,
      to: "/admin/housekeeping",
    },
    {
      icon: Wrench,
      label: "Open maintenance",
      count: d.operations?.pendingMaintenanceRequests,
      to: "/admin/maintenance",
    },
  ];

  const attentionCount = attention.reduce(
    (total, item) => total + (Number(item.count) > 0 ? 1 : 0),
    0
  );

  const hasAttention = attentionCount > 0;

  return (
    <div className={styles.page}>

      <div className={styles.ambient} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className={styles.mastTopRight}>
        <span className={styles.systemStatus}>
          <i />
          All systems operational
        </span>
        <LiveClock />
        <button
          type="button"
          className={styles.topRefresh}
          onClick={() => refetch()}
          disabled={loading}
          aria-label="Refresh dashboard"
          title="Refresh dashboard"
        >
          <RefreshCw size={17} className={loading ? styles.spinning : ""} />
        </button>
      </div>

      <header className={styles.masthead}>
        <div className={styles.mastCopy}>
          <div className={styles.mastTopRow}>
            <div className={styles.eyebrow}>
              <span className={styles.eyebrowIcon}>
                <LayoutDashboard size={15} />
              </span>
              <span>HOTEL ADMINISTRATION</span>
              <i />
              <span>01 / DASHBOARD</span>
            </div>
          </div>

          <span className={styles.mastWelcome}>
            WELCOME BACK, {displayName.toUpperCase()} · {userRole.toUpperCase()}
          </span>

          <h1>
            Admin <span>Dashboard.</span>
          </h1>

          <p>
            Everything at a glance. Track performance, manage your property,
            review guest activity and stay on top of every detail across
            LuxuryStay — all from one elegant control centre.
          </p>

          <div className={styles.mastFoot}>
            <span>
              <CircleDot size={12} />
              PERFORMANCE & OPERATIONS CONTROL
            </span>

            <span className={styles.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={styles.mastAside}>
          <div className={styles.asideDecoration}>
            <span className={styles.asideOrbit} />
            <span className={styles.asideInner}>
              <Fingerprint size={37} strokeWidth={1} />
            </span>
            <Sparkles className={styles.asideSparkle} size={17} />
          </div>

          <div className={styles.asideCopy}>
            <span>THE HEART OF</span>
            <strong>Exceptional operations.</strong>
            <small>LIVE INSIGHTS · TOTAL CONTROL</small>
          </div>

          <div className={styles.asideNumber}>01</div>
        </div>
      </header>

      <section className={styles.overviewSection}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.sectionEyebrow}>THE BIG PICTURE</span>
            <h2>
              Performance <span>overview.</span>
            </h2>
            <p>Your hotel's performance, beautifully organised.</p>
          </div>
          <span className={styles.liveLabel}>
            <i />
            LIVE OVERVIEW
          </span>
        </div>

        <div className={styles.statsGrid}>
          {stats.map((stat, index) => (
            <StatCard key={stat.label} {...stat} index={index} />
          ))}
        </div>
      </section>

      {!waiting && (
        <section className={styles.analytics} aria-label="Live analytics">
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.sectionEyebrow}>VISUAL INSIGHTS</span>
              <h2>
                Live <span>analytics.</span>
              </h2>
              <p>Revenue, rooms and workload, drawn from your live data.</p>
            </div>
            <span className={styles.liveLabel}>
              <i />
              ANIMATED CHARTS
            </span>
          </div>

          <div className={styles.chartsGrid}>
            {monthlyRevenue.length > 0 && (
              <div className={styles.chartWide}>
                <AreaChart
                  title="Revenue by month"
                  subtitle={`Completed payments in ${data?.revenue?.year ?? new Date().getFullYear()}`}
                  badge="This year"
                  data={monthlyRevenue}
                  formatValue={(n) => money(n)}
                  stats={[
                    { label: "Total", value: money(revenueTotal) },
                    { label: "Best month", value: bestMonth && bestMonth.value > 0 ? `${bestMonth.label} · ${money(bestMonth.value)}` : "–" },
                  ]}
                />
              </div>
            )}

            {roomTotal > 0 && (
              <DonutChart
                title="Room status"
                subtitle="Where every room stands right now"
                centerLabel="Rooms"
                data={roomDonut}
              />
            )}

            <GaugeCard
              title="Performance rings"
              subtitle="Occupancy, bookings and billing"
              items={[
                { label: "Occupancy", value: occupancy },
                { label: "Active bookings", value: reservationActive, max: Math.max(reservationTotal, 1) },
                { label: "Invoices paid", value: invoicePaid, max: Math.max(invoiceTotal, 1) },
              ]}
            />

            <RankBars
              title="Team workload"
              subtitle="Items waiting for attention"
              rows={workload}
              empty="Nothing is waiting. Great work!"
            />
          </div>
        </section>
      )}

      <div className={styles.workspace}>
        <main className={styles.mainColumn}>

          <Panel
            title="Property intelligence"
            note="A complete picture of your accommodation inventory."
            to="/admin/rooms"
            linkLabel="Manage property"
            number="01"
            className={styles.propertyPanel}
          >
            <div className={styles.propertyOverview}>
              <div className={styles.propertyMain}>
                <span className={styles.miniEyebrow}>CURRENT OCCUPANCY</span>
                <div className={styles.occupancyValue}>
                  <strong>{waiting ? "–" : `${Math.round(occupancy)}%`}</strong>
                  <span className={styles.occupancyPill}>
                    <i />
                    {waiting ? "Loading" : "Live occupancy"}
                  </span>
                </div>
                <p>
                  {waiting
                    ? "Synchronising property information..."
                    : `${rooms.available ?? 0} rooms are currently available out of ${roomTotal} total rooms.`}
                </p>
                <div className={styles.progressArea}>
                  <div className={styles.progressLabels}>
                    <span>Property utilization</span>
                    <strong>{waiting ? "–" : `${Math.round(occupancy)}%`}</strong>
                  </div>
                  <div className={styles.progressTrack}>
                    <span style={{ width: `${waiting ? 0 : occupancy}%` }} />
                  </div>
                </div>
                <div className={styles.propertyMiniStats}>
                  <div>
                    <strong>{show(rooms.available)}</strong>
                    <span>Available</span>
                  </div>
                  <i />
                  <div>
                    <strong>{show(rooms.occupied)}</strong>
                    <span>Occupied</span>
                  </div>
                  <i />
                  <div>
                    <strong>{show(rooms.reserved)}</strong>
                    <span>Reserved</span>
                  </div>
                </div>
              </div>

              <div className={styles.donutWrap}>
                <div
                  className={styles.donut}
                  style={{ "--occupancy": `${waiting ? 0 : occupancy}%` }}
                  role="img"
                  aria-label={`Room occupancy ${Math.round(occupancy)} percent`}
                >
                  <div className={styles.donutInner}>
                    <span>OCCUPANCY</span>
                    <strong>{waiting ? "–" : `${Math.round(occupancy)}%`}</strong>
                    <small>PROPERTY</small>
                  </div>
                </div>
                <span className={styles.donutCaption}>ROOM UTILIZATION</span>
              </div>
            </div>

            {roomTotal === 0 ? (
              <EmptyState
                icon={BedDouble}
                title="Your property starts here"
                description="Add your first rooms to unlock the live property inventory and occupancy insights."
                to="/admin/rooms"
                action="Add your rooms"
              />
            ) : (
              <div className={styles.inventory}>
                <div className={styles.inventoryHeading}>
                  <div>
                    <span className={styles.miniEyebrow}>
                      PROPERTY INVENTORY
                    </span>
                    <h3>Room distribution</h3>
                    <p>A visual overview of your room status.</p>
                  </div>
                  <span className={styles.inventoryCount}>
                    {roomTotal}
                    <small> TOTAL ROOMS</small>
                  </span>
                </div>

                <div className={styles.roomMap}>
                  {cells.map((cell, index) => (
                    <i
                      key={`${cell.key}-${index}`}
                      data-s={cell.key}
                      title={cell.label}
                      style={{ "--delay": `${Math.min(index * 3, 450)}ms` }}
                    />
                  ))}
                </div>

                <div className={styles.legend}>
                  {ROOM_ROWS.map(([key, label]) => (
                    <div className={styles.legendItem} key={key}>
                      <span data-s={key} />
                      <small>{label}</small>
                      <strong>{rooms[key] ?? 0}</strong>
                    </div>
                  ))}
                </div>

                <div className={styles.inventoryFoot}>
                  <span>
                    <Info size={13} />
                    {per > 1
                      ? `Each tile represents approximately ${per} rooms.`
                      : "Each tile represents one room."}
                  </span>
                  <Link to="/admin/rooms">
                    View inventory
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title="Management records"
            note="Essential numbers behind your hospitality business."
            number="02"
            className={styles.recordsPanel}
          >
            <div className={styles.recordBanner}>
              <div className={styles.recordBannerIcon}>
                <BarChart3 size={23} />
              </div>
              <div>
                <small>EXECUTIVE SNAPSHOT</small>
                <strong>Everything in perspective.</strong>
              </div>
              <span>
                <Activity size={13} />
                LIVE DATA
              </span>
            </div>

            <div className={styles.ledger}>
              {ledger.map(({ icon: Icon, label, value, hint, accent }, index) => (
                <div
                  className={styles.ledgerItem}
                  data-accent={accent}
                  key={label}
                >
                  <span className={styles.ledgerIndex}>0{index + 1}</span>
                  <span className={styles.ledgerIcon}>
                    <Icon size={19} />
                  </span>
                  <div className={styles.ledgerText}>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </div>
                  <strong className={styles.ledgerValue}>{value}</strong>
                  <ArrowUpRight size={16} className={styles.ledgerArrow} />
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title="Recent activity"
            note="The latest movements across your property."
            to="/admin/reports"
            linkLabel="All activity"
            number="03"
            className={styles.activityPanel}
          >
            {activities.length === 0 ? (
              <EmptyState
                icon={Activity}
                title={
                  waiting ? "Gathering activity..." : "A quiet moment at LuxuryStay"
                }
                description="New reservations, payments and operational updates will appear here."
              />
            ) : (
              <ul className={styles.activityList}>
                {activities.map((item, index) => {
                  const Icon = ACTIVITY_ICON[item.type] ?? Bell;
                  return (
                    <li key={`${item.type}-${item.id ?? index}`}>
                      <span className={styles.activityIndex}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className={styles.activityIcon}>
                        <Icon size={19} />
                      </span>
                      <div className={styles.activityContent}>
                        <p>{item.message}</p>
                        <span>{titleCase(item.type)}</span>
                      </div>
                      <time>
                        <Clock3 size={12} />
                        {timeAgo(item.createdAt)}
                      </time>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </main>

        <aside className={styles.sideColumn}>

          <Panel
            title="Attention centre"
            note="A little overview of what needs your attention."
            number="04"
            className={styles.attentionPanel}
          >
            <div className={styles.attentionSummary} data-alert={hasAttention}>
              <div className={styles.attentionSummaryTop}>
                <span>
                  <Bell size={19} />
                </span>
                <small>
                  {hasAttention ? "PRIORITY OVERVIEW" : "STATUS OVERVIEW"}
                </small>
              </div>
              <div className={styles.attentionSummaryBottom}>
                <strong>{waiting ? "–" : attentionCount}</strong>
                <div>
                  <span>
                    {hasAttention
                      ? "Items require review"
                      : "Everything looks good"}
                  </span>
                  <small>
                    {attention.filter((item) => Number(item.count) > 0).length}{" "}
                    active categories
                  </small>
                </div>
              </div>
              <span className={styles.attentionDecoration}>
                {hasAttention ? <Zap size={64} /> : <CheckCircle2 size={64} />}
              </span>
            </div>

            <div className={styles.attentionList}>
              {attention.map(({ icon: Icon, label, count, to }) => {
                const open = Number(count) > 0;
                return (
                  <Link
                    to={to}
                    key={label}
                    className={styles.attentionItem}
                    data-open={open}
                  >
                    <span className={styles.attentionIcon}>
                      <Icon size={17} />
                    </span>
                    <span className={styles.attentionLabel}>{label}</span>
                    <strong>{waiting ? "–" : count ?? "–"}</strong>
                    <ChevronRight size={15} />
                  </Link>
                );
              })}
            </div>

            <div className={styles.attentionFooter}>
              <CheckCircle2 size={14} />
              Your operational overview
            </div>
          </Panel>

          <Panel
            title="Quick access"
            note="Your essential management destinations."
            number="05"
            className={styles.quickPanel}
          >
            <div className={styles.quickList}>
              {QUICK.map(({ to, label, sub, icon: Icon }, index) => (
                <Link to={to} key={to} className={styles.quickItem}>
                  <span className={styles.quickIndex}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className={styles.quickIcon}>
                    <Icon size={18} strokeWidth={1.65} />
                  </span>
                  <span className={styles.quickText}>
                    <strong>{label}</strong>
                    <small>{sub}</small>
                  </span>
                  <span className={styles.quickArrowWrap}>
                    <ArrowUpRight size={14} className={styles.quickArrow} />
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel
            title="New members"
            note="The latest people joining your community."
            to="/admin/users"
            linkLabel="All members"
            number="06"
            className={styles.membersPanel}
          >
            {latestUsers.length === 0 ? (
              <EmptyState
                icon={Users}
                title={waiting ? "Loading members..." : "No members yet"}
                description="Recently registered members will be displayed here."
              />
            ) : (
              <ul className={styles.membersList}>
                {latestUsers.map((u) => (
                  <li key={idOf(u)}>
                    <span className={styles.avatar}>{initials(u.name)}</span>
                    <div className={styles.memberInfo}>
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                      <span>Joined {formatDate(u.createdAt)}</span>
                    </div>
                    <span className={styles.memberBadge}>
                      {titleCase(u.role)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <Link to="/admin/users" className={styles.membersFooter}>
              Manage your community
              <ArrowUpRight size={15} />
            </Link>
          </Panel>
        </aside>
      </div>

      <AdminOperations />

      <footer className={styles.simpleFooter}>
        <div className={styles.simpleFooterInner}>
          <span className={styles.simpleFooterBrand}>
            LuxuryStay <i>·</i> Admin Console
          </span>

          <nav className={styles.simpleFooterNav} aria-label="Footer">
            <Link to="/admin/reports">Reports</Link>
            <Link to="/admin/settings">Settings</Link>
            <Link to="/admin/users">Support</Link>
          </nav>

          <p className={styles.simpleFooterNote}>
            © {new Date().getFullYear()} LuxuryStay — The art of hospitality.
          </p>
        </div>
      </footer>
    </div>
  );
}