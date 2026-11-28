import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, Download, RefreshCw, ScrollText, ShieldCheck, Users } from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import Pagination from "../../components/common/Pagination/Pagination";
import { useFetch } from "../../hooks/useFetch";
import { useDebounce } from "../../hooks/useDebounce";
import { auditApi } from "../../api/extrasApi";
import { formatDateTime } from "../../utils/formatters";
import {
  Chips, EmptyState, ErrorState, Page, Panel, Pill, SearchBox, SelectBox,
  SkeletonRows, Stat, StatGrid, Toolbar, initialOf, titleCase,
} from "./ExtrasKit";
import kit from "./Extras.module.css";
import styles from "./AuditLog.module.css";

const LIMIT = 15;

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  ...["admin", "manager", "receptionist", "housekeeping", "maintenance", "guest", "anonymous"].map((value) => ({
    value,
    label: titleCase(value),
  })),
];

const METHOD_OPTIONS = [
  { value: "all", label: "All actions" },
  { value: "POST", label: "Create (POST)" },
  { value: "PUT", label: "Update (PUT)" },
  { value: "PATCH", label: "Update (PATCH)" },
  { value: "DELETE", label: "Delete" },
];

const methodTone = (method) => ({ POST: "ok", PUT: "info", PATCH: "info", DELETE: "bad" })[method] ?? "muted";

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const exportCsv = (logs) => {
  const head = ["Time", "User", "Email", "Role", "Action", "Method", "Path", "Status", "IP"];
  const rows = logs.map((log) => [
    new Date(log.createdAt).toISOString(), log.userName, log.userEmail, log.role,
    log.summary, log.method, log.path, log.statusCode, log.ip,
  ]);
  const csv = [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

function ActivityBars({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className={styles.bars} role="img" aria-label="Activity over the last 7 days">
      {days.length === 0 && <span className={kit.muted}>No activity recorded yet.</span>}
      {days.map((day, index) => (
        <div key={day.date} className={styles.bar} style={{ "--h": `${Math.max(6, (day.count / max) * 100)}%`, "--i": index }}>
          <em>{day.count}</em>
          <span />
          <small>{day.date.slice(5)}</small>
        </div>
      ))}
    </div>
  );
}

export default function AuditLog() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [method, setMethod] = useState("all");
  const [result, setResult] = useState("all");
  const [resource, setResource] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [live, setLive] = useState(false);

  const debounced = useDebounce(search.trim(), 400);

  const stats = useFetch(() => auditApi.stats(), []);
  const logsQuery = useFetch(
    () => auditApi.list({ page, limit: LIMIT, search: debounced, role, method, result, resource, from, to }),
    [page, debounced, role, method, result, resource, from, to]
  );

  const { refetch } = logsQuery;
  const { refetch: refetchStats } = stats;

  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) {
        refetch();
        refetchStats();
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [live, refetch, refetchStats]);

  const reset = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const s = stats.data?.stats;
  const logs = logsQuery.data?.logs ?? [];
  const pagination = logsQuery.data?.pagination;

  const resourceOptions = useMemo(
    () => [{ value: "all", label: "All areas" }, ...(s?.resources ?? []).map((value) => ({ value, label: titleCase(value) }))],
    [s]
  );

  return (
    <Page>
      <Masthead
        title="Audit"
        accent="log"
        icon={ScrollText}
        subtitle="Every change made in the system: who did what, when and from where. Passwords and form data are never stored."
        actions={
          <>
            <Button variant="secondary" size="sm" leftIcon={<RefreshCw size={15} />} onClick={() => { refetch(); refetchStats(); }}>
              Refresh
            </Button>
            <Button size="sm" leftIcon={<Download size={15} />} disabled={logs.length === 0} onClick={() => exportCsv(logs)}>
              Export page (CSV)
            </Button>
          </>
        }
      />

      <StatGrid>
        <Stat icon={Activity} label="Actions in 24 hours" value={s?.last24h ?? 0} index={0} />
        <Stat icon={AlertTriangle} label="Failed in 24 hours" value={s?.failed24h ?? 0} tone={s?.failed24h ? "bad" : "ok"} index={1} hint={s?.failed24h ? "Check rejected requests" : "All clear"} />
        <Stat icon={ShieldCheck} label="Total records" value={s?.total ?? 0} tone="info" index={2} hint="Kept for 180 days" />
        <Stat icon={Users} label="Most active" value={s?.topUsers?.[0]?.name || "–"} tone="warn" index={3} hint={s?.topUsers?.[0] ? `${s.topUsers[0].count} actions this week` : undefined} />
      </StatGrid>

      <div className={styles.twoCol}>
        <Panel title="Last 7 days" subtitle="Number of changes made per day">
          <ActivityBars days={s?.byDay ?? []} />
        </Panel>
        <Panel title="Busiest areas" subtitle="This week">
          <ul className={styles.rank}>
            {(s?.byResource ?? []).length === 0 && <li className={kit.muted}>No data yet.</li>}
            {(s?.byResource ?? []).map((row, index) => (
              <li key={row.resource} style={{ "--i": index, "--w": `${(row.count / s.byResource[0].count) * 100}%` }}>
                <span>{titleCase(row.resource)}</span>
                <i />
                <b>{row.count}</b>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel flush>
        <div className={styles.filters}>
          <Toolbar>
            <SearchBox value={search} onChange={reset(setSearch)} placeholder="Search by user, email, action, path or IP…" />
            <SelectBox label="Role" value={role} onChange={reset(setRole)} options={ROLE_OPTIONS} />
            <SelectBox label="Action type" value={method} onChange={reset(setMethod)} options={METHOD_OPTIONS} />
            <SelectBox label="Area" value={resource} onChange={reset(setResource)} options={resourceOptions} />
          </Toolbar>
          <Toolbar>
            <Chips
              label="Result"
              value={result}
              onChange={reset(setResult)}
              options={[{ value: "all", label: "All" }, { value: "success", label: "Successful" }, { value: "failed", label: "Failed" }]}
            />
            <label className={styles.date}>From <input type="date" value={from} max={to || undefined} onChange={(e) => reset(setFrom)(e.target.value)} /></label>
            <label className={styles.date}>To <input type="date" value={to} min={from || undefined} onChange={(e) => reset(setTo)(e.target.value)} /></label>
            <button type="button" className={styles.live} data-on={live} onClick={() => setLive((v) => !v)} aria-pressed={live}>
              <i /> Live updates {live ? "on" : "off"}
            </button>
          </Toolbar>
        </div>

        {logsQuery.loading && !logsQuery.data ? (
          <SkeletonRows />
        ) : logsQuery.error && !logsQuery.data ? (
          <ErrorState message={logsQuery.error} onRetry={refetch} />
        ) : logs.length === 0 ? (
          <EmptyState icon={ScrollText} title="No activity found" text="Try changing the filters, or perform an action in the system to see it appear here." />
        ) : (
          <>
            <div className={kit.tableWrap}>
              <table className={kit.table}>
                <thead>
                  <tr>
                    <th>When</th><th>User</th><th>Action</th><th>Result</th><th>From</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={log._id} style={{ "--i": index }}>
                      <td>
                        <span className={kit.strong}>{formatDateTime(log.createdAt)}</span>
                        <span className={kit.muted}>{log.durationMs} ms</span>
                      </td>
                      <td>
                        <div className={styles.who}>
                          <span className={styles.avatar}>{initialOf(log.userName || log.userEmail || "?")}</span>
                          <div>
                            <span className={kit.strong}>{log.userName || log.userEmail || "Anonymous"}</span>
                            <span className={kit.muted}>{titleCase(log.role)}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={kit.strong}>{log.summary || "Action"}</span>
                        <span className={styles.path}><Pill tone={methodTone(log.method)}>{log.method}</Pill> {log.path}</span>
                      </td>
                      <td><Pill tone={log.success ? "ok" : "bad"}>{log.statusCode}{log.success ? " OK" : " Failed"}</Pill></td>
                      <td><span className={kit.muted}>{log.ip || "–"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination && (
              <div className={kit.pager}>
                <Pagination page={page} totalPages={pagination.pages} totalItems={pagination.total} limit={LIMIT} limits={[LIMIT]} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </Panel>
    </Page>
  );
}
