import { useMemo, useState } from "react";
import { BedDouble, CalendarCheck, Star, Wallet } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { reportsApi } from "../../api/managerApi";
import AreaChart from "../../components/charts/AreaChart";
import DonutChart from "../../components/charts/DonutChart";
import GaugeCard from "../../components/charts/GaugeCard";
import RankBars from "../../components/charts/RankBars";
import { errorText, isoDay, money, titleCase } from "./managerHelpers";
import { Chips, DataTable, EmptyState, ErrorState, Page, PageHeader, Panel, SelectBox, Spinner, StatCard, StatGrid, Stars, Toolbar } from "./managerUi";
import styles from "./Reports.module.css";

const TABS = [
  { value: "revenue", label: "Revenue" },
  { value: "reservations", label: "Reservations" },
  { value: "occupancy", label: "Occupancy" },
  { value: "operations", label: "Operations" },
  { value: "staff", label: "Staff" },
  { value: "feedback", label: "Feedback" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const loaders = {
  revenue: ({ year }) => reportsApi.revenue({ year }),
  reservations: ({ startDate, endDate }) => reportsApi.reservations({ startDate, endDate }),
  occupancy: () => reportsApi.occupancy(),
  operations: () => reportsApi.operations(),
  staff: ({ startDate, endDate }) => reportsApi.staffPerformance({ startDate, endDate }),
  feedback: ({ startDate, endDate }) => reportsApi.feedback({ startDate, endDate }),
};

const toRows = (list = [], key = "_id", value = "total") => list.map((item) => ({ label: titleCase(item[key] ?? "Unknown"), key: item[key], value: item[value] ?? 0 }));

function RevenueView({ data }) {
  const months = data.monthlyRevenue ?? [];
  const best = months.reduce((top, month) => (month.revenue > (top?.revenue ?? 0) ? month : top), null);
  return (
    <>
      <StatGrid>
        <StatCard index={0} icon={Wallet} label={`Revenue ${data.year}`} value={money(data.summary?.totalRevenue)} hint="Completed payments" />
        <StatCard index={1} icon={Wallet} label="Transactions" value={data.summary?.totalTransactions ?? 0} tone="info" />
        <StatCard index={2} icon={CalendarCheck} label="Best month" value={best?.revenue ? best.month.slice(0, 3) : "–"} tone="ok" hint={best?.revenue ? money(best.revenue) : "No revenue yet"} />
      </StatGrid>
      <AreaChart
        title="Monthly revenue"
        subtitle={`Year ${data.year}`}
        badge={String(data.year)}
        data={months.map((m, i) => ({ label: MONTHS[i] ?? m.month.slice(0, 3), value: m.revenue }))}
        formatValue={money}
        stats={[
          { label: "Total", value: money(data.summary?.totalRevenue) },
          { label: "Transactions", value: data.summary?.totalTransactions ?? 0 },
        ]}
      />
      <RankBars
        title="Payment methods"
        empty="No payments in this year."
        rows={(data.paymentMethods ?? []).map((item) => ({ label: titleCase(item._id), value: item.totalAmount, display: `${money(item.totalAmount)} · ${item.transactions}` }))}
      />
    </>
  );
}

function ReservationsView({ data }) {
  return (
    <>
      <StatGrid>
        <StatCard index={0} icon={CalendarCheck} label="Reservations" value={data.totalReservations ?? 0} />
      </StatGrid>
      <div className={styles.cols}>
        <DonutChart title="By status" data={toRows(data.statusReport)} centerLabel="Bookings" size={170} />
        <DonutChart title="By booking source" data={toRows(data.bookingSourceReport)} centerLabel="Bookings" size={170} />
      </div>
    </>
  );
}

function OccupancyView({ data }) {
  const s = data.summary ?? {};
  return (
    <>
      <StatGrid>
        <StatCard index={0} icon={BedDouble} label="Active rooms" value={s.totalRooms ?? 0} />
        <StatCard index={1} icon={BedDouble} label="Occupied" value={s.occupiedRooms ?? 0} tone="info" />
        <StatCard index={2} icon={BedDouble} label="Occupancy rate" value={s.occupancyRate ?? "–"} tone="ok" />
      </StatGrid>
      <GaugeCard
        title="Occupancy"
        subtitle="Rooms in use compared with all active rooms"
        items={[
          { label: "Occupancy rate", value: Number.parseFloat(s.occupancyRate) || 0, color: "#c9a27a" },
          { label: "Rooms occupied", value: s.occupiedRooms ?? 0, max: Math.max(s.totalRooms ?? 0, 1), color: "#d9bf9c" },
          { label: "Rooms free", value: Math.max((s.totalRooms ?? 0) - (s.occupiedRooms ?? 0), 0), max: Math.max(s.totalRooms ?? 0, 1), color: "#7fa88b" },
        ]}
      />
      <div className={styles.cols}>
        <DonutChart title="Rooms by status" data={toRows(data.roomStatusReport)} centerLabel="Rooms" size={170} />
        <RankBars
          title="Occupancy by room type"
          rows={(data.roomTypeReport ?? []).map((item) => ({
            label: item._id ?? "Unassigned",
            value: item.totalRooms,
            display: `${item.occupiedRooms} of ${item.totalRooms} occupied`,
          }))}
        />
      </div>
    </>
  );
}

function OperationsView({ data }) {
  return (
    <div className={styles.cols}>
      <DonutChart title="Housekeeping tasks" data={toRows(data.housekeeping)} centerLabel="Tasks" size={170} />
      <DonutChart title="Maintenance requests" data={toRows(data.maintenance).map((row) => (row.label === "Completed" ? { ...row, label: "Resolved" } : row))} centerLabel="Requests" size={170} />
    </div>
  );
}

function StaffView({ data }) {
  const columns = [
    { key: "name", label: "Staff member", render: (r) => <strong>{r.staff?.name}</strong> },
    { key: "role", label: "Role", render: (r) => titleCase(r.staff?.role) },
    { key: "assigned", label: "Assigned", align: "center", render: (r) => r.totalAssigned },
    { key: "done", label: "Completed", align: "center", render: (r) => r.completed },
    { key: "progress", label: "In progress", align: "center", render: (r) => r.inProgress },
    { key: "cancelled", label: "Cancelled", align: "center", render: (r) => r.cancelled },
    { key: "rate", label: "Completion", align: "center", render: (r) => <strong>{r.completionRate}</strong> },
    { key: "avg", label: "Avg time", align: "center", render: (r) => (r.avgCompletionHours === null ? "–" : `${r.avgCompletionHours} h`) },
  ];
  return (
    <Panel flush title="Staff performance" subtitle={`${data.totalStaff ?? 0} staff member(s) with assigned work`}>
      <DataTable
        columns={columns}
        rows={(data.staffReport ?? []).map((row) => ({ ...row, _id: row.staff?.id }))}
        emptyTitle="No staff activity"
        emptyText="Assigned housekeeping and maintenance work shows up here."
      />
    </Panel>
  );
}

function FeedbackView({ data }) {
  const s = data.summary ?? {};
  const monthly = (data.monthlyReport ?? []).map((item) => ({ label: `${MONTHS[item.month - 1] ?? item.month} ${String(item.year).slice(2)}`, value: item.averageRating }));
  return (
    <>
      <StatGrid>
        <StatCard index={0} icon={Star} label="Average rating" value={`${s.averageRating ?? 0} / 5`} />
        <StatCard index={1} icon={Star} label="Reviews" value={s.totalReviews ?? 0} tone="info" />
      </StatGrid>
      {monthly.length > 0 && <AreaChart title="Average rating by month" subtitle="Approved guest reviews" data={monthly} formatValue={(n) => `${Number(n).toFixed(1)} / 5`} formatTick={(n) => Number(n).toFixed(1)} />}
      <div className={styles.cols}>
        <Panel title="By category">
          <ul className={styles.rated}>
            {(data.categoryReport ?? []).map((item) => (
              <li key={item._id}>
                <span>{titleCase(item._id)}</span>
                <Stars value={item.averageRating} size={14} />
                <b>{item.averageRating}</b>
                <small>{item.totalReviews} review(s)</small>
              </li>
            ))}
            {(data.categoryReport ?? []).length === 0 && <p className={styles.muted}>No reviews in this period.</p>}
          </ul>
        </Panel>
        <DonutChart title="By status" data={toRows(data.statusReport)} centerLabel="Reviews" size={170} />
      </div>
    </>
  );
}

const VIEWS = {
  revenue: RevenueView,
  reservations: ReservationsView,
  occupancy: OccupancyView,
  operations: OperationsView,
  staff: StaffView,
  feedback: FeedbackView,
};

export default function Reports() {
  const thisYear = new Date().getFullYear();
  const [tab, setTab] = useState("revenue");
  const [year, setYear] = useState(String(thisYear));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const years = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ value: String(thisYear - i), label: String(thisYear - i) })), [thisYear]);
  const usesRange = ["reservations", "staff", "feedback"].includes(tab);
  const rangeInvalid = Boolean(startDate && endDate && startDate > endDate);

  const { data, loading, error, refetch } = useFetch(
    () => (rangeInvalid ? Promise.resolve(null) : loaders[tab]({ year, startDate, endDate })),
    [tab, year, startDate, endDate, rangeInvalid]
  );

  const View = VIEWS[tab];
  const today = isoDay();

  return (
    <Page>
      <PageHeader eyebrow="Insights" title="Hotel" accent="reports" subtitle="Revenue, bookings, occupancy, operations, team performance and guest satisfaction in one place." />

      <Panel flush>
        <Toolbar>
          <Chips label="Report" options={TABS} value={tab} onChange={setTab} />
          {tab === "revenue" && <SelectBox label="Year" value={year} onChange={setYear} options={years} />}
          {usesRange && (
            <div className={styles.range}>
              <label>
                <span>From</span>
                <input type="date" value={startDate} max={endDate || today} onChange={(event) => setStartDate(event.target.value)} />
              </label>
              <label>
                <span>To</span>
                <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
              </label>
              {(startDate || endDate) && (
                <button type="button" onClick={() => { setStartDate(""); setEndDate(""); }}>
                  Clear
                </button>
              )}
            </div>
          )}
        </Toolbar>
      </Panel>

      {rangeInvalid ? (
        <ErrorState message="The start date cannot be after the end date." />
      ) : error && !data ? (
        <ErrorState message={errorText(error)} onRetry={() => refetch()} />
      ) : !data ? (
        <div className={styles.loading}>
          <Spinner /> Loading report…
        </div>
      ) : View ? (
        <div className={styles.view} data-dim={loading ? "true" : undefined}>
          <View data={data} />
        </div>
      ) : (
        <EmptyState title="Nothing to show" />
      )}
    </Page>
  );
}
