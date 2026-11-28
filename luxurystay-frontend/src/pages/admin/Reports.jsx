import { useState } from "react";
import {
  AlertCircle,
  BarChart3,
  BedDouble,
  CalendarCheck,
  CircleDot,
  Download,
  Inbox,
  LineChart,
  RefreshCw,
  Sparkles,
  Star,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { STAFF_ROLES_ONLY, dayEndIso, dayStartIso, reportsApi } from "../../api/adminPanelApi";
import { money, titleCase } from "../../components/admin/adminUtils";
import { errorText } from "./adminHelpers";
import AreaChart from "../../components/charts/AreaChart";
import DonutChart from "../../components/charts/DonutChart";
import GaugeCard from "../../components/charts/GaugeCard";
import RankBars from "../../components/charts/RankBars";
import css from "./Reports.module.css";

const TABS = [
  { value: "revenue", label: "Revenue", icon: Wallet, hint: "Payments by month" },
  { value: "reservations", label: "Reservations", icon: CalendarCheck, hint: "Status and sources" },
  { value: "occupancy", label: "Occupancy", icon: BedDouble, hint: "Rooms right now" },
  { value: "operations", label: "Operations", icon: Wrench, hint: "Housekeeping and repairs" },
  { value: "staff", label: "Staff", icon: Users, hint: "Workload and completion" },
  { value: "feedback", label: "Feedback", icon: Star, hint: "Guest reviews" },
];

const SUBTITLES = {
  revenue: "Completed payments by month and by payment method.",
  reservations: "Booking volume by status and by booking source.",
  occupancy: "How many rooms are active, occupied and available right now.",
  operations: "Housekeeping tasks and maintenance requests at a glance.",
  staff: "Workload and completion rates for every assigned staff member.",
  feedback: "Approved guest reviews, ratings and monthly trends.",
};

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => thisYear - i);

const downloadCsv = (filename, header, rows) => {
  const csv = [header, ...rows].map((line) => line.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const toNumber = (value) => Number.parseFloat(String(value ?? "0")) || 0;

function Rail({ options, value, onChange }) {
  return (
    <nav className={css.rail} role="tablist" aria-orientation="vertical" aria-label="Report type">
      <p className={css.railTitle}>Reports</p>
      {options.map((option, index) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={value === option.value}
            className={css.railItem}
            data-active={value === option.value}
            style={{ "--i": index }}
            onClick={() => onChange(option.value)}
          >
            <span className={css.railIcon}>
              <Icon size={16} strokeWidth={1.7} />
            </span>
            <span className={css.railText}>
              <strong>{option.label}</strong>
              <small>{option.hint}</small>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function StatCard({ index, icon: Icon, label, value, tone, hint }) {
  return (
    <div className={css.stat} data-tone={tone} style={{ "--i": index }}>
      <span className={css.statIcon}>
        <Icon size={16} />
      </span>
      <span className={css.statLabel}>{label}</span>
      <strong className={css.statValue}>{value}</strong>
      {hint && <small className={css.statHint}>{hint}</small>}
    </div>
  );
}

function EmptyState({ title, text }) {
  return (
    <div className={css.state}>
      <span className={css.stateIcon}>
        <Inbox size={24} />
      </span>
      <h3 className={css.stateTitle}>{title}</h3>
      {text && <p className={css.stateText}>{text}</p>}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className={css.state}>
      <span className={css.stateIcon} data-tone="bad">
        <AlertCircle size={24} />
      </span>
      <h3 className={css.stateTitle}>Something went wrong</h3>
      <p className={css.stateText}>{message}</p>
      <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onRetry}>
        <RefreshCw size={16} /> Try again
      </button>
    </div>
  );
}

function Panel({ title, note, children }) {
  return (
    <section className={css.panel}>
      <header className={css.panelHead}>
        <h2>{title}</h2>
        {note && <small className={css.muted}>{note}</small>}
      </header>
      {children}
    </section>
  );
}

function ExportButton({ onClick, disabled }) {
  return (
    <button type="button" className={`${css.btn} ${css.btnGhost}`} onClick={onClick} disabled={disabled}>
      <Download size={16} /> Export CSV
    </button>
  );
}

function MonthChart({ title, subtitle, data, formatValue = (n) => n, stats }) {
  return <AreaChart title={title} subtitle={subtitle} data={data} formatValue={formatValue} stats={stats} />;
}

function BarList({ title, rows, empty = "No data for this period.", tone, variant = "donut" }) {
  if (variant === "bars") {
    return <RankBars title={title} empty={empty} rows={rows.map((r) => ({ label: r.label, value: r.value, display: r.display, key: tone === "gold" ? undefined : r.raw ?? r.label }))} />;
  }
  if (rows.length === 0) {
    return (
      <Panel title={title}>
        <p className={css.muted}>{empty}</p>
      </Panel>
    );
  }
  return <DonutChart title={title} size={170} data={rows.map((r) => ({ label: r.label, value: r.value, key: r.raw }))} />;
}

function DateRange({ from, to, onFrom, onTo, children }) {
  return (
    <div className={css.controls}>
      <label className={css.dateField}>
        <span>From</span>
        <input type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} />
      </label>
      <label className={css.dateField}>
        <span>To</span>
        <input type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} />
      </label>
      {(from || to) && (
        <button
          type="button"
          className={`${css.btn} ${css.btnGhost}`}
          onClick={() => {
            onFrom("");
            onTo("");
          }}
        >
          Clear dates
        </button>
      )}
      {children}
    </div>
  );
}

const rangeParams = (from, to) => ({ startDate: dayStartIso(from), endDate: dayEndIso(to) });

function Report({ state, children }) {
  if (state.error && !state.data) return <ErrorState message={errorText(state.error)} onRetry={() => state.refetch()} />;
  if (!state.data) {
    return (
      <div className={css.loading} aria-busy="true">
        <span />
        <span />
      </div>
    );
  }
  return (
    <div className={css.report} data-dim={state.loading}>
      {children(state.data)}
    </div>
  );
}

function RevenueTab() {
  const [year, setYear] = useState(String(thisYear));
  const state = useFetch(() => reportsApi.revenue(year), [year]);

  return (
    <>
      <div className={css.controls}>
        <label className={css.dateField}>
          <span>Year</span>
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <ExportButton
          disabled={!state.data}
          onClick={() =>
            downloadCsv(
              `revenue-${year}.csv`,
              ["Month", "Revenue", "Transactions"],
              (state.data?.monthlyRevenue ?? []).map((m) => [m.month, m.revenue, m.transactions])
            )
          }
        />
      </div>

      <Report state={state}>
        {(data) => (
          <>
            <div className={css.statGrid}>
              <StatCard index={0} icon={Wallet} label={`Revenue ${data.year}`} value={money(data.summary?.totalRevenue)} />
              <StatCard index={1} icon={CalendarCheck} label="Payments received" value={data.summary?.totalTransactions ?? 0} tone="info" />
            </div>
            <MonthChart
              title="Revenue by month"
              subtitle={`Completed payments in ${data.year}`}
              data={(data.monthlyRevenue ?? []).map((m, i) => ({ label: MONTHS_SHORT[i] ?? m.month, value: m.revenue }))}
              formatValue={(n) => money(n)}
              stats={[
                { label: "Total", value: money(data.summary?.totalRevenue) },
                { label: "Payments", value: data.summary?.totalTransactions ?? 0 },
              ]}
            />
            <BarList
              title="Payment methods"
              tone="gold"
              variant="bars"
              rows={(data.paymentMethods ?? []).map((m) => ({ label: titleCase(m._id || "unknown"), value: m.totalAmount, display: `${money(m.totalAmount)} · ${m.transactions}` }))}
              empty="No payments in this year."
            />
          </>
        )}
      </Report>
    </>
  );
}

function ReservationsTab() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const state = useFetch(() => reportsApi.reservations(rangeParams(from, to)), [from, to]);

  return (
    <>
      <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo}>
        <ExportButton
          disabled={!state.data}
          onClick={() =>
            downloadCsv(
              "reservations-report.csv",
              ["Group", "Name", "Total"],
              [
                ...(state.data?.statusReport ?? []).map((r) => ["Status", r._id, r.total]),
                ...(state.data?.bookingSourceReport ?? []).map((r) => ["Booking source", r._id, r.total]),
              ]
            )
          }
        />
      </DateRange>
      <Report state={state}>
        {(data) => (
          <>
            <div className={css.statGrid}>
              <StatCard index={0} icon={CalendarCheck} label="Reservations" value={data.totalReservations ?? 0} tone="info" hint={from || to ? "In the selected dates" : "All time"} />
            </div>
            <div className={css.cols}>
              <BarList title="By status" rows={(data.statusReport ?? []).map((r) => ({ label: titleCase(r._id), raw: r._id, value: r.total }))} />
              <BarList title="By booking source" tone="gold" rows={(data.bookingSourceReport ?? []).map((r) => ({ label: titleCase(r._id || "unknown"), value: r.total }))} />
            </div>
          </>
        )}
      </Report>
    </>
  );
}

function OccupancyTab() {
  const state = useFetch(() => reportsApi.occupancy(), []);
  return (
    <Report state={state}>
      {(data) => (
        <>
          <div className={css.statGrid}>
            <StatCard index={0} icon={BedDouble} label="Active rooms" value={data.summary?.totalRooms ?? 0} />
            <StatCard index={1} icon={BedDouble} label="Occupied now" value={data.summary?.occupiedRooms ?? 0} tone="info" />
            <StatCard index={2} icon={BedDouble} label="Occupancy rate" value={data.summary?.occupancyRate ?? "0%"} tone="ok" />
          </div>
          <GaugeCard
            title="Occupancy"
            subtitle="Rooms in use compared with all active rooms"
            items={[
              { label: "Occupancy rate", value: toNumber(data.summary?.occupancyRate), color: "#c9a27a" },
              { label: "Rooms occupied", value: data.summary?.occupiedRooms ?? 0, max: Math.max(data.summary?.totalRooms ?? 0, 1), color: "#d9bf9c" },
              { label: "Rooms free", value: Math.max((data.summary?.totalRooms ?? 0) - (data.summary?.occupiedRooms ?? 0), 0), max: Math.max(data.summary?.totalRooms ?? 0, 1), color: "#7fa88b" },
            ]}
          />
          <div className={css.cols}>
            <BarList title="Rooms by status" rows={(data.roomStatusReport ?? []).map((r) => ({ label: titleCase(r._id), raw: r._id, value: r.total }))} />
            <Panel title="By room type">
              {(data.roomTypeReport ?? []).length === 0 ? (
                <p className={css.muted}>No rooms yet.</p>
              ) : (
                <div className={css.scrollX}>
                  <table className={css.table}>
                    <thead>
                      <tr>
                        <th>Room type</th>
                        <th>Rooms</th>
                        <th>Occupied</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.roomTypeReport.map((r) => (
                        <tr key={r._id ?? "none"}>
                          <td>
                            <strong>{r._id || "No type"}</strong>
                          </td>
                          <td>{r.totalRooms}</td>
                          <td>{r.occupiedRooms}</td>
                          <td>{r.totalRooms ? `${Math.round((r.occupiedRooms / r.totalRooms) * 100)}%` : "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </Report>
  );
}

function OperationsTab() {
  const state = useFetch(() => reportsApi.operations(), []);
  const rows = (list) => (list ?? []).map((r) => ({ label: titleCase(r._id), raw: r._id, value: r.total }));
  return (
    <Report state={state}>
      {(data) => (
        <div className={css.cols}>
          <BarList title="Housekeeping tasks" rows={rows(data.housekeeping)} empty="No housekeeping tasks yet." />
          <BarList title="Maintenance requests" rows={rows(data.maintenance)} empty="No maintenance requests yet." />
        </div>
      )}
    </Report>
  );
}

function StaffTab() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [role, setRole] = useState("all");
  const state = useFetch(() => reportsApi.staffPerformance({ ...rangeParams(from, to), role }), [from, to, role]);

  return (
    <>
      <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo}>
        <label className={css.dateField}>
          <span>Role</span>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All staff</option>
            {STAFF_ROLES_ONLY.map((r) => (
              <option key={r} value={r}>
                {titleCase(r)}
              </option>
            ))}
          </select>
        </label>
        <ExportButton
          disabled={!state.data?.staffReport?.length}
          onClick={() =>
            downloadCsv(
              "staff-performance.csv",
              ["Name", "Role", "Assigned", "Completed", "In progress", "Cancelled", "Completion rate", "Avg hours"],
              (state.data?.staffReport ?? []).map((s) => [s.staff?.name, s.staff?.role, s.totalAssigned, s.completed, s.inProgress, s.cancelled, s.completionRate, s.avgCompletionHours ?? ""])
            )
          }
        />
      </DateRange>
      <Report state={state}>
        {(data) => (
          <Panel title="Staff performance" note={`${data.totalStaff ?? 0} staff with assigned work`}>
            {(data.staffReport ?? []).length === 0 ? (
              <EmptyState title="No assigned work" text="Staff performance appears once housekeeping or maintenance work is assigned." />
            ) : (
              <div className={css.scrollX}>
                <table className={css.table}>
                  <thead>
                    <tr>
                      <th>Staff</th>
                      <th>Assigned</th>
                      <th>Completed</th>
                      <th>In progress</th>
                      <th>Cancelled</th>
                      <th>Rate</th>
                      <th>Avg time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.staffReport.map((s) => (
                      <tr key={s.staff?.id ?? s.staff?.name}>
                        <td>
                          <strong>{s.staff?.name}</strong>
                          <br />
                          <small className={css.muted}>{titleCase(s.staff?.role)}</small>
                        </td>
                        <td>{s.totalAssigned}</td>
                        <td>{s.completed}</td>
                        <td>{s.inProgress}</td>
                        <td>{s.cancelled}</td>
                        <td>{s.completionRate}</td>
                        <td>{s.avgCompletionHours === null || s.avgCompletionHours === undefined ? "–" : `${s.avgCompletionHours} h`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        )}
      </Report>
    </>
  );
}

function FeedbackTab() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const state = useFetch(() => reportsApi.feedback(rangeParams(from, to)), [from, to]);

  return (
    <>
      <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
      <Report state={state}>
        {(data) => (
          <>
            <div className={css.statGrid}>
              <StatCard index={0} icon={Star} label="Approved reviews" value={data.summary?.totalReviews ?? 0} tone="ok" />
              <StatCard index={1} icon={Star} label="Average rating" value={data.summary?.averageRating ? Number(data.summary.averageRating).toFixed(1) : "–"} tone="warn" />
            </div>
            <div className={css.cols}>
              <BarList title="Reviews by status" rows={(data.statusReport ?? []).map((r) => ({ label: titleCase(r._id), raw: r._id, value: r.total }))} />
              <BarList
                title="Average rating by category"
                tone="gold"
                variant="bars"
                rows={(data.categoryReport ?? []).map((r) => ({ label: titleCase(r._id), value: r.averageRating, display: `${r.averageRating} · ${r.totalReviews} reviews` }))}
                empty="No approved reviews yet."
              />
            </div>
            {(data.monthlyReport ?? []).length > 1 && (
              <AreaChart
                title="Rating trend"
                subtitle="Average approved rating by month"
                data={data.monthlyReport.map((m) => ({ label: `${MONTHS_SHORT[m.month - 1]} ${String(m.year).slice(2)}`, value: toNumber(m.averageRating) }))}
                formatValue={(n) => `${n.toFixed(1)} / 5`}
                formatTick={(n) => n.toFixed(1)}
              />
            )}
            <Panel title="By month">
              {(data.monthlyReport ?? []).length === 0 ? (
                <p className={css.muted}>No approved reviews in this period.</p>
              ) : (
                <div className={css.scrollX}>
                  <table className={css.table}>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Reviews</th>
                        <th>Average rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.monthlyReport.map((m) => (
                        <tr key={`${m.year}-${m.month}`}>
                          <td>
                            <strong>
                              {MONTHS_SHORT[m.month - 1]} {m.year}
                            </strong>
                          </td>
                          <td>{m.totalReviews}</td>
                          <td>{toNumber(m.averageRating).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </>
        )}
      </Report>
    </>
  );
}

const TAB_VIEWS = {
  revenue: RevenueTab,
  reservations: ReservationsTab,
  occupancy: OccupancyTab,
  operations: OperationsTab,
  staff: StaffTab,
  feedback: FeedbackTab,
};

export default function Reports() {
  const [tab, setTab] = useState("revenue");
  const View = TAB_VIEWS[tab];
  const current = TABS.find((item) => item.value === tab);

  return (
    <div className={css.page}>
      <header className={css.masthead}>
        <div className={css.mastCopy}>
          <div className={css.eyebrow}>
            <span className={css.eyebrowIcon}>
              <LineChart size={15} />
            </span>

            <span>HOTEL ADMINISTRATION</span>

            <i />

            <span>05 / INSIGHTS</span>
          </div>

          <h1>
            Hotel <span>Reports.</span>
          </h1>

          <p>{SUBTITLES[tab]}</p>

          <div className={css.mastFoot}>
            <span>
              <CircleDot size={12} />
              LIVE FIGURES & ANALYTICS
            </span>

            <span className={css.mastDivider} />

            <span>MANAGEMENT CONSOLE</span>
          </div>
        </div>

        <div className={css.mastAside}>
          <div className={css.asideDecoration}>
            <span className={css.asideOrbit} />

            <span className={css.asideInner}>
              <BarChart3 size={37} strokeWidth={1} />
            </span>

            <Sparkles className={css.asideSparkle} size={17} />
          </div>

          <div className={css.asideCopy}>
            <span>DECISIONS, INFORMED</span>

            <strong>Clarity in numbers.</strong>

            <small>REVENUE · OCCUPANCY · FEEDBACK</small>
          </div>

          <div className={css.asideNumber}>05</div>
        </div>
      </header>

      <div className={css.shell}>
        <Rail options={TABS} value={tab} onChange={setTab} />

        <main className={css.stage}>
          <div className={css.stageHead}>
            <h2>{current?.label}</h2>
            <span className={css.live}>
              <i /> Live data
            </span>
          </div>
          <View key={tab} />
        </main>
      </div>
    </div>
  );
}