import { useMemo, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Clock, Coffee, Hourglass } from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import { useFetch } from "../../hooks/useFetch";
import { shiftsApi } from "../../api/extrasApi";
import { ErrorState, Page, SkeletonRows, Stat, StatGrid, addDaysIso, dayParts, isoDay, mondayOf } from "./ExtrasKit";
import { SHIFT_META, shiftTimeLabel } from "./shiftMeta";
import kit from "./Extras.module.css";
import styles from "./MyShifts.module.css";

export default function MyShifts() {
  const today = isoDay();
  const [weekStart, setWeekStart] = useState(() => mondayOf(isoDay()));
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i)), [weekStart]);

  const { data, loading, error, refetch } = useFetch(
    () => shiftsApi.mine({ from: weekStart, to: addDaysIso(weekStart, 6) }),
    [weekStart]
  );

  const upcoming = useFetch(() => shiftsApi.mine({ from: today, to: addDaysIso(today, 30) }), []);

  const byDate = useMemo(() => new Map((data?.shifts ?? []).map((s) => [s.date, s])), [data]);
  const next = (upcoming.data?.shifts ?? []).find((s) => s.type !== "off");
  const todayShift = upcoming.data?.shifts?.find((s) => s.date === today);

  const range = `${dayParts(weekStart).day} ${dayParts(weekStart).month} – ${dayParts(week[6]).day} ${dayParts(week[6]).month}`;

  return (
    <Page>
      <Masthead
        title="My"
        accent="shifts"
        icon={CalendarClock}
        subtitle="Your weekly roster, planned by your manager. You will be notified whenever it changes."
      />

      <section className={styles.hero} data-type={todayShift?.type || "none"}>
        <span className={styles.heroIcon}>
          {todayShift ? (() => { const I = SHIFT_META[todayShift.type]?.icon || Clock; return <I size={30} strokeWidth={1.3} />; })() : <Clock size={30} strokeWidth={1.3} />}
        </span>
        <div>
          <p>Today</p>
          <h2>{todayShift ? (todayShift.type === "off" ? "You are off today" : `${SHIFT_META[todayShift.type]?.label} shift · ${shiftTimeLabel(todayShift)}`) : "No shift planned for today"}</h2>
          <span>
            {next
              ? next.date === today
                ? "Have a great shift."
                : `Next shift: ${dayParts(next.date).long}, ${shiftTimeLabel(next)}`
              : "Nothing scheduled in the next 30 days."}
          </span>
        </div>
      </section>

      <StatGrid>
        <Stat icon={CalendarClock} label="Working days this week" value={data?.workingDays ?? 0} index={0} />
        <Stat icon={Hourglass} label="Hours this week" value={Math.round(data?.totalHours ?? 0)} tone="info" index={1} suffix=" h" />
        <Stat icon={Coffee} label="Days off" value={(data?.shifts ?? []).filter((s) => s.type === "off").length} tone="ok" index={2} />
      </StatGrid>

      <section className={kit.panel}>
        <div className={styles.weekBar}>
          <button type="button" className={kit.iconBtn} aria-label="Previous week" onClick={() => setWeekStart(addDaysIso(weekStart, -7))}><ChevronLeft size={17} /></button>
          <strong>{range}</strong>
          <button type="button" className={kit.iconBtn} aria-label="Next week" onClick={() => setWeekStart(addDaysIso(weekStart, 7))}><ChevronRight size={17} /></button>
          <Button variant="ghost" size="sm" onClick={() => setWeekStart(mondayOf(isoDay()))}>This week</Button>
        </div>

        {loading && !data ? (
          <SkeletonRows rows={7} />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : (
          <ol className={styles.list}>
            {week.map((d, index) => {
              const shift = byDate.get(d);
              const p = dayParts(d);
              const Icon = shift ? SHIFT_META[shift.type]?.icon : Clock;
              return (
                <li key={d} data-today={d === today} data-type={shift?.type || "none"} style={{ "--i": index }}>
                  <div className={styles.date}>
                    <small>{p.weekday}</small>
                    <b>{p.day}</b>
                    <small>{p.month}</small>
                  </div>
                  <div className={styles.body}>
                    <Icon size={18} strokeWidth={1.5} />
                    <div>
                      <strong>{shift ? SHIFT_META[shift.type]?.label : "Not scheduled"}</strong>
                      <span>{shift ? (shift.type === "off" ? "Enjoy your rest" : `${shiftTimeLabel(shift)} · ${shift.hours} hours`) : "Ask your manager if this is unexpected"}</span>
                      {shift?.note && <em>{shift.note}</em>}
                    </div>
                  </div>
                  {d === today && <span className={styles.badge}>Today</span>}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </Page>
  );
}
