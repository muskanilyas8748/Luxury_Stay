import { useState } from "react";
import { AlertTriangle, Plus, RefreshCw, Search, UserRound, Wrench, X } from "lucide-react";

import Pagination from "../../components/common/Pagination/Pagination";
import { useAuth } from "../../hooks/useAuth";
import { useDebounce } from "../../hooks/useDebounce";
import { useFetch } from "../../hooks/useFetch";
import { getMaintenanceRequests } from "../../api/maintenanceApi";

import CompleteJobModal from "./CompleteJobModal";
import JobCard from "./JobCard";
import JobDetailModal from "./JobDetailModal";
import ReportIssueModal from "./ReportIssueModal";
import { useJobActions } from "./useJobActions";
import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  categoryLabel,
  idOf,
  priorityLabel,
  statusLabel,
} from "./maintenanceUtils";
import styles from "./AllRequests.module.css";
import Masthead from "../../components/common/Masthead/Masthead";

const PAGE_SIZES = [6, 12, 24, 48];

export default function AllRequests() {
  const { user } = useAuth() ?? {};
  const userId = user?.id ?? user?._id;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [search, setSearch] = useState("");

  const debouncedSearch = useDebounce(search.trim(), 400);

  const { data, loading, error, refetch } = useFetch(
    () =>
      getMaintenanceRequests({
        page,
        limit,
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(category ? { category } : {}),
        ...(mineOnly && userId ? { assignedTo: userId } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      }),
    [page, limit, status, priority, category, mineOnly, userId, debouncedSearch]
  );

  const actions = useJobActions(() => refetch());

  const [details, setDetails] = useState(null);
  const [reporting, setReporting] = useState(false);

  const requests = data?.requests ?? [];
  const total = data?.totalRequests ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  const first = loading && !data;
  const filtered = Boolean(status || priority || category || mineOnly || debouncedSearch);

  const change = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setStatus("");
    setPriority("");
    setCategory("");
    setMineOnly(false);
    setSearch("");
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <Masthead
        eyebrow="Repair board"
        title="All"
        accent="requests"
        subtitle="Every repair reported across the hotel. Accept a pending request to make it yours, then start work."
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

      <section className={styles.filters} aria-label="Filters">
        <label className={styles.search}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            placeholder="Search by request number"
            aria-label="Search by request number"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>

        <select value={status} onChange={change(setStatus)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>{statusLabel(value)}</option>
          ))}
        </select>

        <select value={priority} onChange={change(setPriority)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>{priorityLabel(value)}</option>
          ))}
        </select>

        <select value={category} onChange={change(setCategory)} aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((value) => (
            <option key={value} value={value}>{categoryLabel(value)}</option>
          ))}
        </select>

        <button
          type="button"
          className={styles.toggle}
          aria-pressed={mineOnly}
          data-active={mineOnly}
          onClick={() => {
            setMineOnly((value) => !value);
            setPage(1);
          }}
        >
          <UserRound size={15} /> Assigned to me
        </button>

        {filtered && (
          <button type="button" className={styles.clear} onClick={clearFilters}>
            <X size={14} /> Clear
          </button>
        )}
      </section>

      {!first && !error && (
        <p className={styles.count} aria-live="polite">
          {total} request{total === 1 ? "" : "s"}
          {filtered ? " match your filters" : " in total"}
        </p>
      )}

      {first && (
        <div className={styles.grid} aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((n) => (<span key={n} className={styles.skeleton} />))}
        </div>
      )}

      {!first && error && (
        <div className={styles.state} data-tone="error" role="alert">
          <AlertTriangle size={28} strokeWidth={1.5} />
          <h2>Could not load requests</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary btn-pill" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {!first && !error && requests.length === 0 && (
        <div className={styles.state}>
          <Wrench size={30} strokeWidth={1.4} />
          <h2>{filtered ? "No requests match" : "No maintenance requests yet"}</h2>
          <p>
            {filtered
              ? "Try removing a filter or searching another request number."
              : "When someone reports an issue it will appear here."}
          </p>
          {filtered && (
            <button type="button" className="btn btn-secondary btn-pill" onClick={clearFilters}>Clear filters</button>
          )}
        </div>
      )}

      {!first && !error && requests.length > 0 && (
        <div className={styles.grid} data-refreshing={loading}>
          {requests.map((request, index) => (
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

      {!first && !error && total > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={total}
          limit={limit}
          limits={PAGE_SIZES}
          onPageChange={setPage}
          onLimitChange={(value) => {
            setLimit(value);
            setPage(1);
          }}
        />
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
