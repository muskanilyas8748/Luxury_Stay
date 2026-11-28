import { useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, Plus, RefreshCw, Search, Wrench } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getMyMaintenanceJobs } from "../../api/maintenanceApi";

import CompleteJobModal from "./CompleteJobModal";
import JobCard from "./JobCard";
import JobDetailModal from "./JobDetailModal";
import ReportIssueModal from "./ReportIssueModal";
import { useJobActions } from "./useJobActions";
import {
  PRIORITIES,
  byUrgency,
  categoryLabel,
  idOf,
  priorityLabel,
  roomLabel,
  timeOf,
} from "./maintenanceUtils";
import styles from "./MyJobs.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

const ACTIVE = ["assigned", "in_progress"];

const TABS = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Resolved" },
  { value: "all", label: "All" },
];

export default function MyJobs() {
  const { user } = useAuth() ?? {};
  const userId = user?.id ?? user?._id;

  const { data, loading, error, refetch } = useFetch(
    () => (userId ? getMyMaintenanceJobs(userId) : Promise.resolve({ requests: [], totalRequests: 0 })),
    [userId]
  );

  const actions = useJobActions(() => refetch());

  const [details, setDetails] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [tab, setTab] = useState("active");
  const [priority, setPriority] = useState("");
  const [search, setSearch] = useState("");

  const jobs = useMemo(() => data?.requests ?? [], [data]);

  const counts = useMemo(
    () => ({
      assigned: jobs.filter((j) => j.status === "assigned").length,
      live: jobs.filter((j) => j.status === "in_progress").length,
      done: jobs.filter((j) => j.status === "completed").length,
      all: jobs.length,
    }),
    [jobs]
  );

  const tabCount = { active: counts.assigned + counts.live, completed: counts.done, all: counts.all };

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();

    return jobs
      .filter((job) => {
        if (tab === "active" && !ACTIVE.includes(job.status)) return false;
        if (tab === "completed" && job.status !== "completed") return false;
        if (priority && job.priority !== priority) return false;
        if (!query) return true;

        const haystack = [job.requestNumber, job.title, roomLabel(job), categoryLabel(job.category)].join(" ").toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) =>
        tab === "completed"
          ? timeOf(b.completedAt ?? b.updatedAt) - timeOf(a.completedAt ?? a.updatedAt)
          : byUrgency(a, b)
      );
  }, [jobs, tab, priority, search]);

  const first = loading && !data;
  const filtering = Boolean(search.trim() || priority);

  return (
    <div className={styles.page}>
      <Masthead
        eyebrow="Repair board"
        title="My"
        accent="jobs"
        subtitle="Repairs assigned to you. Start a job when you reach the room and resolve it once it is fixed."
        actions={
          <>
          <button type="button" className="btn btn-secondary btn-pill" onClick={() => refetch()} disabled={loading}>
            <RefreshCw size={16} className={loading ? styles.spin : undefined} /> Refresh
          </button>
          <button type="button" className="btn btn-primary btn-pill" onClick={() => setReporting(true)}>
            <Plus size={16} /> Report issue
          </button>
          </>
        }
      />

      <section className={styles.stats} aria-label="My job summary">
        <div><strong>{first ? "–" : counts.assigned}</strong><span>Waiting to start</span></div>
        <div data-accent="true"><strong>{first ? "–" : counts.live}</strong><span>In progress</span></div>
        <div><strong>{first ? "–" : counts.done}</strong><span>Resolved</span></div>
        <div><strong>{first ? "–" : counts.all}</strong><span>All my jobs</span></div>
      </section>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Job status">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              data-active={tab === item.value}
              onClick={() => setTab(item.value)}
            >
              {item.label}
              <small>{first ? "–" : tabCount[item.value]}</small>
            </button>
          ))}
        </div>

        <label className={styles.search}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            placeholder="Search number, title, room or category"
            aria-label="Search my jobs"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <select
          className={styles.select}
          value={priority}
          aria-label="Filter by priority"
          onChange={(event) => setPriority(event.target.value)}
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>{priorityLabel(value)}</option>
          ))}
        </select>
      </div>

      {first && (
        <div className={styles.grid} aria-busy="true">
          {[0, 1, 2].map((n) => (<span key={n} className={styles.skeleton} />))}
        </div>
      )}

      {!first && error && (
        <div className={styles.state} data-tone="error" role="alert">
          <AlertTriangle size={28} strokeWidth={1.5} />
          <h2>Could not load your jobs</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary btn-pill" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {!first && !error && data?.totalRequests > jobs.length && (
        <p className={styles.notice}>Showing the latest {jobs.length} of {data.totalRequests} jobs.</p>
      )}

      {!first && !error && shown.length === 0 && (
        <div className={styles.state}>
          {jobs.length === 0 ? <ClipboardList size={30} strokeWidth={1.4} /> : <Wrench size={30} strokeWidth={1.4} />}
          <h2>{jobs.length === 0 ? "No jobs assigned yet" : filtering || tab !== "all" ? "Nothing matches" : "No jobs"}</h2>
          <p>
            {jobs.length === 0
              ? "Accept a request from All requests, or wait for a manager to assign one to you."
              : "Try another tab, priority or search."}
          </p>
        </div>
      )}

      {!first && !error && shown.length > 0 && (
        <div className={styles.grid}>
          {shown.map((request, index) => (
            <JobCard
              key={idOf(request) ?? index}
              request={request}
              userId={userId}
              index={index}
              busyId={actions.busyId}
              busyKind={actions.busyKind}
              onDetails={setDetails}
              onAccept={actions.accept}
              onStart={actions.start}
              onComplete={actions.askComplete}
            />
          ))}
        </div>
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
