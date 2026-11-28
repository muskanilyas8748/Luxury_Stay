import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, ArrowUpRight, BedDouble, CheckCircle2, ClipboardCheck, ConciergeBell, Inbox, Play, Sparkles, Wrench } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { getMyCompletedTasks, getOpenCleaningTasks, getOpenServiceRequests, getRoomBoard, startCleaningTask } from "../../api/housekeepingApi";
import { getAllMaintenanceRequests } from "../../api/maintenanceApi";
import { Button, EmptyBlock, LiveDot, Notice, PageHero, Pill, StatTile } from "./HousekeepingKit";
import {
  MAINTENANCE_OPEN,
  PRIORITY_META,
  ROOM_STATUS_META,
  ROOM_STATUS_ORDER,
  SERVICE_STATUS_META,
  SERVICE_TYPE_META,
  TASK_STATUS_META,
  TASK_TYPE_LABEL,
  canStartTask,
  compareOpenServices,
  compareOpenTasks,
  greetingFor,
  idOf,
  isOverdue,
  isToday,
  serviceIsMine,
  taskIsMine,
  titleCase,
  toneStyle,
  useAutoRefresh,
  userIdOf,
} from "./housekeepingUtils";
import DonutChart from "../../components/charts/DonutChart";
import chartStyles from "../../components/charts/Charts.module.css";
import styles from "./HousekeepingDashboard.module.css";

async function loadDashboard() {
  const results = await Promise.allSettled([
    getOpenCleaningTasks(),
    getMyCompletedTasks(),
    getRoomBoard(),
    getOpenServiceRequests(),
    getAllMaintenanceRequests(),
  ]);
  const [open, done, board, services, issues] = results;
  const failed = results.filter((result) => result.status === "rejected");

  return {
    openTasks: open.status === "fulfilled" ? open.value.tasks : [],
    doneTasks: done.status === "fulfilled" ? done.value.tasks : [],
    summary: board.status === "fulfilled" ? board.value.summary : null,
    services: services.status === "fulfilled" ? services.value.requests : [],
    issues: issues.status === "fulfilled" ? issues.value.requests : [],
    failed: failed.length,
    allFailed: failed.length === results.length,
    firstError: failed[0]?.reason ?? null,
    loadedAt: Date.now(),
  };
}

function ProgressRing({ done, total }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <div className={styles.ring} role="img" aria-label={`${done} of ${total} tasks done today`}>
      <svg viewBox="0 0 128 128">
        <defs>
          <linearGradient id="hkRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4e8de" />
            <stop offset="100%" stopColor="#8e6440" />
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r={radius} className={styles.ringTrack} />
        <circle
          cx="64"
          cy="64"
          r={radius}
          className={styles.ringValue}
          style={{ strokeDasharray: circumference, strokeDashoffset: circumference * (1 - ratio) }}
        />
      </svg>
      <div>
        <strong>{Math.round(ratio * 100)}%</strong>
        <span>
          {done} of {total} done
        </span>
      </div>
    </div>
  );
}

export default function HousekeepingDashboard() {
  const { user } = useAuth() ?? {};
  const userId = userIdOf(user);

  const { data, loading, error, refetch } = useFetch(loadDashboard, []);
  useAutoRefresh(refetch);

  const [busyId, setBusyId] = useState(null);

  const firstName = String(user?.name ?? "").split(" ")[0] || "there";
  const todayLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const view = useMemo(() => {
    const openTasks = data?.openTasks ?? [];
    const mine = openTasks.filter((t) => taskIsMine(t, userId)).sort(compareOpenTasks);
    const pool = openTasks.filter((t) => !t.assignedTo).sort(compareOpenTasks);
    const doneToday = (data?.doneTasks ?? []).filter((t) => isToday(t.completedAt)).length;
    const myServices = (data?.services ?? []).filter((r) => serviceIsMine(r, userId)).sort(compareOpenServices);
    const summary = data?.summary ?? null;
    const roomTotal = summary ? Object.values(summary).reduce((sum, n) => sum + n, 0) : 0;

    return {
      mine,
      pool,
      doneToday,
      myServices,
      summary,
      roomTotal,
      running: mine.filter((t) => t.status === "in_progress").length,
      overdue: [...mine, ...pool].filter(isOverdue).length,
      openIssues: (data?.issues ?? []).filter((i) => MAINTENANCE_OPEN.includes(i.status)).length,
    };
  }, [data, userId]);

  const initialLoad = loading && !data;
  const next = view.mine[0] ?? view.pool[0] ?? null;

  const startTask = async (task) => {
    setBusyId(idOf(task));
    try {
      await startCleaningTask(idOf(task));
      toast.success(`Room ${task.room?.roomNumber ?? ""} started. Good luck!`);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      await refetch();
    } finally {
      setBusyId(null);
    }
  };

  const subtitle = initialLoad
    ? "Loading your shift…"
    : view.mine.length + view.pool.length === 0
      ? "Everything is spotless. No cleaning tasks are waiting right now."
      : `You have ${view.mine.length} room${view.mine.length === 1 ? "" : "s"} on your list and ${view.pool.length} waiting in the pool.`;

  if (error && !data) {
    return (
      <div className={styles.page}>
        <PageHero eyebrow={todayLabel} title="Housekeeping" accent="dashboard" />
        <div className={styles.fail} role="alert">
          <AlertTriangle size={22} />
          <p>{error}</p>
          <Button variant="soft" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow={todayLabel}
        title={`${greetingFor()},`}
        accent={`${firstName}.`}
        subtitle={subtitle}
        actions={
          <>
            {next && canStartTask(next, userId) ? (
              <Button icon={Play} loading={busyId === idOf(next)} disabled={busyId !== null} onClick={() => startTask(next)}>
                {next.assignedTo ? "Start next room" : "Claim next room"} · {next.room?.roomNumber ?? "–"}
              </Button>
            ) : (
              <Link to="/housekeeping/tasks" className={styles.linkBtn} data-primary="true">
                <Sparkles size={16} /> My tasks
              </Link>
            )}
            <Link to="/housekeeping/rooms" className={styles.linkBtn}>
              <BedDouble size={16} /> Room board
            </Link>
            <LiveDot at={data?.loadedAt} />
          </>
        }
        aside={<ProgressRing done={view.doneToday} total={view.doneToday + view.mine.length} />}
      />

      {data?.failed > 0 && !loading && <Notice tone="warn">Some figures could not be loaded, so a few cards may show zero.</Notice>}

      <div className={styles.stats}>
        <StatTile index={0} icon={ClipboardCheck} label="My open tasks" value={view.mine.length} tone="info" loading={initialLoad} />
        <StatTile index={1} icon={Sparkles} label="In progress" value={view.running} tone="gold" loading={initialLoad} />
        <StatTile index={2} icon={Inbox} label="Pool waiting" value={view.pool.length} tone={view.pool.length ? "warn" : "ok"} hint="Unassigned" loading={initialLoad} />
        <StatTile index={3} icon={AlertTriangle} label="Overdue" value={view.overdue} tone={view.overdue ? "bad" : "ok"} loading={initialLoad} />
        <StatTile index={4} icon={CheckCircle2} label="Done today" value={view.doneToday} tone="ok" loading={initialLoad} />
        <StatTile index={5} icon={Wrench} label="My open issues" value={view.openIssues} tone={view.openIssues ? "warn" : "ok"} loading={initialLoad} />
      </div>

      <div className={styles.cols}>
        <section className={styles.panel} style={{ "--p": 0 }}>
          <header>
            <h2>Up next</h2>
            <Link to="/housekeeping/tasks">
              All tasks <ArrowUpRight size={14} />
            </Link>
          </header>
          {view.mine.length === 0 ? (
            <EmptyBlock icon={Sparkles} title="Your list is clear" text="Pick a room from the pool or check the room board." />
          ) : (
            <ul className={styles.list}>
              {view.mine.slice(0, 5).map((task) => {
                const priority = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                return (
                  <li key={idOf(task)} style={toneStyle(priority.tone)}>
                    <span className={styles.roomNo}>{task.room?.roomNumber ?? "–"}</span>
                    <div>
                      <strong>{TASK_TYPE_LABEL[task.taskType] ?? titleCase(task.taskType)}</strong>
                      <small>
                        Floor {task.room?.floor ?? "–"} · {TASK_STATUS_META[task.status]?.label}
                        {isOverdue(task) ? " · Overdue" : ""}
                      </small>
                    </div>
                    <Pill tone={priority.tone}>{priority.label}</Pill>
                    {canStartTask(task, userId) ? (
                      <Button size="sm" icon={Play} loading={busyId === idOf(task)} disabled={busyId !== null} onClick={() => startTask(task)}>
                        Start
                      </Button>
                    ) : (
                      <Link to="/housekeeping/tasks" className={styles.miniLink}>
                        Continue
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={styles.panel} style={{ "--p": 1 }}>
          <header>
            <h2>Waiting in the pool</h2>
            <Link to="/housekeeping/tasks">
              Open pool <ArrowUpRight size={14} />
            </Link>
          </header>
          {view.pool.length === 0 ? (
            <EmptyBlock icon={Inbox} title="Pool is empty" text="Every cleaning task already has an owner." />
          ) : (
            <ul className={styles.list}>
              {view.pool.slice(0, 5).map((task) => {
                const priority = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                return (
                  <li key={idOf(task)} style={toneStyle(priority.tone)}>
                    <span className={styles.roomNo}>{task.room?.roomNumber ?? "–"}</span>
                    <div>
                      <strong>{TASK_TYPE_LABEL[task.taskType] ?? titleCase(task.taskType)}</strong>
                      <small>Floor {task.room?.floor ?? "–"} · First to start owns it</small>
                    </div>
                    <Pill tone={priority.tone}>{priority.label}</Pill>
                    <Button size="sm" variant="soft" icon={Play} loading={busyId === idOf(task)} disabled={busyId !== null} onClick={() => startTask(task)}>
                      Claim
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {view.pool.length > 5 && <p className={styles.more}>+ {view.pool.length - 5} more in the pool</p>}
        </section>
      </div>

      <div className={styles.cols}>
        <section className={styles.panel} style={{ "--p": 2 }}>
          <header>
            <h2>Hotel rooms right now</h2>
            <Link to="/housekeeping/rooms">
              Room board <ArrowUpRight size={14} />
            </Link>
          </header>
          {!view.summary || view.roomTotal === 0 ? (
            <p className={styles.muted}>{initialLoad ? "Loading rooms…" : "Room status is not available."}</p>
          ) : (
            <DonutChart
              className={chartStyles.bare}
              size={160}
              centerLabel="Rooms"
              data={ROOM_STATUS_ORDER.map((key) => ({ label: ROOM_STATUS_META[key].label, key, value: view.summary[key] ?? 0 }))}
            />
          )}
        </section>

        <section className={styles.panel} style={{ "--p": 3 }}>
          <header>
            <h2>My guest requests</h2>
            <Link to="/housekeeping/requests">
              All requests <ArrowUpRight size={14} />
            </Link>
          </header>
          {view.myServices.length === 0 ? (
            <EmptyBlock icon={ConciergeBell} title="No guest requests" text="Requests assigned to you by a manager appear here." />
          ) : (
            <ul className={styles.list}>
              {view.myServices.slice(0, 4).map((request) => {
                const type = SERVICE_TYPE_META[request.serviceType] ?? SERVICE_TYPE_META.other;
                const TypeIcon = type.icon;
                const status = SERVICE_STATUS_META[request.status];
                return (
                  <li key={idOf(request)} style={toneStyle(status?.tone)}>
                    <span className={styles.roomNo} data-icon="true">
                      <TypeIcon size={18} strokeWidth={1.5} />
                    </span>
                    <div>
                      <strong>{type.label}</strong>
                      <small>
                        Room {request.room?.roomNumber ?? "–"} · {request.guest?.name ?? "Guest"}
                      </small>
                    </div>
                    <Pill tone={status?.tone} dot>
                      {status?.label}
                    </Pill>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <nav className={styles.quick} aria-label="Quick access">
        {[
          { to: "/housekeeping/tasks", label: "Cleaning tasks", icon: Sparkles },
          { to: "/housekeeping/rooms", label: "Room board", icon: BedDouble },
          { to: "/housekeeping/requests", label: "Guest requests", icon: ConciergeBell },
          { to: "/housekeeping/maintenance", label: "Report an issue", icon: Wrench },
        ].map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to}>
            <Icon size={20} strokeWidth={1.4} />
            <span>{label}</span>
            <ArrowUpRight size={14} />
          </Link>
        ))}
      </nav>
    </div>
  );
}