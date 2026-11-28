import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, CheckCircle2, Clock, Plus, Wrench } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { getRoomBoard } from "../../api/housekeepingApi";
import { createMaintenanceRequest, getAllMaintenanceRequests } from "../../api/maintenanceApi";
import TriagePanel from "../../components/ai/TriagePanel";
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
  MAINTENANCE_CATEGORY_META,
  MAINTENANCE_OPEN,
  MAINTENANCE_STATUS_META,
  PRIORITY_META,
  PRIORITY_OPTIONS,
  compareRoomNumbers,
  formatDate,
  idOf,
  timeAgo,
  toTime,
  toneStyle,
  useAutoRefresh,
} from "./housekeepingUtils";
import styles from "./MaintenanceRequests.module.css";

const EMPTY_FORM = { room: "", title: "", category: "other", priority: "medium", description: "" };

const loadIssues = () => getAllMaintenanceRequests().then((result) => ({ ...result, loadedAt: Date.now() }));

export default function MaintenanceRequests() {
  const navigate = useNavigate();
  const location = useLocation();

  const { data, loading, error, refetch } = useFetch(loadIssues, []);
  const rooms = useFetch(() => getRoomBoard(), []);
  useAutoRefresh(refetch);

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(() => Boolean(location.state?.roomId));
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, room: location.state?.roomId ?? "" }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [triaged, setTriaged] = useState(false);

  const requests = useMemo(() => data?.requests ?? [], [data]);

  const roomOptions = useMemo(
    () =>
      [...(rooms.data?.rooms ?? [])]
        .sort((a, b) => compareRoomNumbers(a.roomNumber, b.roomNumber))
        .map((room) => ({
          value: idOf(room),
          label: `Room ${room.roomNumber}${room.floor !== undefined && room.floor !== null ? ` · Floor ${room.floor}` : ""}`,
        })),
    [rooms.data]
  );

  const incomingRoom = location.state?.roomId;
  useEffect(() => {
    if (incomingRoom) navigate(location.pathname, { replace: true, state: null });
  }, [incomingRoom, location.pathname, navigate]);

  const counts = useMemo(
    () => ({
      all: requests.length,
      open: requests.filter((r) => MAINTENANCE_OPEN.includes(r.status)).length,
      in_progress: requests.filter((r) => r.status === "in_progress").length,
      completed: requests.filter((r) => r.status === "completed").length,
    }),
    [requests]
  );

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests
      .filter((request) => {
        if (tab === "open" && !MAINTENANCE_OPEN.includes(request.status)) return false;
        if (tab === "in_progress" && request.status !== "in_progress") return false;
        if (tab === "completed" && request.status !== "completed") return false;
        if (!query) return true;
        const haystack = `${request.requestNumber ?? ""} ${request.title ?? ""} ${request.room?.roomNumber ?? ""} ${MAINTENANCE_CATEGORY_META[request.category]?.label ?? ""}`;
        return haystack.toLowerCase().includes(query);
      })
      .sort((a, b) => toTime(b.reportedAt ?? b.createdAt) - toTime(a.reportedAt ?? a.createdAt));
  }, [requests, tab, search]);

  const openForm = () => {
    setForm(EMPTY_FORM);
    setTriaged(false);
    setErrors({});
    setFormError("");
    setOpen(true);
  };

  const closeForm = () => {
    if (!saving) setOpen(false);
  };

  const setField = (name) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
    setFormError("");
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (saving) return;

    const title = form.title.trim();
    const description = form.description.trim();
    const found = {};
    if (title.length < 2 || title.length > 100) found.title = "Title must contain 2 to 100 characters.";
    if (!description) found.description = "Please describe the issue.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");
    try {
      await createMaintenanceRequest({
        ...(form.room ? { room: form.room } : {}),
        title,
        description,
        category: form.category,
        priority: form.priority,
        ...(triaged ? { autoTriage: true } : {}),
      });
      toast.success("Issue reported. The maintenance team has been notified.");
      setOpen(false);
      setTab("all");
      await refetch();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const initialLoad = loading && !data;

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow="Housekeeping"
        title="Maintenance"
        accent="issues"
        subtitle="Found something broken while cleaning? Report it in seconds and follow the repair here. You only see the issues you reported yourself."
        actions={
          <>
            <Button icon={Plus} onClick={openForm}>
              Report an issue
            </Button>
            <RefreshButton onClick={() => refetch()} loading={loading && Boolean(data)} />
            <LiveDot at={data?.loadedAt} />
          </>
        }
      />

      <div className={styles.stats}>
        <StatTile index={0} icon={Wrench} label="Reported by me" value={counts.all} tone="info" loading={initialLoad} />
        <StatTile index={1} icon={Clock} label="Still open" value={counts.open} tone={counts.open ? "warn" : "ok"} loading={initialLoad} />
        <StatTile index={2} icon={AlertTriangle} label="Being fixed" value={counts.in_progress} tone="gold" loading={initialLoad} />
        <StatTile index={3} icon={CheckCircle2} label="Resolved" value={counts.completed} tone="ok" loading={initialLoad} />
      </div>

      <div className={styles.toolbar}>
        <Segmented
          label="Issue status"
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "open", label: "Open", count: counts.open },
            { value: "in_progress", label: "Being fixed", count: counts.in_progress },
            { value: "completed", label: "Resolved", count: counts.completed },
          ]}
        />
        <div className={styles.searchWrap}>
          <SearchField value={search} onChange={setSearch} placeholder="Search title, room or category" />
        </div>
      </div>

      {initialLoad && <SkeletonGrid count={3} height={260} />}
      {!initialLoad && error && !data && <ErrorBlock message={error} onRetry={refetch} />}
      {error && data && <Notice tone="bad">Could not refresh: {error}. Showing the last loaded data.</Notice>}
      {data && data.totalRequests > requests.length && (
        <Notice tone="info">
          Showing the latest {requests.length} of {data.totalRequests} issues.
        </Notice>
      )}

      {data && shown.length === 0 && (
        <EmptyBlock
          icon={Wrench}
          title={requests.length === 0 ? "No issues reported yet" : "Nothing matches your filters"}
          text={requests.length === 0 ? "Spotted a leak, a broken lamp or a faulty AC? Report it and the team will take care of it." : "Try another status or search."}
          action={
            requests.length === 0 ? (
              <Button icon={Plus} onClick={openForm}>
                Report an issue
              </Button>
            ) : undefined
          }
        />
      )}

      {data && shown.length > 0 && (
        <div className={styles.grid}>
          {shown.map((request, index) => {
            const status = MAINTENANCE_STATUS_META[request.status] ?? MAINTENANCE_STATUS_META.pending;
            const priority = PRIORITY_META[request.priority] ?? PRIORITY_META.medium;
            const category = MAINTENANCE_CATEGORY_META[request.category] ?? MAINTENANCE_CATEGORY_META.other;
            const CategoryIcon = category.icon;
            return (
              <article key={idOf(request) ?? index} className={styles.card} style={{ ...toneStyle(status.tone), "--i": Math.min(index, 12) }}>
                <header className={styles.head}>
                  <span className={styles.catIcon}>
                    <CategoryIcon size={20} strokeWidth={1.5} />
                  </span>
                  <div className={styles.headText}>
                    <h3>{request.title}</h3>
                    <small>
                      {request.requestNumber} · {timeAgo(request.reportedAt ?? request.createdAt)}
                    </small>
                  </div>
                </header>

                <div className={styles.chips}>
                  <Pill tone={status.tone} dot>
                    {status.label}
                  </Pill>
                  <Pill tone={priority.tone}>{priority.label} priority</Pill>
                </div>

                <p className={styles.desc}>{request.description}</p>

                <dl className={styles.meta}>
                  <div>
                    <dt>Room</dt>
                    <dd>{request.room?.roomNumber ? `Room ${request.room.roomNumber}` : "Public area"}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{category.label}</dd>
                  </div>
                  <div>
                    <dt>Assigned to</dt>
                    <dd>{request.assignedTo?.name ?? "Waiting"}</dd>
                  </div>
                  <div>
                    <dt>{request.status === "completed" ? "Resolved" : "Reported"}</dt>
                    <dd>{formatDate(request.status === "completed" ? request.completedAt : (request.reportedAt ?? request.createdAt), true)}</dd>
                  </div>
                </dl>

                {request.resolutionNotes && (
                  <p className={styles.resolution}>
                    <strong>Resolution</strong>
                    {request.resolutionNotes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Sheet
        open={open}
        icon={Wrench}
        busy={saving}
        title="Report an issue"
        subtitle="The maintenance team sees this right away."
        onClose={closeForm}
        footer={
          <>
            <Button variant="soft" onClick={closeForm} disabled={saving}>
              Cancel
            </Button>
            <Button icon={Plus} loading={saving} onClick={submit}>
              Submit report
            </Button>
          </>
        }
      >
        <form className={styles.form} onSubmit={submit} noValidate>
          {formError && (
            <p className={styles.formError} role="alert">
              <AlertTriangle size={16} /> {formError}
            </p>
          )}

          <Field label="Room" hint={rooms.error ? "Rooms could not be loaded. You can still report without one." : "Leave empty for a public area."}>
            <select value={form.room} onChange={setField("room")}>
              <option value="">Not room specific (public area)</option>
              {roomOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Issue title" required error={errors.title}>
            <input value={form.title} onChange={setField("title")} maxLength={100} placeholder="e.g. Bathroom tap is leaking" />
          </Field>

          <div className={styles.two}>
            <Field label="Category">
              <select value={form.category} onChange={setField("category")}>
                {Object.entries(MAINTENANCE_CATEGORY_META).map(([value, meta]) => (
                  <option key={value} value={value}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select value={form.priority} onChange={setField("priority")}>
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="What is wrong?" required error={errors.description}>
            <textarea value={form.description} onChange={setField("description")} rows={4} placeholder="Describe the problem so the maintenance team knows what to bring." />
          </Field>

          <TriagePanel
            description={form.description}
            room={form.room}
            onApply={(fields) => {
              setTriaged(true);
              setErrors({});
              setForm((prev) => ({
                ...prev,
                title: prev.title.trim() ? prev.title : fields.title,
                category: fields.category,
                priority: fields.priority,
              }));
            }}
          />
        </form>
      </Sheet>
    </div>
  );
}