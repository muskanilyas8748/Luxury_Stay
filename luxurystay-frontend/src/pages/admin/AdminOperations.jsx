import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, ClipboardList, RefreshCw, Sparkles, Wrench } from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { housekeepingApi, maintenanceApi, serviceRequestsApi } from "../../api/managerApi";
import { Badge } from "../manager/managerUi";
import { formatDate, idOf, maintenanceLabel, priorityTone, statusTone, titleCase } from "../manager/managerHelpers";

import styles from "./AdminOperations.module.css";

const OPEN = {
  maintenance: ["pending", "assigned", "in_progress"],
  housekeeping: ["pending", "assigned", "in_progress"],
  services: ["pending", "accepted", "in_progress"],
};
const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };
const SHOWN = 5;

const load = async () => {
  const [maintenance, housekeeping, services] = await Promise.allSettled([
    maintenanceApi.list({ limit: 100 }),
    housekeepingApi.list({ limit: 100 }),
    serviceRequestsApi.list({ limit: 100 }),
  ]);

  const rows = (result, key) => (result.status === "fulfilled" ? (result.value?.[key] ?? []) : null);

  return {
    maintenance: rows(maintenance, "requests"),
    housekeeping: rows(housekeeping, "tasks"),
    services: rows(services, "requests"),
  };
};

const byUrgency = (a, b) =>
  (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) ||
  new Date(b.reportedAt ?? b.requestedAt ?? b.createdAt ?? 0) - new Date(a.reportedAt ?? a.requestedAt ?? a.createdAt ?? 0);

const isUrgent = (row) => row.priority === "urgent" || row.priority === "high";
const openRows = (key, rows) => (rows ? rows.filter((row) => OPEN[key].includes(row.status)).sort(byUrgency) : []);

const COLUMNS = [
  {
    key: "maintenance",
    icon: Wrench,
    title: "Maintenance",
    note: "Repairs reported by staff and guests",
    to: "/admin/maintenance",
    linkLabel: "Open maintenance",
    empty: "No repairs waiting.",
    heading: (r) => r.title,
    meta: (r) => [r.requestNumber, r.room?.roomNumber ? `Room ${r.room.roomNumber}` : null, titleCase(r.category)],
    status: (r) => maintenanceLabel(r),
    date: (r) => r.reportedAt,
  },
  {
    key: "housekeeping",
    icon: Sparkles,
    title: "Housekeeping",
    note: "Cleaning tasks in progress",
    to: "/admin/housekeeping",
    linkLabel: "Open housekeeping",
    empty: "Every room is clean.",
    heading: (r) => titleCase(r.taskType),
    meta: (r) => [r.taskNumber, r.room?.roomNumber ? `Room ${r.room.roomNumber}` : null],
    status: (r) => titleCase(r.status),
    date: (r) => r.scheduledDate ?? r.createdAt,
  },
  {
    key: "services",
    icon: ClipboardList,
    title: "Guest services",
    note: "Requests from in-house guests",
    to: "/admin/service-requests",
    linkLabel: "Open requests",
    empty: "No guest requests waiting.",
    heading: (r) => titleCase(r.serviceType),
    meta: (r) => [r.requestNumber, r.room?.roomNumber ? `Room ${r.room.roomNumber}` : null, r.guest?.name],
    status: (r) => titleCase(r.status),
    date: (r) => r.requestedAt,
  },
];

function useCountUp(target, duration = 900) {
  const reduce =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (reduce) {
      from.current = target;
      return undefined;
    }

    const start = performance.now();
    const origin = from.current;
    let frame;

    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(origin + (target - origin) * eased));

      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);

  return reduce ? target : value;
}

function Count({ value }) {
  return <>{useCountUp(value)}</>;
}

function Queue({ column, rows, index, pending }) {
  const Icon = column.icon;
  const failed = rows === null;
  const open = failed ? [] : openRows(column.key, rows);
  const unassigned = open.filter((row) => !row.assignedTo).length;
  const urgent = open.filter(isUrgent).length;
  const assignedPct = open.length ? Math.round(((open.length - unassigned) / open.length) * 100) : 0;

  const spotlight = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - box.top}px`);
  };

  return (
    <section className={styles.queue} style={{ "--i": index }} onMouseMove={spotlight}>
      <header className={styles.queueHead}>
        <span className={styles.queueIcon}>
          <Icon size={19} strokeWidth={1.6} />
        </span>
        <div>
          <h3>{column.title}</h3>
          <p>{column.note}</p>
        </div>
        <strong className={styles.queueCount}>{failed || pending ? "–" : <Count value={open.length} />}</strong>
      </header>

      {pending ? (
        <ul className={styles.queueList} aria-hidden="true">
          {[0, 1, 2].map((n) => (
            <li key={n} className={styles.skeleton} style={{ "--r": n }} />
          ))}
        </ul>
      ) : failed ? (
        <p className={styles.queueEmpty}>This list could not be loaded.</p>
      ) : open.length === 0 ? (
        <p className={styles.queueEmpty}>
          <CheckCircle2 size={18} /> {column.empty}
        </p>
      ) : (
        <>
          <div className={styles.queueFacts}>
            <span data-alert={unassigned > 0}>{unassigned} unassigned</span>
            <span data-alert={urgent > 0}>{urgent} high priority</span>
          </div>

          <div className={styles.meter} title={`${assignedPct}% assigned`}>
            <i style={{ "--w": `${assignedPct}%` }} />
          </div>

          <ul className={styles.queueList}>
            {open.slice(0, SHOWN).map((row, n) => (
              <li key={idOf(row)} style={{ "--r": n }} data-tone={priorityTone(row.priority)}>
                <div className={styles.rowMain}>
                  <span className={styles.rowTitle}>
                    <i className={styles.rowStatus} data-tone={statusTone(row.status)} title={column.status(row)} />
                    <strong>{column.heading(row)}</strong>
                  </span>
                  <small>{column.meta(row).filter(Boolean).join(" · ")}</small>
                </div>
                <div className={styles.rowSide}>
                  <Badge tone={priorityTone(row.priority)}>{titleCase(row.priority)}</Badge>
                  <small>
                    {row.assignedTo?.name ? `→ ${row.assignedTo.name}` : "Unassigned"} · {formatDate(column.date(row))}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Link to={column.to} className={styles.queueLink}>
        {column.linkLabel}
        <ArrowUpRight size={15} />
      </Link>
    </section>
  );
}

export default function AdminOperations() {
  const { data, loading, refetch } = useFetch(load, []);
  const pending = loading && !data;

  const totalOpen = data ? COLUMNS.reduce((sum, c) => sum + openRows(c.key, data[c.key]).length, 0) : 0;
  const totalUrgent = data ? COLUMNS.reduce((sum, c) => sum + openRows(c.key, data[c.key]).filter(isUrgent).length, 0) : 0;

  return (
    <section className={styles.desk} aria-label="Operations desk">
      <header className={styles.deskHead}>
        <div>
          <p className={styles.eyebrow}>
            <i className={styles.live} /> Live operations
          </p>
          <h2>
            Operations Desk
          </h2>
          <p className={styles.deskNote}>Maintenance, housekeeping and guest service work that is still open, most urgent first.</p>
        </div>

        <div className={styles.deskTools}>
          {!pending && data && (
            <div className={styles.totals}>
              <span>
                <strong>
                  <Count value={totalOpen} />
                </strong>
                open
              </span>
              <span data-alert={totalUrgent > 0}>
                <strong>
                  <Count value={totalUrgent} />
                </strong>
                urgent
              </span>
            </div>
          )}
          <button type="button" className={styles.refresh} onClick={() => refetch()} disabled={loading} aria-label="Refresh operations">
            <RefreshCw size={16} className={loading ? styles.spinning : ""} />
          </button>
        </div>
      </header>

      <div className={styles.grid}>
        {COLUMNS.map((column, index) => (
          <Queue key={column.key} column={column} rows={data ? data[column.key] : []} index={index} pending={pending} />
        ))}
      </div>
    </section>
  );
}