import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, History, Inbox, Play, Sparkles, UserCheck, Users } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { completeCleaningTask, getMyCompletedTasks, getOpenCleaningTasks, startCleaningTask } from "../../api/housekeepingApi";
import {
  Button,
  EmptyBlock,
  ErrorBlock,
  Field,
  LiveDot,
  Notice,
  PageHero,
  Pill,
  RefreshButton,
  SearchField,
  Segmented,
  Sheet,
  SkeletonGrid,
  StatTile,
} from "./HousekeepingKit";
import {
  PRIORITY_META,
  PRIORITY_OPTIONS,
  ROOM_RELEASING_TASKS,
  TASK_STATUS_META,
  TASK_TYPE_LABEL,
  canCompleteTask,
  canStartTask,
  compareOpenTasks,
  formatDate,
  idOf,
  isOverdue,
  isToday,
  taskIsMine,
  timeAgo,
  titleCase,
  toTime,
  toneStyle,
  useAutoRefresh,
  userIdOf,
} from "./housekeepingUtils";
import styles from "./CleaningTasks.module.css";

const loadTasks = async () => {
  const [open, done] = await Promise.all([getOpenCleaningTasks(), getMyCompletedTasks()]);
  return { open: open.tasks, done: done.tasks, doneTotal: done.totalTasks, loadedAt: Date.now() };
};

const initialsOf = (name) =>
  String(name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

const EMPTY_COPY = {
  mine: ["No rooms on your list", "Check the unassigned pool, any housekeeper can pick those up."],
  pool: ["The pool is empty", "Every cleaning task already has an owner. Nice teamwork."],
  team: ["Nothing else is running", "Tasks assigned to your colleagues appear here (view only)."],
  history: ["No finished tasks yet", "Rooms you complete will be listed here."],
};

function TaskCard({ task, index, userId, busyId, onStart, onFinish, onDetails }) {
  const id = idOf(task);
  const status = TASK_STATUS_META[task.status] ?? TASK_STATUS_META.pending;
  const priority = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
  const mine = taskIsMine(task, userId);
  const unassigned = !task.assignedTo;
  const overdue = isOverdue(task);
  const rowBusy = busyId === id;
  const assigneeName = task.assignedTo?.name;

  return (
    <article
      className={styles.card}
      style={{ ...toneStyle(priority.tone), "--i": Math.min(index, 12) }}
      data-running={task.status === "in_progress" || undefined}
    >
      <header className={styles.head}>
        <div className={styles.room}>
          <small>Room</small>
          <strong>{task.room?.roomNumber ?? "–"}</strong>
        </div>
        <div className={styles.headPills}>
          <Pill tone={status.tone} dot>
            {status.label}
          </Pill>
          {overdue && <Pill tone="bad">Overdue</Pill>}
        </div>
      </header>

      <h3 className={styles.type}>{TASK_TYPE_LABEL[task.taskType] ?? titleCase(task.taskType)}</h3>
      <div className={styles.chips}>
        <Pill tone={priority.tone}>{priority.label} priority</Pill>
        <span>Floor {task.room?.floor ?? "–"}</span>
        <span>{task.taskNumber}</span>
      </div>

      {task.description && <p className={styles.desc}>{task.description}</p>}

      <dl className={styles.meta}>
        <div>
          <dt>Scheduled</dt>
          <dd>{formatDate(task.scheduledDate, true)}</dd>
        </div>
        <div>
          <dt>{task.status === "completed" ? "Completed" : "Started"}</dt>
          <dd>
            {task.status === "completed"
              ? formatDate(task.completedAt, true)
              : task.startedAt
                ? timeAgo(task.startedAt)
                : "Not yet"}
          </dd>
        </div>
      </dl>

      <div className={styles.owner}>
        <span className={styles.avatar} data-empty={unassigned || undefined}>
          {unassigned ? "?" : initialsOf(assigneeName)}
        </span>
        <span>{unassigned ? "Unassigned, first to start owns it" : mine ? "Assigned to you" : `Assigned to ${assigneeName ?? "a colleague"}`}</span>
      </div>

      <footer className={styles.foot}>
        <Button variant="ghost" size="sm" onClick={() => onDetails(task)}>
          Details
        </Button>
        {canStartTask(task, userId) && (
          <Button icon={Play} loading={rowBusy} disabled={busyId !== null} onClick={() => onStart(task)}>
            {unassigned ? "Claim & start" : "Start cleaning"}
          </Button>
        )}
        {canCompleteTask(task, userId) && (
          <Button icon={CheckCircle2} disabled={busyId !== null} onClick={() => onFinish(task)}>
            Complete
          </Button>
        )}
      </footer>
    </article>
  );
}

export default function CleaningTasks() {
  const { user } = useAuth() ?? {};
  const userId = userIdOf(user);

  const { data, loading, error, refetch } = useFetch(loadTasks, []);
  useAutoRefresh(refetch);

  const [tab, setTab] = useState(null);
  const [priority, setPriority] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [finishing, setFinishing] = useState(null);
  const [notes, setNotes] = useState("");
  const [viewing, setViewing] = useState(null);

  const groups = useMemo(() => {
    const open = data?.open ?? [];
    return {
      mine: open.filter((t) => taskIsMine(t, userId)).sort(compareOpenTasks),
      pool: open.filter((t) => !t.assignedTo).sort(compareOpenTasks),
      team: open.filter((t) => t.assignedTo && !taskIsMine(t, userId)).sort(compareOpenTasks),
      history: [...(data?.done ?? [])].sort((a, b) => toTime(b.completedAt) - toTime(a.completedAt)),
    };
  }, [data, userId]);

  const activeTab = tab ?? (groups.mine.length === 0 && groups.pool.length > 0 ? "pool" : "mine");

  const stats = useMemo(
    () => ({
      mine: groups.mine.length,
      running: groups.mine.filter((t) => t.status === "in_progress").length,
      pool: groups.pool.length,
      overdue: [...groups.mine, ...groups.pool].filter(isOverdue).length,
      doneToday: groups.history.filter((t) => isToday(t.completedAt)).length,
    }),
    [groups]
  );

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return groups[activeTab].filter((task) => {
      if (priority !== "all" && task.priority !== priority) return false;
      if (!query) return true;
      const haystack = `${task.taskNumber ?? ""} ${task.room?.roomNumber ?? ""} ${TASK_TYPE_LABEL[task.taskType] ?? ""} ${task.description ?? ""} ${task.assignedTo?.name ?? ""}`;
      return haystack.toLowerCase().includes(query);
    });
  }, [groups, activeTab, priority, search]);

  const initialLoad = loading && !data;
  const busy = busyId !== null;

  const startTask = async (task) => {
    setBusyId(idOf(task));
    try {
      await startCleaningTask(idOf(task));
      toast.success(`Room ${task.room?.roomNumber ?? ""} started. Good luck!`);
      setTab("mine");
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      await refetch();
    } finally {
      setBusyId(null);
    }
  };

  const openFinish = (task) => {
    setFinishing(task);
    setNotes(task.notes ?? "");
  };

  const finishTask = async (event) => {
    event?.preventDefault();
    if (!finishing || busy) return;
    setBusyId(idOf(finishing));
    try {
      await completeCleaningTask(idOf(finishing), notes.trim());
      toast.success(`Room ${finishing.room?.roomNumber ?? ""} completed. Great work!`);
      setFinishing(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const releasesRoom = ROOM_RELEASING_TASKS.includes(finishing?.taskType);

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow="Housekeeping"
        title="Cleaning"
        accent="tasks"
        subtitle="Start a room when you walk in, complete it when it is guest-ready. Tasks nobody owns yet sit in the pool, the first housekeeper to start one gets it."
        actions={
          <>
            <RefreshButton onClick={() => refetch()} loading={loading && Boolean(data)} />
            <LiveDot at={data?.loadedAt} />
          </>
        }
      />

      <div className={styles.stats}>
        <StatTile index={0} icon={ClipboardCheck} label="My open tasks" value={stats.mine} tone="info" loading={initialLoad} />
        <StatTile index={1} icon={Sparkles} label="In progress" value={stats.running} tone="gold" loading={initialLoad} />
        <StatTile index={2} icon={Inbox} label="In the pool" value={stats.pool} tone={stats.pool ? "warn" : "ok"} hint="Unassigned" loading={initialLoad} />
        <StatTile index={3} icon={AlertTriangle} label="Overdue" value={stats.overdue} tone={stats.overdue ? "bad" : "ok"} loading={initialLoad} />
        <StatTile index={4} icon={CheckCircle2} label="Done today" value={stats.doneToday} tone="ok" loading={initialLoad} />
      </div>

      <div className={styles.toolbar}>
        <Segmented
          label="Task group"
          value={activeTab}
          onChange={setTab}
          options={[
            { value: "mine", label: "My tasks", count: groups.mine.length },
            { value: "pool", label: "Pool", count: groups.pool.length },
            { value: "team", label: "Team", count: groups.team.length },
            { value: "history", label: "History", count: groups.history.length },
          ]}
        />
        <label className={styles.select}>
          <span className={styles.srOnly}>Priority</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label="Filter by priority">
            <option value="all">Any priority</option>
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.searchWrap}>
          <SearchField value={search} onChange={setSearch} placeholder="Search room, task or type" />
        </div>
      </div>

      {initialLoad && <SkeletonGrid count={3} height={300} />}
      {!initialLoad && error && !data && <ErrorBlock message={error} onRetry={refetch} />}
      {error && data && <Notice tone="bad">Could not refresh: {error}. Showing the last loaded data.</Notice>}

      {data && activeTab === "history" && data.doneTotal > data.done.length && (
        <Notice tone="info">
          Showing your latest {data.done.length} of {data.doneTotal} completed tasks.
        </Notice>
      )}

      {data && shown.length === 0 && (
        <EmptyBlock
          icon={activeTab === "team" ? Users : activeTab === "history" ? History : activeTab === "pool" ? Inbox : UserCheck}
          title={groups[activeTab].length === 0 ? EMPTY_COPY[activeTab][0] : "Nothing matches your filters"}
          text={groups[activeTab].length === 0 ? EMPTY_COPY[activeTab][1] : "Try another priority or clear the search."}
        />
      )}

      {data && shown.length > 0 && (
        <div className={styles.grid}>
          {shown.map((task, index) => (
            <TaskCard
              key={idOf(task) ?? index}
              task={task}
              index={index}
              userId={userId}
              busyId={busyId}
              onStart={startTask}
              onFinish={openFinish}
              onDetails={setViewing}
            />
          ))}
        </div>
      )}

      <Sheet
        open={Boolean(finishing)}
        size="sm"
        icon={CheckCircle2}
        busy={busy}
        title={`Complete room ${finishing?.room?.roomNumber ?? ""}`}
        subtitle={finishing?.taskNumber}
        onClose={() => setFinishing(null)}
        footer={
          <>
            <Button variant="soft" onClick={() => setFinishing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button icon={CheckCircle2} loading={busy} onClick={finishTask}>
              Mark complete
            </Button>
          </>
        }
      >
        <form onSubmit={finishTask} className={styles.form} noValidate>
          <p className={styles.formNote}>
            {releasesRoom
              ? "When you finish, the room is released and marked Available again (unless a guest is checked in)."
              : "Confirm the work is done. You can leave a short note for the team."}
          </p>
          <Field label="Completion notes" hint="Optional. Example: replaced towels, reported a broken lamp.">
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} maxLength={500} placeholder="Anything the next shift should know" />
          </Field>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(viewing)}
        icon={Sparkles}
        title={`Room ${viewing?.room?.roomNumber ?? "–"}`}
        subtitle={viewing ? `${viewing.taskNumber} · ${TASK_TYPE_LABEL[viewing.taskType] ?? titleCase(viewing.taskType)}` : ""}
        onClose={() => setViewing(null)}
        footer={
          <Button variant="soft" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <>
            <div className={styles.detailPills}>
              <Pill tone={TASK_STATUS_META[viewing.status]?.tone} dot>
                {TASK_STATUS_META[viewing.status]?.label ?? titleCase(viewing.status)}
              </Pill>
              <Pill tone={PRIORITY_META[viewing.priority]?.tone}>{PRIORITY_META[viewing.priority]?.label ?? titleCase(viewing.priority)} priority</Pill>
              {isOverdue(viewing) && <Pill tone="bad">Overdue</Pill>}
            </div>
            {viewing.description && <p className={styles.detailText}>{viewing.description}</p>}
            <ol className={styles.timeline}>
              <li>
                <Clock size={14} />
                <div>
                  <strong>Created</strong>
                  <span>
                    {formatDate(viewing.createdAt, true)}
                    {viewing.createdBy?.name ? ` by ${viewing.createdBy.name}` : " automatically"}
                  </span>
                </div>
              </li>
              <li>
                <Clock size={14} />
                <div>
                  <strong>Scheduled for</strong>
                  <span>{formatDate(viewing.scheduledDate, true)}</span>
                </div>
              </li>
              <li>
                <UserCheck size={14} />
                <div>
                  <strong>Owner</strong>
                  <span>{viewing.assignedTo?.name ?? "Nobody yet"}</span>
                </div>
              </li>
              <li data-done={Boolean(viewing.startedAt) || undefined}>
                <Play size={14} />
                <div>
                  <strong>Started</strong>
                  <span>{viewing.startedAt ? formatDate(viewing.startedAt, true) : "Not started"}</span>
                </div>
              </li>
              <li data-done={Boolean(viewing.completedAt) || undefined}>
                <CheckCircle2 size={14} />
                <div>
                  <strong>Completed</strong>
                  <span>{viewing.completedAt ? formatDate(viewing.completedAt, true) : "Not completed"}</span>
                </div>
              </li>
            </ol>
            {viewing.notes && (
              <p className={styles.detailNote}>
                <strong>Notes</strong>
                {viewing.notes}
              </p>
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}