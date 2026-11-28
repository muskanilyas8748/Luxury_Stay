import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, ClipboardCheck, Clock, ConciergeBell, History, Phone, Play, Sparkles, UserCheck, Users } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import {
  completeServiceRequest,
  getMyCompletedServiceRequests,
  getOpenServiceRequests,
  startServiceRequest,
} from "../../api/housekeepingApi";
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
  SERVICE_STATUS_META,
  SERVICE_TYPE_META,
  canCompleteService,
  canStartService,
  compareOpenServices,
  formatDate,
  idOf,
  isToday,
  serviceIsMine,
  timeAgo,
  titleCase,
  toTime,
  toneStyle,
  useAutoRefresh,
  userIdOf,
} from "./housekeepingUtils";
import styles from "./GuestRequests.module.css";

const loadRequests = async (userId) => {
  const [open, done] = await Promise.all([getOpenServiceRequests(), getMyCompletedServiceRequests(userId)]);
  return { open: open.requests, done: done.requests, doneTotal: done.totalRequests, loadedAt: Date.now() };
};

const EMPTY_COPY = {
  mine: ["No guest requests for you", "When a manager assigns you a request, it will show up here ready to start."],
  waiting: ["Nothing is waiting", "Every guest request has already been assigned to someone."],
  team: ["Nothing else is open", "Requests assigned to your colleagues appear here (view only)."],
  history: ["No completed requests yet", "Requests you finish will be listed here."],
};

function RequestCard({ request, index, userId, busyId, onStart, onFinish, onDetails }) {
  const id = idOf(request);
  const type = SERVICE_TYPE_META[request.serviceType] ?? SERVICE_TYPE_META.other;
  const TypeIcon = type.icon;
  const status = SERVICE_STATUS_META[request.status] ?? SERVICE_STATUS_META.pending;
  const priority = PRIORITY_META[request.priority] ?? PRIORITY_META.medium;
  const mine = serviceIsMine(request, userId);
  const rowBusy = busyId === id;
  const phone = request.guest?.phone;

  return (
    <article
      className={styles.card}
      style={{ ...toneStyle(priority.tone), "--i": Math.min(index, 12) }}
      data-running={request.status === "in_progress" || undefined}
    >
      <header className={styles.head}>
        <span className={styles.typeIcon}>
          <TypeIcon size={22} strokeWidth={1.5} />
        </span>
        <div className={styles.headText}>
          <h3>{type.label}</h3>
          <small>
            {request.requestNumber} · {timeAgo(request.requestedAt)}
          </small>
        </div>
        <Pill tone={status.tone} dot>
          {status.label}
        </Pill>
      </header>

      <div className={styles.who}>
        <div>
          <small>Guest</small>
          <strong>{request.guest?.name ?? "Guest"}</strong>
        </div>
        <div>
          <small>Room</small>
          <strong>{request.room?.roomNumber ?? "–"}</strong>
        </div>
        <div>
          <small>Qty</small>
          <strong>{request.quantity ?? 1}</strong>
        </div>
      </div>

      <div className={styles.chips}>
        <Pill tone={priority.tone}>{priority.label} priority</Pill>
        {phone && (
          <a className={styles.call} href={`tel:${phone}`}>
            <Phone size={13} /> {phone}
          </a>
        )}
      </div>

      {request.description && <p className={styles.desc}>{request.description}</p>}

      <p className={styles.owner}>
        <UserCheck size={14} />
        {request.assignedTo ? (mine ? "Assigned to you" : `Assigned to ${request.assignedTo.name ?? "a colleague"}`) : "Not assigned yet, a manager assigns it"}
      </p>

      <footer className={styles.foot}>
        <Button variant="ghost" size="sm" onClick={() => onDetails(request)}>
          Details
        </Button>
        {canStartService(request, userId) && (
          <Button icon={Play} loading={rowBusy} disabled={busyId !== null} onClick={() => onStart(request)}>
            Start service
          </Button>
        )}
        {canCompleteService(request, userId) && (
          <Button icon={CheckCircle2} disabled={busyId !== null} onClick={() => onFinish(request)}>
            Complete
          </Button>
        )}
      </footer>
    </article>
  );
}

export default function GuestRequests() {
  const { user } = useAuth() ?? {};
  const userId = userIdOf(user);

  const { data, loading, error, refetch } = useFetch(() => loadRequests(userId), [userId]);
  useAutoRefresh(refetch);

  const [tab, setTab] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [finishing, setFinishing] = useState(null);
  const [notes, setNotes] = useState("");
  const [viewing, setViewing] = useState(null);

  const groups = useMemo(() => {
    const open = data?.open ?? [];
    return {
      mine: open.filter((r) => serviceIsMine(r, userId)).sort(compareOpenServices),
      waiting: open.filter((r) => r.status === "pending").sort(compareOpenServices),
      team: open.filter((r) => r.assignedTo && !serviceIsMine(r, userId)).sort(compareOpenServices),
      history: [...(data?.done ?? [])].sort((a, b) => toTime(b.completedAt) - toTime(a.completedAt)),
    };
  }, [data, userId]);

  const activeTab = tab ?? "mine";

  const stats = useMemo(
    () => ({
      ready: groups.mine.filter((r) => r.status === "accepted").length,
      running: groups.mine.filter((r) => r.status === "in_progress").length,
      waiting: groups.waiting.length,
      doneToday: groups.history.filter((r) => isToday(r.completedAt)).length,
    }),
    [groups]
  );

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return groups[activeTab].filter((request) => {
      if (!query) return true;
      const haystack = `${request.requestNumber ?? ""} ${request.guest?.name ?? ""} ${request.room?.roomNumber ?? ""} ${SERVICE_TYPE_META[request.serviceType]?.label ?? ""} ${request.description ?? ""}`;
      return haystack.toLowerCase().includes(query);
    });
  }, [groups, activeTab, search]);

  const initialLoad = loading && !data;
  const busy = busyId !== null;

  const startRequest = async (request) => {
    setBusyId(idOf(request));
    try {
      await startServiceRequest(idOf(request));
      toast.success("Service started. The guest is waiting for you.");
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      await refetch();
    } finally {
      setBusyId(null);
    }
  };

  const openFinish = (request) => {
    setFinishing(request);
    setNotes(request.notes ?? "");
  };

  const finishRequest = async (event) => {
    event?.preventDefault();
    if (!finishing || busy) return;
    setBusyId(idOf(finishing));
    try {
      await completeServiceRequest(idOf(finishing), notes.trim());
      toast.success("Request completed. Well done!");
      setFinishing(null);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow="Housekeeping"
        title="Guest"
        accent="requests"
        subtitle="Towels, laundry, extra beds and other requests from our guests. A manager assigns each request, then you start it and complete it here."
        actions={
          <>
            <RefreshButton onClick={() => refetch()} loading={loading && Boolean(data)} />
            <LiveDot at={data?.loadedAt} />
          </>
        }
      />

      <div className={styles.stats}>
        <StatTile index={0} icon={ClipboardCheck} label="Ready to start" value={stats.ready} tone="info" loading={initialLoad} />
        <StatTile index={1} icon={Sparkles} label="In progress" value={stats.running} tone="gold" loading={initialLoad} />
        <StatTile index={2} icon={Clock} label="Awaiting manager" value={stats.waiting} tone={stats.waiting ? "warn" : "ok"} hint="Not assigned yet" loading={initialLoad} />
        <StatTile index={3} icon={CheckCircle2} label="Done today" value={stats.doneToday} tone="ok" loading={initialLoad} />
      </div>

      <div className={styles.toolbar}>
        <Segmented
          label="Request group"
          value={activeTab}
          onChange={setTab}
          options={[
            { value: "mine", label: "My requests", count: groups.mine.length },
            { value: "waiting", label: "Waiting", count: groups.waiting.length },
            { value: "team", label: "Team", count: groups.team.length },
            { value: "history", label: "History", count: groups.history.length },
          ]}
        />
        <div className={styles.searchWrap}>
          <SearchField value={search} onChange={setSearch} placeholder="Search guest, room or service" />
        </div>
      </div>

      {initialLoad && <SkeletonGrid count={3} height={300} />}
      {!initialLoad && error && !data && <ErrorBlock message={error} onRetry={refetch} />}
      {error && data && <Notice tone="bad">Could not refresh: {error}. Showing the last loaded data.</Notice>}

      {data && activeTab === "history" && data.doneTotal > data.done.length && (
        <Notice tone="info">
          Showing your latest {data.done.length} of {data.doneTotal} completed requests.
        </Notice>
      )}

      {data && shown.length === 0 && (
        <EmptyBlock
          icon={activeTab === "team" ? Users : activeTab === "history" ? History : ConciergeBell}
          title={groups[activeTab].length === 0 ? EMPTY_COPY[activeTab][0] : "Nothing matches your search"}
          text={groups[activeTab].length === 0 ? EMPTY_COPY[activeTab][1] : "Try a different search."}
        />
      )}

      {data && shown.length > 0 && (
        <div className={styles.grid}>
          {shown.map((request, index) => (
            <RequestCard
              key={idOf(request) ?? index}
              request={request}
              index={index}
              userId={userId}
              busyId={busyId}
              onStart={startRequest}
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
        title="Complete request"
        subtitle={finishing ? `${SERVICE_TYPE_META[finishing.serviceType]?.label ?? titleCase(finishing.serviceType)} · Room ${finishing.room?.roomNumber ?? "–"}` : ""}
        onClose={() => setFinishing(null)}
        footer={
          <>
            <Button variant="soft" onClick={() => setFinishing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button icon={CheckCircle2} loading={busy} onClick={finishRequest}>
              Mark complete
            </Button>
          </>
        }
      >
        <form onSubmit={finishRequest} noValidate>
          <Field label="Completion notes" hint="Optional. Example: delivered 2 extra towels at 3:10 pm.">
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} placeholder="What was delivered or done?" />
          </Field>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(viewing)}
        icon={ConciergeBell}
        title={viewing ? (SERVICE_TYPE_META[viewing.serviceType]?.label ?? titleCase(viewing.serviceType)) : ""}
        subtitle={viewing?.requestNumber}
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
              <Pill tone={SERVICE_STATUS_META[viewing.status]?.tone} dot>
                {SERVICE_STATUS_META[viewing.status]?.label ?? titleCase(viewing.status)}
              </Pill>
              <Pill tone={PRIORITY_META[viewing.priority]?.tone}>{PRIORITY_META[viewing.priority]?.label ?? titleCase(viewing.priority)} priority</Pill>
            </div>
            {viewing.description && <p className={styles.detailText}>{viewing.description}</p>}
            <dl className={styles.detailGrid}>
              <div><dt>Guest</dt><dd>{viewing.guest?.name ?? "–"}</dd></div>
              <div><dt>Phone</dt><dd>{viewing.guest?.phone ?? "–"}</dd></div>
              <div><dt>Room</dt><dd>{viewing.room?.roomNumber ?? "–"}</dd></div>
              <div><dt>Quantity</dt><dd>{viewing.quantity ?? 1}</dd></div>
              <div><dt>Requested</dt><dd>{formatDate(viewing.requestedAt, true)}</dd></div>
              <div><dt>Completed</dt><dd>{viewing.completedAt ? formatDate(viewing.completedAt, true) : "–"}</dd></div>
              <div><dt>Assigned to</dt><dd>{viewing.assignedTo?.name ?? "Not assigned"}</dd></div>
            </dl>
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