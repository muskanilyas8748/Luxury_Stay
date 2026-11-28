import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, ChevronLeft, ChevronRight, Coffee, Copy, Plus, Trash2, Users } from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { shiftsApi } from "../../api/extrasApi";
import {
  EmptyState, ErrorState, Field, FormBanner, Page, SkeletonRows, Stat, StatGrid,
  addDaysIso, dayParts, initialOf, isoDay, mondayOf, titleCase,
} from "./ExtrasKit";
import { SHIFT_META, shiftTimeLabel } from "./shiftMeta";
import kit from "./Extras.module.css";
import styles from "./Roster.module.css";

function ShiftModal({ staff, date, week, current, onClose, onSaved }) {
  const [type, setType] = useState(current?.type || "morning");
  const [startTime, setStartTime] = useState(current?.startTime || "09:00");
  const [endTime, setEndTime] = useState(current?.endTime || "17:00");
  const [note, setNote] = useState(current?.note || "");
  const [days, setDays] = useState([date]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggleDay = (d) =>
    setDays((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (days.length === 0) return setError("Choose at least one day.");
    setSaving(true);
    setError("");
    try {
      await shiftsApi.assign({ staffIds: [staff._id], dates: days, type, startTime, endTime, note });
      toast.success("Roster updated.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await shiftsApi.remove(current._id);
      toast.success("Shift removed.");
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title={`Shift for ${staff.name}`}
      subtitle={dayParts(date).long}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {current && (
            <Button variant="danger" leftIcon={<Trash2 size={15} />} onClick={remove} disabled={saving}>Remove</Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="shift-form" loading={saving}>Save</Button>
        </>
      }
    >
      <form id="shift-form" onSubmit={save} className={styles.modalForm} noValidate>
        <FormBanner>{error}</FormBanner>

        <div className={styles.typeGrid} role="radiogroup" aria-label="Shift type">
          {Object.entries(SHIFT_META).map(([key, meta]) => {
            const Icon = meta.icon;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={type === key}
                data-type={key}
                data-active={type === key}
                className={styles.typeBtn}
                onClick={() => setType(key)}
              >
                <Icon size={20} strokeWidth={1.5} />
                <strong>{meta.label}</strong>
                <small>{meta.time || (key === "off" ? "Not working" : "Pick times")}</small>
              </button>
            );
          })}
        </div>

        {type === "custom" && (
          <div className={styles.times}>
            <Field label="Starts"><input className={kit.input} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></Field>
            <Field label="Ends"><input className={kit.input} type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></Field>
          </div>
        )}

        <div>
          <p className={styles.label}>Apply to</p>
          <div className={styles.dayPicks}>
            {week.map((d) => {
              const p = dayParts(d);
              return (
                <button key={d} type="button" data-active={days.includes(d)} onClick={() => toggleDay(d)}>
                  <small>{p.weekday}</small>
                  <b>{p.day}</b>
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Note (optional)" span="full">
          <input className={kit.input} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Cover for the lobby desk" />
        </Field>
      </form>
    </Modal>
  );
}

export default function ShiftRoster() {
  const today = isoDay();
  const [weekStart, setWeekStart] = useState(() => mondayOf(isoDay()));
  const [editing, setEditing] = useState(null);
  const [copying, setCopying] = useState(false);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i)), [weekStart]);
  const weekEnd = week[6];

  const staffQuery = useFetch(() => shiftsApi.staff(), []);
  const shiftsQuery = useFetch(() => shiftsApi.list({ from: weekStart, to: weekEnd }), [weekStart]);

  const staff = staffQuery.data?.staff ?? [];
  const shifts = useMemo(() => shiftsQuery.data?.shifts ?? [], [shiftsQuery.data]);

  const lookup = useMemo(() => {
    const map = new Map();
    shifts.forEach((s) => map.set(`${s.staff?._id}|${s.date}`, s));
    return map;
  }, [shifts]);

  const onDutyToday = shifts.filter((s) => s.date === today && s.type !== "off").length;
  const working = shifts.filter((s) => s.type !== "off").length;
  const offDays = shifts.filter((s) => s.type === "off").length;
  const unscheduled = staff.filter((m) => !week.some((d) => lookup.has(`${m._id}|${d}`))).length;

  const copyFromPrevious = async () => {
    setCopying(true);
    try {
      const res = await shiftsApi.copyWeek({ fromStart: addDaysIso(weekStart, -7), toStart: weekStart });
      toast.success(res.message || "Shifts copied.");
      shiftsQuery.refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCopying(false);
    }
  };

  const range = `${dayParts(weekStart).day} ${dayParts(weekStart).month} – ${dayParts(weekEnd).day} ${dayParts(weekEnd).month}`;

  const loading = (staffQuery.loading && !staffQuery.data) || (shiftsQuery.loading && !shiftsQuery.data);
  const error = staffQuery.error || shiftsQuery.error;

  return (
    <Page>
      <Masthead
        title="Duty"
        accent="roster"
        icon={CalendarClock}
        subtitle="Plan who works which shift. Staff see their own roster and get a notification when it changes."
        actions={
          <Button variant="secondary" size="sm" leftIcon={<Copy size={15} />} loading={copying} onClick={copyFromPrevious}>
            Copy previous week
          </Button>
        }
      />

      <StatGrid>
        <Stat icon={Users} label="On duty today" value={onDutyToday} tone="ok" index={0} />
        <Stat icon={CalendarClock} label="Shifts this week" value={working} index={1} />
        <Stat icon={Coffee} label="Days off planned" value={offDays} tone="info" index={2} />
        <Stat icon={Plus} label="Not scheduled yet" value={unscheduled} tone={unscheduled ? "warn" : "ok"} index={3} hint="Staff with no shift this week" />
      </StatGrid>

      <section className={kit.panel}>
        <div className={styles.weekBar}>
          <button type="button" className={kit.iconBtn} aria-label="Previous week" onClick={() => setWeekStart(addDaysIso(weekStart, -7))}><ChevronLeft size={17} /></button>
          <div>
            <strong>{range}</strong>
            <span className={kit.muted}>{weekStart <= today && today <= weekEnd ? "This week" : `Week of ${weekStart}`}</span>
          </div>
          <button type="button" className={kit.iconBtn} aria-label="Next week" onClick={() => setWeekStart(addDaysIso(weekStart, 7))}><ChevronRight size={17} /></button>
          <Button variant="ghost" size="sm" onClick={() => setWeekStart(mondayOf(isoDay()))}>Today</Button>
          <div className={styles.legend}>
            {["morning", "evening", "night", "off"].map((k) => (
              <span key={k} data-type={k}><i /> {SHIFT_META[k].label}</span>
            ))}
          </div>
        </div>

        {loading ? (
          <SkeletonRows rows={6} />
        ) : error && !staff.length ? (
          <ErrorState message={error} onRetry={() => { staffQuery.refetch(); shiftsQuery.refetch(); }} />
        ) : staff.length === 0 ? (
          <EmptyState icon={Users} title="No staff to schedule" text="Create staff accounts first, then plan their shifts here." />
        ) : (
          <div className={styles.scroll}>
            <table className={styles.grid}>
              <thead>
                <tr>
                  <th>Team member</th>
                  {week.map((d) => {
                    const p = dayParts(d);
                    return (
                      <th key={d} data-today={d === today}>
                        <small>{p.weekday}</small>
                        <b>{p.day}</b>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {staff.map((member, row) => (
                  <tr key={member._id} style={{ "--i": row }}>
                    <th scope="row">
                      <span className={styles.avatar}>{initialOf(member.name)}</span>
                      <span>
                        <strong>{member.name}</strong>
                        <small>{titleCase(member.role)}</small>
                      </span>
                    </th>
                    {week.map((d) => {
                      const shift = lookup.get(`${member._id}|${d}`);
                      const Icon = shift ? SHIFT_META[shift.type]?.icon : Plus;
                      return (
                        <td key={d} data-today={d === today}>
                          <button
                            type="button"
                            className={styles.cell}
                            data-type={shift?.type || "empty"}
                            aria-label={`${member.name}, ${dayParts(d).long}: ${shift ? shiftTimeLabel(shift) : "no shift"}`}
                            onClick={() => setEditing({ member, date: d, shift })}
                          >
                            {shift ? (
                              <>
                                <Icon size={14} />
                                <b>{SHIFT_META[shift.type]?.label}</b>
                                {shift.type !== "off" && <small>{shift.startTime}–{shift.endTime}</small>}
                              </>
                            ) : (
                              <Plus size={15} />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <ShiftModal
          key={`${editing.member._id}|${editing.date}`}
          staff={editing.member}
          date={editing.date}
          week={week}
          current={editing.shift}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); shiftsQuery.refetch(); }}
        />
      )}
    </Page>
  );
}
