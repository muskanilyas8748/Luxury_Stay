import { useMemo } from "react";
import { Briefcase, Mail, Phone, Users } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { STAFF_ROLES, managerApi, reportsApi } from "../../api/managerApi";
import { errorText, filterOptions, idOf, titleCase, useListQuery } from "./managerHelpers";
import { Avatar, Badge, Chips, EmptyState, ErrorState, Page, PageHeader, Panel, SearchBox, SelectBox, StatCard, StatGrid, Toolbar } from "./managerUi";
import styles from "./Staff.module.css";

const ROLE_OPTIONS = filterOptions("All roles", STAFF_ROLES);
const ACTIVE_OPTIONS = [
  { value: "all", label: "Everyone" },
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
];

const loadPerformance = () => reportsApi.staffPerformance().catch(() => ({ staffReport: [] }));

export default function Staff() {
  const query = useListQuery({ role: "all", active: "all" });
  const { role, active } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () => managerApi.staff({ role, isActive: active, search: query.debouncedSearch }),
    [role, active, query.debouncedSearch]
  );
  const performance = useFetch(loadPerformance, []);

  const performanceById = useMemo(() => {
    const map = new Map();
    (performance.data?.staffReport ?? []).forEach((item) => map.set(String(item.staff?.id), item));
    return map;
  }, [performance.data]);

  const staff = data?.staff ?? [];
  const working = staff.filter((member) => member.openWork?.total > 0).length;
  const busiest = [...staff].sort((a, b) => (b.openWork?.total ?? 0) - (a.openWork?.total ?? 0))[0];

  return (
    <Page>
      <PageHeader
        eyebrow="Team"
        title="Staff"
        accent="workload"
        subtitle="See who is on the team, what each person has open right now and how reliably they finish their work."
      />

      <StatGrid>
        <StatCard index={0} icon={Users} label="Team members" value={data ? data.totalStaff : "–"} />
        <StatCard index={1} icon={Briefcase} label="With open work" value={data ? working : "–"} tone="warn" hint="Housekeeping, repairs or services" />
        <StatCard
          index={2}
          icon={Users}
          label="Busiest right now"
          value={busiest && busiest.openWork?.total > 0 ? busiest.name : "–"}
          tone="info"
          hint={busiest && busiest.openWork?.total > 0 ? `${busiest.openWork.total} open job(s)` : "No open work"}
        />
      </StatGrid>

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search name or email" />
          <SelectBox label="Role" value={role} onChange={query.setFilter("role")} options={ROLE_OPTIONS} />
          <Chips label="Status" options={ACTIVE_OPTIONS} value={active} onChange={query.setFilter("active")} />
        </Toolbar>

        <div className={styles.body}>
          {error && !data ? (
            <ErrorState message={errorText(error)} onRetry={() => refetch()} />
          ) : loading && !data ? (
            <div className={styles.grid} aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className={styles.skeleton} style={{ "--i": i }} />
              ))}
            </div>
          ) : staff.length === 0 ? (
            <EmptyState title="No staff found" text="Try another role or search." icon={Users} />
          ) : (
            <div className={styles.grid} data-dim={loading ? "true" : undefined}>
              {staff.map((member, index) => {
                const work = member.openWork ?? {};
                const stats = performanceById.get(String(idOf(member)));
                const max = Math.max(work.total || 0, 1);
                return (
                  <article key={idOf(member)} className={styles.card} style={{ "--i": index }}>
                    <header>
                      <Avatar name={member.name} size={48} />
                      <div>
                        <h3>{member.name}</h3>
                        <Badge tone="gold">{titleCase(member.role)}</Badge>
                      </div>
                      <Badge tone={member.isActive ? "ok" : "bad"}>{member.isActive ? "Active" : "Inactive"}</Badge>
                    </header>

                    <ul className={styles.contact}>
                      <li>
                        <Mail size={14} /> <span>{member.email}</span>
                      </li>
                      {member.phone && (
                        <li>
                          <Phone size={14} /> <span>{member.phone}</span>
                        </li>
                      )}
                    </ul>

                    <div className={styles.work}>
                      <p>
                        Open work <strong>{work.total ?? 0}</strong>
                      </p>
                      {[
                        ["Housekeeping", work.housekeeping],
                        ["Repairs", work.maintenance],
                        ["Services", work.services],
                      ].map(([label, count]) => (
                        <div key={label} className={styles.row}>
                          <span>{label}</span>
                          <span className={styles.track}>
                            <i style={{ "--w": `${((count ?? 0) / max) * 100}%` }} />
                          </span>
                          <b>{count ?? 0}</b>
                        </div>
                      ))}
                    </div>

                    {stats && (
                      <dl className={styles.perf}>
                        <div>
                          <dt>Completed</dt>
                          <dd>{stats.completed}</dd>
                        </div>
                        <div>
                          <dt>Rate</dt>
                          <dd>{stats.completionRate}</dd>
                        </div>
                        <div>
                          <dt>Avg time</dt>
                          <dd>{stats.avgCompletionHours === null ? "–" : `${stats.avgCompletionHours} h`}</dd>
                        </div>
                      </dl>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Panel>
    </Page>
  );
}
