import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bell,
  CalendarCheck,
  CalendarDays,
  ConciergeBell,
  Inbox,
  KeyRound,
  MoonStar,
  Receipt,
  RefreshCw,
  Sparkles,
  Star,
  User,
  Wrench,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import {
  getMyFeedback,
  getMyInvoices,
  getMyMaintenanceRequests,
  getMyReservations,
  getMyServiceRequests,
  getRecentNotifications,
  mediaUrl,
} from "../../api/guestApi";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from "../../utils/formatters";

import styles from "./GuestDashboard.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const idOf = (row) => row?._id ?? row?.id ?? "";

const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const asList = (result, key) =>
  result.status === "fulfilled" && Array.isArray(result.value?.[key])
    ? result.value[key]
    : [];

const greeting = (now) => {
  const hour = new Date(now).getHours();
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const daysFromNow = (value, now) =>
  Math.ceil((new Date(value).getTime() - now) / DAY_MS);

const firstName = (name) => String(name ?? "").trim().split(/\s+/)[0] || "Guest";

const pad = (number) => String(number).padStart(2, "0");

const RESERVATION_TONE = {
  pending: "warn",
  confirmed: "info",
  checked_in: "good",
  checked_out: "muted",
  cancelled: "bad",
  no_show: "bad",
};

const REQUEST_TONE = {
  pending: "warn",
  assigned: "info",
  accepted: "info",
  in_progress: "info",
  completed: "good",
  cancelled: "bad",
};

const REQUEST_LABEL = {
  completed: "Completed",
  in_progress: "In progress",
};

const OPEN_SERVICE = ["pending", "accepted", "in_progress"];
const OPEN_MAINTENANCE = ["pending", "assigned", "in_progress"];

const tilt = (event) => {
  const card = event.currentTarget;
  const box = card.getBoundingClientRect();
  const px = (event.clientX - box.left) / box.width - 0.5;
  const py = (event.clientY - box.top) / box.height - 0.5;
  card.style.setProperty("--rx", `${(-py * 14).toFixed(2)}deg`);
  card.style.setProperty("--ry", `${(px * 16).toFixed(2)}deg`);
  card.style.setProperty("--gx", `${((px + 0.5) * 100).toFixed(1)}%`);
  card.style.setProperty("--gy", `${((py + 0.5) * 100).toFixed(1)}%`);
};

const untilt = (event) => {
  const card = event.currentTarget;
  card.style.setProperty("--rx", "0deg");
  card.style.setProperty("--ry", "0deg");
  card.style.setProperty("--gx", "30%");
  card.style.setProperty("--gy", "20%");
};

const spot = (event) => {
  const el = event.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${event.clientX - box.left}px`);
  el.style.setProperty("--my", `${event.clientY - box.top}px`);
};

const loadDashboard = async () => {
  const results = await Promise.allSettled([
    getMyReservations(),
    getMyInvoices(),
    getMyServiceRequests(),
    getMyMaintenanceRequests(),
    getRecentNotifications(5),
    getMyFeedback(),
  ]);

  const [reservations, invoices, services, maintenance, notifications, feedback] =
    results;

  if (results.every((result) => result.status === "rejected")) {
    throw results[0].reason;
  }

  return {
    reservations: asList(reservations, "reservations"),
    invoices: asList(invoices, "invoices"),
    services: asList(services, "requests"),
    maintenance: asList(maintenance, "requests"),
    notifications: asList(notifications, "notifications"),
    unread:
      notifications.status === "fulfilled"
        ? Number(notifications.value?.unreadCount) || 0
        : 0,
    feedbacks: asList(feedback, "feedbacks"),
    failed: results.filter((result) => result.status === "rejected").length,
    loadedAt: Date.now(),
  };
};

function Pill({ tone = "muted", children }) {
  return <span className={`${styles.pill} ${styles[`pill_${tone}`]}`}>{children}</span>;
}

function Thumb({ src, alt }) {
  return src ? (
    <img src={src} alt={alt} className={styles.thumbImg} loading="lazy" />
  ) : (
    <span className={styles.thumbFallback} aria-hidden="true">
      <BedDouble size={18} />
    </span>
  );
}

function EmptyLine({ icon: Icon = Inbox, children }) {
  return (
    <div className={styles.emptyLine}>
      <span className={styles.emptyIcon}>
        <Icon size={18} strokeWidth={1.5} />
      </span>
      <span>{children}</span>
    </div>
  );
}

function Flap({ value }) {
  const text = String(value);
  return (
    <span className={styles.flap} aria-label={text}>
      {[...text].map((char, index) => (
        <span key={index} className={styles.flapChar} style={{ "--i": index }} aria-hidden="true">
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </span>
  );
}

function Panel({ icon: Icon, no, title, hint, to, linkText = "View all", children, delay = 0 }) {
  return (
    <section className={styles.panel} style={{ "--delay": `${delay}ms` }} onMouseMove={spot}>
      <span className={styles.panelNo} aria-hidden="true">
        {no}
      </span>
      <header className={styles.panelHead}>
        <span className={styles.panelIcon}>
          <Icon size={17} strokeWidth={1.6} />
        </span>
        <div className={styles.panelTitles}>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        {to && (
          <Link to={to} className={styles.panelLink}>
            {linkText}
            <ArrowUpRight size={14} />
          </Link>
        )}
      </header>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

function Skeleton() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Loading your dashboard">
      <div className={`${styles.skel} ${styles.skelHero}`} />
      <div className={`${styles.skel} ${styles.skelLedger}`} />
      <div className={styles.columns}>
        <div className={`${styles.skel} ${styles.skelPanel}`} />
        <div className={`${styles.skel} ${styles.skelPanel}`} />
      </div>
    </div>
  );
}

export default function GuestDashboard() {
  const { user } = useAuth();
  const { data, error, refetch } = useFetch(loadDashboard, []);

  const view = useMemo(() => {
    if (!data) return null;

    const reservations = [...data.reservations];
    const now = data.loadedAt;

    const current = reservations.find((item) => item.status === "checked_in") ?? null;

    const upcoming = reservations
      .filter(
        (item) =>
          ["pending", "confirmed"].includes(item.status) &&
          new Date(item.checkOutDate).getTime() >= now
      )
      .sort((a, b) => new Date(a.checkInDate) - new Date(b.checkInDate));

    const completed = reservations.filter((item) => item.status === "checked_out");

    const reviewed = new Set(
      data.feedbacks.map((item) => idOf(item.reservation) || item.reservation).filter(Boolean)
    );

    const awaitingReview = completed.filter((item) => !reviewed.has(idOf(item)));

    const dueInvoices = data.invoices.filter((item) =>
      ["unpaid", "partially_paid"].includes(item.status)
    );

    const outstanding = dueInvoices.reduce(
      (sum, item) => sum + (Number(item.dueAmount) || 0),
      0
    );

    const activity = [
      ...data.services.map((item) => ({
        key: `s-${idOf(item)}`,
        kind: "service",
        title: titleCase(item.serviceType),
        meta: item.room?.roomNumber ? `Room ${item.room.roomNumber}` : "Concierge",
        status: item.status,
        at: item.requestedAt || item.createdAt,
        open: OPEN_SERVICE.includes(item.status),
      })),
      ...data.maintenance.map((item) => ({
        key: `m-${idOf(item)}`,
        kind: "maintenance",
        title: item.title,
        meta: item.room?.roomNumber ? `Room ${item.room.roomNumber}` : "Maintenance",
        status: item.status,
        at: item.reportedAt || item.createdAt,
        open: OPEN_MAINTENANCE.includes(item.status),
      })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at));

    const stays = [
      ...(current ? [current] : []),
      ...upcoming,
      ...reservations
        .filter((item) => !["checked_in", "pending", "confirmed"].includes(item.status))
        .sort((a, b) => new Date(b.checkInDate) - new Date(a.checkInDate)),
    ]
      .filter((item, index, list) => list.findIndex((x) => idOf(x) === idOf(item)) === index)
      .slice(0, 4);

    return {
      current,
      next: upcoming[0] ?? null,
      upcomingCount: upcoming.length,
      completedCount: completed.length,
      awaitingReview,
      dueInvoices,
      outstanding,
      activity,
      openRequests: activity.filter((item) => item.open).length,
      stays,
    };
  }, [data]);

  if (!view && !error) return <Skeleton />;

  if (!view) {
    return (
      <div className={styles.page}>
        <div className={styles.errorBox} role="alert">
          <AlertCircle size={26} strokeWidth={1.4} />
          <h2>We could not load your dashboard</h2>
          <p>{error}</p>
          <button type="button" className={styles.goldBtn} onClick={() => refetch()}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      </div>
    );
  }

  const now = data.loadedAt;
  const { current, next, awaitingReview, dueInvoices, outstanding } = view;
  const hero = current ?? next;
  const heroImage = hero?.room?.imageUrl ? mediaUrl(hero.room.imageUrl) : "";
  const currency = "PKR";

  let heroKicker = "Your private residence awaits";
  let heroTitle = "Plan your next escape";
  let heroText =
    "Browse available suites, choose your dates and confirm your stay in a few quiet moments.";
  let heroFacts = [];

  if (current) {
    const left = Math.max(0, daysFromNow(current.checkOutDate, now));
    heroKicker = "You are staying with us";
    heroTitle = `Room ${current.room?.roomNumber ?? ""}`.trim();
    heroText = `${current.room?.roomType?.name ?? "Your suite"} · checking out ${formatDate(
      current.checkOutDate
    )}. Concierge and maintenance requests are open to you.`;
    heroFacts = [
      { label: "Nights left", value: left },
      { label: "Guests", value: current.numberOfGuests },
      { label: "Reservation", value: current.reservationNumber },
    ];
  } else if (next) {
    const away = Math.max(0, daysFromNow(next.checkInDate, now));
    heroKicker = next.status === "pending" ? "Awaiting confirmation" : "Your next stay";
    heroTitle = `Room ${next.room?.roomNumber ?? ""}`.trim();
    heroText = `${next.room?.roomType?.name ?? "Your suite"} · ${formatDate(
      next.checkInDate
    )} to ${formatDate(next.checkOutDate)}.`;
    heroFacts = [
      { label: away === 0 ? "Arriving" : "Days to go", value: away === 0 ? "Today" : away },
      { label: "Nights", value: next.numberOfNights },
      { label: "Reservation", value: next.reservationNumber },
    ];
  }

  let journey = null;
  if (hero) {
    const inAt = new Date(hero.checkInDate).getTime();
    const outAt = new Date(hero.checkOutDate).getTime();
    const span = outAt - inAt;
    const nights = Math.max(
      1,
      Math.min(Number(hero.numberOfNights) || Math.round(span / DAY_MS) || 1, 31)
    );
    const progress =
      current && span > 0 ? Math.min(100, Math.max(0, ((now - inAt) / span) * 100)) : 0;
    const away = Math.max(0, daysFromNow(hero.checkInDate, now));

    journey = {
      nights,
      progress,
      filled: current ? Math.max(1, Math.ceil((progress / 100) * nights)) : 0,
      label: current
        ? `${Math.round(progress)}% of your stay`
        : away === 0
          ? "Arriving today"
          : `${away} day${away > 1 ? "s" : ""} to go`,
    };
  }

  const stats = [
    {
      icon: CalendarCheck,
      label: "Upcoming stays",
      value: view.upcomingCount,
      hint: view.upcomingCount ? "Confirmed and pending" : "Nothing planned yet",
      to: "/guest/bookings",
    },
    {
      icon: MoonStar,
      label: "Completed stays",
      value: view.completedCount,
      hint: awaitingReview.length
        ? `${awaitingReview.length} awaiting your review`
        : "Thank you for staying",
      to: "/guest/bookings",
    },
    {
      icon: Receipt,
      label: "Balance due",
      value: outstanding > 0 ? formatCurrency(outstanding, currency) : "Settled",
      hint: dueInvoices.length
        ? `${dueInvoices.length} open invoice${dueInvoices.length > 1 ? "s" : ""}`
        : "No pending invoices",
      to: "/guest/invoices",
      accent: outstanding > 0,
    },
    {
      icon: ConciergeBell,
      label: "Open requests",
      value: view.openRequests,
      hint: view.openRequests ? "Our team is on it" : "All caught up",
      to: "/guest/services",
    },
  ];

  const actions = [
    { to: "/guest/book", icon: BedDouble, title: "Book a room", text: "Find a suite for your dates" },
    { to: "/guest/bookings", icon: CalendarDays, title: "My bookings", text: "Manage and cancel stays" },
    {
      to: "/guest/services",
      icon: ConciergeBell,
      title: "Request service",
      text: current ? "Concierge, laundry, spa and more" : "Available once you check in",
    },
    { to: "/guest/invoices", icon: Receipt, title: "Invoices", text: "View, print or email bills" },
    {
      to: "/guest/feedback",
      icon: Star,
      title: "Give feedback",
      text: awaitingReview.length ? "Review your recent stay" : "Reviews open after checkout",
    },
    { to: "/guest/profile", icon: User, title: "My profile", text: "Details, photo and security" },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        {heroImage && (
          <img src={heroImage} alt="" className={styles.heroImage} aria-hidden="true" />
        )}
        <span className={styles.heroShade} aria-hidden="true" />
        <span className={styles.heroGrid} aria-hidden="true" />
        <span className={styles.heroGlow} aria-hidden="true" />
        <span className={styles.heroLine} aria-hidden="true" />

        <div className={styles.heroBar}>
          <span>
            <i className={styles.barMark} aria-hidden="true" /> Guest portal
          </span>
          <span>{formatDate(now)}</span>
        </div>

        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>
              <Sparkles size={13} /> {greeting(now)}, {firstName(user?.name)}
            </p>
            <span className={styles.heroKicker}>
              {current && <i className={styles.liveDot} aria-hidden="true" />}
              {heroKicker}
            </span>
            <h1 className={styles.heroTitle}>
              {hero ? (
                <em>{heroTitle}</em>
              ) : (
                <>
                  Plan your <em>next escape</em>
                </>
              )}
            </h1>
            <p className={styles.heroText}>{heroText}</p>

            <div className={styles.heroActions}>
              {current ? (
                <Link to="/guest/services" className={styles.goldBtn}>
                  <ConciergeBell size={15} /> Request a service
                </Link>
              ) : (
                <Link to="/guest/book" className={styles.goldBtn}>
                  <BedDouble size={15} /> {next ? "Book another stay" : "Book a room"}
                </Link>
              )}
              <Link to="/guest/bookings" className={styles.ghostBtn}>
                My bookings <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          <div className={styles.keyWrap}>
            <div className={styles.keycard} onMouseMove={tilt} onMouseLeave={untilt}>
              <span className={styles.keyFoil} aria-hidden="true" />

              <div className={styles.keyTop}>
                <span className={styles.keyChip} aria-hidden="true" />
                <span className={styles.keyBrand}>Room key</span>
              </div>

              <div className={styles.keyBody}>
                <small>{hero ? (hero.room?.roomType?.name ?? "Suite") : "Your suite"}</small>
                <strong>{hero?.room?.roomNumber ?? "—"}</strong>
              </div>

              {heroFacts.length > 0 ? (
                <dl className={styles.keyFacts}>
                  {heroFacts.map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className={styles.keyEmpty}>No stay booked yet</p>
              )}
            </div>
          </div>
        </div>

        {journey && (
          <div className={styles.ruler}>
            <div className={styles.rulerHead}>
              <span>{current ? "Stay progress" : "Countdown"}</span>
              <strong>{journey.label}</strong>
            </div>

            <div className={styles.rulerTrack} style={{ "--p": `${journey.progress}%` }}>
              {Array.from({ length: journey.nights }, (_, index) => (
                <i key={index} data-on={index < journey.filled} style={{ "--i": index }} />
              ))}
              <span className={styles.rulerMarker} aria-hidden="true" />
            </div>

            <div className={styles.rulerEnds}>
              <span>{formatDate(hero.checkInDate)}</span>
              <span>{formatDate(hero.checkOutDate)}</span>
            </div>
          </div>
        )}
      </section>

      {data?.failed > 0 && (
        <div className={styles.notice} role="status">
          <AlertCircle size={16} />
          <span>Some sections could not be loaded right now.</span>
          <button type="button" onClick={() => refetch()}>
            Refresh
          </button>
        </div>
      )}

      <section className={styles.ledger} aria-label="Overview">
        {stats.map((stat, index) => (
          <Link
            key={stat.label}
            to={stat.to}
            className={`${styles.cell} ${stat.accent ? styles.cellAccent : ""}`}
            style={{ "--cd": `${index * 140}ms` }}
            onMouseMove={spot}
          >
            <span className={styles.cellTop}>
              <span className={styles.cellLabel}>
                <stat.icon size={14} strokeWidth={1.6} /> {stat.label}
              </span>
              <span className={styles.cellIndex} aria-hidden="true">
                {pad(index + 1)}
              </span>
            </span>
            <Flap value={stat.value} />
            <span className={styles.cellHint}>
              {stat.hint}
              <ArrowUpRight size={14} className={styles.cellArrow} />
            </span>
          </Link>
        ))}
      </section>

      {awaitingReview.length > 0 && (
        <Link to="/guest/feedback" className={styles.reviewBanner}>
          <span className={styles.reviewStars} aria-hidden="true">
            <Star size={16} fill="currentColor" />
            <Star size={16} fill="currentColor" />
            <Star size={16} fill="currentColor" />
            <Star size={16} fill="currentColor" />
            <Star size={16} fill="currentColor" />
          </span>
          <div>
            <strong>How was your stay?</strong>
            <p>
              {awaitingReview.length === 1
                ? `Share a few words about room ${awaitingReview[0].room?.roomNumber ?? ""}.`
                : `You have ${awaitingReview.length} completed stays waiting for a review.`}
            </p>
          </div>
          <ArrowRight size={18} className={styles.reviewArrow} />
        </Link>
      )}

      <section aria-labelledby="quick-title">
        <h2 id="quick-title" className={styles.sectionTitle}>
          Quick <em>actions</em>
        </h2>
        <nav className={styles.tiles} aria-label="Quick actions">
          {actions.map((action, index) => (
            <Link
              key={action.to}
              to={action.to}
              className={styles.tile}
              style={{ "--delay": `${index * 80}ms` }}
              onMouseMove={spot}
            >
              <span className={styles.tileNo} aria-hidden="true">
                {pad(index + 1)}
              </span>
              <span className={styles.tileIcon}>
                <action.icon size={20} strokeWidth={1.5} />
              </span>
              <span className={styles.tileText}>
                <strong>{action.title}</strong>
                <small>{action.text}</small>
              </span>
              <ArrowUpRight size={16} className={styles.tileArrow} />
            </Link>
          ))}
        </nav>
      </section>

      <div className={styles.columns}>
        <div className={styles.col}>
          <Panel
            no="01"
            icon={KeyRound}
            title="Your stays"
            hint="Current, upcoming and recent"
            to="/guest/bookings"
            delay={80}
          >
            {view.stays.length === 0 ? (
              <EmptyLine icon={BedDouble}>
                No stays yet.{" "}
                <Link to="/guest/book" className={styles.inlineLink}>
                  Book your first room
                </Link>
              </EmptyLine>
            ) : (
              <ul className={styles.list}>
                {view.stays.map((stay) => (
                  <li key={idOf(stay)}>
                    <Link to="/guest/bookings" className={styles.row}>
                      <span className={styles.thumb}>
                        <Thumb
                          src={mediaUrl(stay.room?.imageUrl)}
                          alt={`Room ${stay.room?.roomNumber ?? ""}`}
                        />
                      </span>
                      <span className={styles.rowMain}>
                        <strong>
                          Room {stay.room?.roomNumber ?? "-"}
                          {stay.room?.roomType?.name ? ` · ${stay.room.roomType.name}` : ""}
                        </strong>
                        <small>
                          {formatDate(stay.checkInDate)} → {formatDate(stay.checkOutDate)} ·{" "}
                          {stay.numberOfNights} night{stay.numberOfNights > 1 ? "s" : ""}
                        </small>
                      </span>
                      <Pill tone={RESERVATION_TONE[stay.status]}>{titleCase(stay.status)}</Pill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            no="03"
            icon={ConciergeBell}
            title="Concierge activity"
            hint="Service and maintenance requests"
            to="/guest/services"
            delay={200}
          >
            {view.activity.length === 0 ? (
              <EmptyLine icon={ConciergeBell}>
                {current
                  ? "Nothing requested yet. We are happy to help."
                  : "Requests become available while you are checked in."}
              </EmptyLine>
            ) : (
              <ul className={`${styles.list} ${styles.timeline}`}>
                {view.activity.slice(0, 5).map((item) => (
                  <li key={item.key} className={styles.row}>
                    <span className={styles.rowIcon}>
                      {item.kind === "maintenance" ? (
                        <Wrench size={16} strokeWidth={1.5} />
                      ) : (
                        <ConciergeBell size={16} strokeWidth={1.5} />
                      )}
                    </span>
                    <span className={styles.rowMain}>
                      <strong>{item.title}</strong>
                      <small>
                        {item.meta} · {formatDateTime(item.at)}
                      </small>
                    </span>
                    <Pill tone={REQUEST_TONE[item.status]}>
                      {REQUEST_LABEL[item.status] ?? titleCase(item.status)}
                    </Pill>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className={styles.col}>
          <Panel
            no="02"
            icon={Receipt}
            title="Balance & invoices"
            hint="Settled at the front desk"
            to="/guest/invoices"
            delay={140}
          >
            <div className={styles.balance}>
              <span>Outstanding</span>
              <strong>{outstanding > 0 ? formatCurrency(outstanding, currency) : "All settled"}</strong>
            </div>

            {dueInvoices.length === 0 ? (
              <EmptyLine icon={Receipt}>You have no unpaid invoices.</EmptyLine>
            ) : (
              <ul className={styles.list}>
                {dueInvoices.slice(0, 3).map((invoice) => (
                  <li key={idOf(invoice)}>
                    <Link to="/guest/invoices" className={styles.row}>
                      <span className={styles.rowIcon}>
                        <Receipt size={16} strokeWidth={1.5} />
                      </span>
                      <span className={styles.rowMain}>
                        <strong>{invoice.invoiceNumber}</strong>
                        <small>Issued {formatDate(invoice.issueDate)}</small>
                      </span>
                      <span className={styles.rowAmount}>
                        {formatCurrency(invoice.dueAmount, currency)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            no="04"
            icon={Bell}
            title="Notifications"
            hint={data.unread ? `${data.unread} unread` : "You are up to date"}
            to="/guest/notifications"
            delay={260}
          >
            {data.notifications.length === 0 ? (
              <EmptyLine icon={Bell}>No notifications yet.</EmptyLine>
            ) : (
              <ul className={styles.list}>
                {data.notifications.slice(0, 5).map((note) => (
                  <li key={idOf(note)} className={styles.row}>
                    <span
                      className={`${styles.dot} ${note.isRead ? "" : styles.dotUnread}`}
                      aria-hidden="true"
                    />
                    <span className={styles.rowMain}>
                      <strong>{note.title}</strong>
                      <small>{note.message}</small>
                    </span>
                    <time className={styles.rowTime} dateTime={note.createdAt}>
                      {formatDate(note.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}