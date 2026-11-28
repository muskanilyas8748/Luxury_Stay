import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  Flame,
  Inbox,
  LoaderCircle,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  Wrench,
} from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getAllMaintenanceRequests } from "../../api/maintenanceApi";

import CompleteJobModal from "./CompleteJobModal";
import JobDetailModal from "./JobDetailModal";
import { PriorityBadge } from "./JobBadges";
import ReportIssueModal from "./ReportIssueModal";
import { useJobActions } from "./useJobActions";
import {
  OPEN_STATUSES,
  byUrgency,
  categoryIcon,
  categoryLabel,
  countBy,
  durationBetween,
  idOf,
  isMine,
  money,
  reportedTime,
  roomLabel,
  sameDay,
  statusLabel,
  timeAgo,
} from "./maintenanceUtils";
import AreaChart from "../../components/charts/AreaChart";
import DonutChart from "../../components/charts/DonutChart";
import chartStyles from "../../components/charts/Charts.module.css";
import styles from "./MaintenanceDashboard.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

const DAY = 86400000;

const greetingFor = (hour) => (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");

export default function MaintenanceDashboard() {
  const { user } = useAuth() ?? {};
  const userId = user?.id ?? user?._id;

  const { data, loading, error, refetch } = useFetch(() => getAllMaintenanceRequests(), []);
  const actions = useJobActions(() => refetch());

  const [details, setDetails] = useState(null);
  const [reporting, setReporting] = useState(false);

  const now = new Date();
  const firstName = String(user?.name ?? "").trim().split(" ")[0] || "there";
  const todayLabel = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const view = useMemo(() => {
    const requests = data?.requests ?? [];
    const today = new Date();
    const open = requests.filter((r) => OPEN_STATUSES.includes(r.status));
    const mine = requests.filter((r) => isMine(r, userId));
    const myDone = mine.filter((r) => r.status === "completed");

    const live = mine.filter((r) => r.status === "in_progress").sort(byUrgency);
    const queue = mine.filter((r) => r.status === "assigned").sort(byUrgency);
    const pool = requests.filter((r) => r.status === "pending" && !r.assignedTo).sort(byUrgency);

    const week = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(today.getTime() - (6 - i) * DAY);
      return {
        key: day.toDateString(),
        label: day.toLocaleDateString("en-GB", { weekday: "short" }),
        count: myDone.filter((r) => sameDay(r.completedAt, day)).length,
        today: i === 6,
      };
    });

    const monthSpend = myDone
      .filter((r) => {
        const done = new Date(r.completedAt ?? 0);
        return done.getMonth() === today.getMonth() && done.getFullYear() === today.getFullYear();
      })
      .reduce((sum, r) => sum + (Number(r.actualCost) || 0), 0);

    return {
      live,
      queue,
      pool,
      week,
      weekTotal: week.reduce((sum, d) => sum + d.count, 0),
      weekMax: Math.max(1, ...week.map((d) => d.count)),
      monthSpend,
      doneToday: myDone.filter((r) => sameDay(r.completedAt, today)).length,
      urgentOpen: open.filter((r) => r.priority === "urgent" || r.priority === "high").length,
      openCount: open.length,
      categories: Object.entries(countBy(open, "category")).sort((a, b) => b[1] - a[1]),
      statuses: Object.entries(countBy(requests, "status")),
      total: requests.length,
    };
  }, [data, userId]);

  const first = !data && loading;

  const stats = [
    { icon: Wrench, label: "My active jobs", value: view.live.length + view.queue.length, note: `${view.live.length} in progress` },
    { icon: CheckCircle2, label: "Resolved today", value: view.doneToday, note: `${view.weekTotal} this week` },
    { icon: Inbox, label: "Open requests", value: view.pool.length, note: "waiting for a technician", alert: view.pool.length > 0 },
    { icon: Flame, label: "Urgent and high", value: view.urgentOpen, note: `${view.openCount} open in total`, alert: view.urgentOpen > 0 },
  ];

  const spotlight = view.live[0] ?? view.queue[0] ?? view.pool[0] ?? null;
  const spotlightKind = view.live[0] ? "live" : view.queue[0] ? "next" : view.pool[0] ? "open" : "none";

  const busy = (job) => actions.busyId !== null && actions.busyId === idOf(job);
  const locked = actions.busyId !== null;

  const spinner = <LoaderCircle size={15} className={styles.spin} />;

  const renderRow = (job, kind) => {
    const Icon = categoryIcon(job.category);

    return (
      <li key={idOf(job)} className={styles.row} data-priority={job.priority}>
        <span className={styles.rowIcon} aria-hidden="true"><Icon size={17} strokeWidth={1.6} /></span>

        <div className={styles.rowText}>
          <strong>{job.title}</strong>
          <small>
            {roomLabel(job)} · {categoryLabel(job.category)} · {timeAgo(reportedTime(job))}
          </small>
        </div>

        <div className={styles.rowEnd}>
          <PriorityBadge priority={job.priority} />

          {kind === "live" && (
            <button type="button" className="btn btn-primary btn-sm btn-pill" disabled={locked} onClick={() => actions.askComplete(job)}>
              <CheckCheck size={15} /> Resolve
            </button>
          )}

          {kind === "queue" && (
            <button type="button" className="btn btn-primary btn-sm btn-pill" disabled={locked} onClick={() => actions.start(job)}>
              {busy(job) ? spinner : <Play size={15} />} Start
            </button>
          )}

          {kind === "open" && (
            <button type="button" className="btn btn-secondary btn-sm btn-pill" disabled={locked} onClick={() => actions.accept(job)}>
              {busy(job) && actions.busyKind === "accept" ? spinner : <CheckCheck size={15} />} Accept
            </button>
          )}

          <button type="button" className={styles.iconBtn} onClick={() => setDetails(job)} aria-label={`View details for ${job.title}`}>
            <Eye size={16} />
          </button>
        </div>
      </li>
    );
  };

  const myQueue = [...view.live, ...view.queue];

  return (
    <div className={styles.page}>
      <Masthead
        eyebrow={todayLabel}
        title={`${greetingFor(now.getHours())},`}
        accent={`${firstName}.`}
        subtitle={
first
              ? "Checking the repair board…"
              : view.live.length
                ? `You have ${view.live.length} job${view.live.length > 1 ? "s" : ""} in progress and ${view.queue.length} waiting to start.`
                : view.queue.length
                  ? `${view.queue.length} job${view.queue.length > 1 ? "s are" : " is"} assigned to you and waiting to start.`
                  : view.pool.length
                    ? `Nothing is assigned to you yet. ${view.pool.length} open request${view.pool.length > 1 ? "s are" : " is"} waiting for a technician.`
                    : "The repair board is clear. Report anything you notice while walking the property."
        }
        actions={
          <>
            <Link to="/maintenance/jobs" className="btn btn-primary btn-pill">
              <ClipboardList size={16} /> My jobs
            </Link>
            <button type="button" className="btn btn-secondary btn-pill" onClick={() => setReporting(true)}>
              <Plus size={16} /> Report issue
            </button>
            <button
              type="button"
              className={styles.refresh}
              onClick={() => refetch()}
              disabled={loading}
              aria-label="Refresh dashboard"
              title="Refresh"
            >
              <RefreshCw size={16} className={loading ? styles.spin : undefined} />
            </button>
          </>
        }
      />

        <aside className={styles.ticket} data-kind={spotlightKind} aria-live="polite">
          <span className={styles.ticketGlow} aria-hidden="true" />
          <div className={styles.ticketBody}>
            <p className={styles.ticketLabel}>
              {spotlightKind === "live" && "Now on site"}
              {spotlightKind === "next" && "Up next for you"}
              {spotlightKind === "open" && "Needs a technician"}
              {spotlightKind === "none" && "Repair board"}
            </p>

            {spotlight ? (
              <>
                <h2>{spotlight.title}</h2>
                <p className={styles.ticketMeta}>
                  <MapPin size={14} /> {roomLabel(spotlight)}
                  <span aria-hidden="true">·</span>
                  {spotlight.requestNumber}
                </p>
                <p className={styles.ticketDesc}>{spotlight.description}</p>

                <div className={styles.ticketFoot}>
                  {spotlightKind === "live" && spotlight.startedAt && (
                    <span className={styles.timer}><Clock3 size={14} /> {durationBetween(spotlight.startedAt)} on site</span>
                  )}
                  <PriorityBadge priority={spotlight.priority} />
                  <button type="button" className={styles.link} onClick={() => setDetails(spotlight)}>
                    Details
                  </button>
                  {spotlightKind === "live" && (
                    <button type="button" className="btn btn-primary btn-sm btn-pill" disabled={locked} onClick={() => actions.askComplete(spotlight)}>
                      <CheckCheck size={15} /> Mark resolved
                    </button>
                  )}
                  {spotlightKind === "next" && (
                    <button type="button" className="btn btn-primary btn-sm btn-pill" disabled={locked} onClick={() => actions.start(spotlight)}>
                      {busy(spotlight) ? spinner : <Play size={15} />} Start work
                    </button>
                  )}
                  {spotlightKind === "open" && (
                    <button type="button" className="btn btn-primary btn-sm btn-pill" disabled={locked} onClick={() => actions.accept(spotlight)}>
                      {busy(spotlight) && actions.busyKind === "accept" ? spinner : <CheckCheck size={15} />} Accept job
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h2>{first ? "Loading…" : "All clear"}</h2>
                <p className={styles.ticketDesc}>
                  {first ? "Fetching the latest requests." : "No open repairs right now. New requests appear here the moment they are reported."}
                </p>
              </>
            )}
          </div>
        </aside>

      {error && (
        <div className={styles.error} role="alert">
          <AlertTriangle size={18} />
          <p>{error}</p>
          <button type="button" className="btn btn-secondary btn-sm btn-pill" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      )}

      <section className={styles.stats} aria-label="Summary">
        {stats.map(({ icon: Icon, label, value, note, alert }, index) => (
          <article key={label} className={styles.stat} data-alert={Boolean(alert)} style={{ "--delay": `${index * 70}ms` }}>
            <span className={styles.statIcon} aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span>
            <div>
              <strong>{first ? "–" : value}</strong>
              <span>{label}</span>
              <small>{note}</small>
            </div>
          </article>
        ))}
      </section>

      <div className={styles.cols}>
        <section className={styles.panel}>
          <header className={styles.panelHead}>
            <h2>My queue</h2>
            <Link to="/maintenance/jobs">All my jobs <ArrowUpRight size={14} /></Link>
          </header>

          {first ? (
            <div className={styles.skeleton}><span /><span /><span /></div>
          ) : myQueue.length === 0 ? (
            <p className={styles.empty}>Nothing assigned to you. Accept a request from the open list.</p>
          ) : (
            <ul className={styles.list}>
              {view.live.slice(0, 4).map((job) => renderRow(job, "live"))}
              {view.queue.slice(0, 6).map((job) => renderRow(job, "queue"))}
            </ul>
          )}
        </section>

        <section className={styles.panel}>
          <header className={styles.panelHead}>
            <h2>Open requests</h2>
            <Link to="/maintenance/requests">All requests <ArrowUpRight size={14} /></Link>
          </header>

          {first ? (
            <div className={styles.skeleton}><span /><span /><span /></div>
          ) : view.pool.length === 0 ? (
            <p className={styles.empty}>Every request has a technician. Nice work.</p>
          ) : (
            <ul className={styles.list}>{view.pool.slice(0, 6).map((job) => renderRow(job, "open"))}</ul>
          )}

          {view.pool.length > 6 && <p className={styles.more}>+ {view.pool.length - 6} more in All requests</p>}
        </section>
      </div>

      <div className={styles.cols}>
        <section className={`${styles.panel} ${styles.fill}`}>
          <header className={styles.panelHead}>
            <h2>Resolved this week</h2>
            <span className={styles.chip}>{money(view.monthSpend)} this month</span>
          </header>

          <AreaChart
            className={chartStyles.bare}
            height={210}
            data={view.week.map((day) => ({ label: day.label, value: day.count }))}
            formatValue={(n) => `${n} resolved`}
            formatTick={(n) => String(Math.round(n))}
            stats={[{ label: "This week", value: view.weekTotal }, { label: "Today", value: view.doneToday }]}
          />
        </section>

        <section className={styles.panel}>
          <header className={styles.panelHead}>
            <h2>Open issues by category</h2>
            <span className={styles.chip}>{view.openCount} open</span>
          </header>

          {view.categories.length === 0 ? (
            <p className={styles.empty}>No open issues at the moment.</p>
          ) : (
            <DonutChart
              className={chartStyles.bare}
              size={150}
              centerLabel="Open"
              data={view.categories.map(([category, count]) => ({ label: categoryLabel(category), key: category, value: count }))}
            />
          )}

          {view.statuses.length > 0 && (
            <ul className={styles.statusRow} aria-label="Requests by status">
              {view.statuses.map(([status, count]) => (
                <li key={status} data-status={status}>
                  <strong>{count}</strong> {statusLabel(status)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data?.totalRequests > (data?.requests?.length ?? 0) && (
        <p className={styles.notice}>
          Figures use the latest {data.requests.length} of {data.totalRequests} requests.
        </p>
      )}

      <JobDetailModal
        request={details}
        userId={userId}
        busyId={actions.busyId}
        onClose={() => setDetails(null)}
        onAccept={actions.accept}
        onStart={actions.start}
        onComplete={actions.askComplete}
      />

      <ReportIssueModal open={reporting} onClose={() => setReporting(false)} onCreated={() => refetch()} />

      <CompleteJobModal
        request={actions.completing}
        saving={actions.saving}
        error={actions.completeError}
        onClose={actions.closeComplete}
        onSubmit={actions.complete}
      />
    </div>
  );
}
