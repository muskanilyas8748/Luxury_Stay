import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Eye, Plus, UserCheck, XCircle } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { PRIORITIES, TASK_STATUSES, TASK_TYPES, housekeepingApi, managerApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import { ASSIGNEE_ROLES, filterOptions, formatDate, idOf, isoDay, priorityTone, statusTone, titleCase, useListQuery, usePermissions } from "./managerHelpers";
import {
  AssignModal,
  Badge,
  Chips,
  DataTable,
  DetailList,
  Field,
  FormBanner,
  FormGrid,
  IconButton,
  Page,
  PageHeader,
  Panel,
  Person,
  SearchBox,
  SelectBox,
  Toolbar,
} from "./managerUi";
import styles from "./Housekeeping.module.css";

const LIMIT = 10;
const STATUS_OPTIONS = filterOptions("All", TASK_STATUSES);
const PRIORITY_OPTIONS = filterOptions("All priorities", PRIORITIES);
const TYPE_OPTIONS = TASK_TYPES.map((value) => ({ value, label: titleCase(value) }));
const PRIORITY_FIELD = PRIORITIES.map((value) => ({ value, label: titleCase(value) }));
const OPEN = ["pending", "assigned", "in_progress"];

function CreateTaskModal({ onClose, onSaved }) {
  const board = useFetch(() => housekeepingApi.board(), []);
  const staff = useFetch(() => managerApi.staff({ isActive: "true" }), []);
  const [form, setForm] = useState({
    room: "",
    taskType: "room_cleaning",
    priority: "medium",
    scheduledDate: isoDay(),
    assignedTo: "",
    description: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const set = (key) => (value) => setForm((previous) => ({ ...previous, [key]: value }));

  const rooms = useMemo(
    () =>
      (board.data?.rooms ?? []).map((room) => ({
        value: idOf(room),
        label: `Room ${room.roomNumber} · Floor ${room.floor} · ${titleCase(room.liveStatus ?? room.status)}`,
      })),
    [board.data]
  );
  const cleaners = useMemo(
    () =>
      (staff.data?.staff ?? [])
        .filter((member) => ASSIGNEE_ROLES.housekeeping.includes(member.role))
        .map((member) => ({ value: idOf(member), label: `${member.name} · ${member.openWork?.total ?? 0} open` })),
    [staff.data]
  );

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    if (!form.room) return setFormError("Please select a room.");
    if (!form.scheduledDate) return setFormError("Please choose the scheduled date.");

    setSaving(true);
    try {
      const result = await housekeepingApi.create({
        room: form.room,
        taskType: form.taskType,
        priority: form.priority,
        scheduledDate: form.scheduledDate,
        ...(form.assignedTo ? { assignedTo: form.assignedTo } : {}),
        ...(form.description.trim() ? { description: form.description.trim() } : {}),
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      });
      toast.success(result.message || "Cleaning task created.");
      onSaved();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title="New cleaning task"
      subtitle="Choose a room and, if you like, the housekeeper who should do it."
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" loading={saving} leftIcon={<Plus size={16} />}>
            Create task
          </Button>
        </>
      }
    >
      <FormGrid id="task-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <Field label="Room" type="select" required span="full" value={form.room} onChange={set("room")} emptyLabel={board.loading ? "Loading rooms…" : "Select a room"} options={rooms} />
        <Field label="Task type" type="select" value={form.taskType} onChange={set("taskType")} options={TYPE_OPTIONS} />
        <Field label="Priority" type="select" value={form.priority} onChange={set("priority")} options={PRIORITY_FIELD} />
        <Field label="Scheduled date" type="date" required value={form.scheduledDate} onChange={set("scheduledDate")} />
        <Field label="Assign to (optional)" type="select" value={form.assignedTo} onChange={set("assignedTo")} emptyLabel={staff.loading ? "Loading staff…" : "Leave unassigned"} options={cleaners} />
        <Field label="Description (optional)" type="textarea" span="full" rows={2} value={form.description} onChange={set("description")} maxLength={500} />
        <Field label="Notes (optional)" type="textarea" span="full" rows={2} value={form.notes} onChange={set("notes")} maxLength={500} />
      </FormGrid>
    </Modal>
  );
}

export default function Housekeeping() {
  const { can } = usePermissions();
  const query = useListQuery({ status: "all", priority: "all" });
  const { status, priority } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () => housekeepingApi.list({ page: query.page, limit: LIMIT, status, priority, search: query.debouncedSearch }),
    [query.page, status, priority, query.debouncedSearch]
  );

  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const runAssign = async (staffId) => {
    const result = await housekeepingApi.assign(idOf(assignTarget), staffId);
    toast.success(result.message || "Task assigned.");
    setAssignTarget(null);
    refetch();
  };

  const runCancel = async () => {
    setCancelling(true);
    try {
      const result = await housekeepingApi.cancel(idOf(cancelTarget));
      toast.success(result.message || "Task cancelled.");
      setCancelTarget(null);
      refetch();
    } catch (error_) {
      toast.error(getErrorMessage(error_));
    } finally {
      setCancelling(false);
    }
  };

  const columns = [
    {
      key: "task",
      label: "Task",
      render: (t) => (
        <div className={styles.stack}>
          <strong>{t.taskNumber}</strong>
          <small>{titleCase(t.taskType)}</small>
        </div>
      ),
    },
    {
      key: "room",
      label: "Room",
      render: (t) => (
        <div className={styles.stack}>
          <strong>{t.room?.roomNumber ? `Room ${t.room.roomNumber}` : "–"}</strong>
          <small>{t.room?.floor !== undefined ? `Floor ${t.room.floor}` : ""}</small>
        </div>
      ),
    },
    {
      key: "who",
      label: "Assigned to",
      render: (t) => (t.assignedTo?.name ? <Person name={t.assignedTo.name} /> : <Badge tone="warn">Unassigned</Badge>),
    },
    { key: "priority", label: "Priority", render: (t) => <Badge tone={priorityTone(t.priority)}>{titleCase(t.priority)}</Badge> },
    { key: "date", label: "Scheduled", render: (t) => formatDate(t.scheduledDate) },
    { key: "status", label: "Status", render: (t) => <Badge tone={statusTone(t.status)}>{titleCase(t.status)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Operations"
        title="House"
        accent="keeping"
        subtitle="Create cleaning tasks, hand them to the right housekeeper and keep an eye on what is still open."
        actions={
          can("housekeeping.create") && (
            <Button leftIcon={<Plus size={17} />} onClick={() => setCreating(true)}>
              New task
            </Button>
          )
        }
      />

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search task number" />
          <SelectBox label="Priority" value={priority} onChange={query.setFilter("priority")} options={PRIORITY_OPTIONS} />
          <Chips label="Status" options={STATUS_OPTIONS} value={status} onChange={query.setFilter("status")} />
        </Toolbar>

        <DataTable
          columns={columns}
          rows={data?.tasks ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(data)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={data?.totalTasks ?? 0}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle="No cleaning tasks"
          emptyText="Tasks are created automatically at check-out, or you can add one yourself."
          actions={(t) => (
            <>
              <IconButton icon={Eye} label="View task" onClick={() => setDetail(t)} />
              {can("housekeeping.assign") && OPEN.includes(t.status) && (
                <IconButton icon={UserCheck} tone="ok" label={t.assignedTo ? "Reassign" : "Assign"} onClick={() => setAssignTarget(t)} />
              )}
              {can("housekeeping.assign") && OPEN.includes(t.status) && <IconButton icon={XCircle} tone="danger" label="Cancel task" onClick={() => setCancelTarget(t)} />}
            </>
          )}
        />
      </Panel>

      {creating && (
        <CreateTaskModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            refetch();
          }}
        />
      )}

      {assignTarget && (
        <AssignModal
          title={assignTarget.assignedTo ? "Reassign task" : "Assign task"}
          subtitle={`${assignTarget.taskNumber} · Room ${assignTarget.room?.roomNumber ?? "–"}`}
          roles={ASSIGNEE_ROLES.housekeeping}
          currentId={idOf(assignTarget.assignedTo)}
          onSubmit={runAssign}
          onClose={() => setAssignTarget(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="danger"
        title="Cancel this task?"
        message={cancelTarget ? `${cancelTarget.taskNumber} for room ${cancelTarget.room?.roomNumber ?? ""} will be cancelled.` : ""}
        confirmText="Cancel task"
        loading={cancelling}
        onConfirm={runCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {detail && (
        <Modal open size="md" title={detail.taskNumber} subtitle={titleCase(detail.taskType)} onClose={() => setDetail(null)} footer={<Button onClick={() => setDetail(null)}>Close</Button>}>
          <DetailList
            rows={[
              ["Status", <Badge key="s" tone={statusTone(detail.status)}>{titleCase(detail.status)}</Badge>],
              ["Priority", <Badge key="p" tone={priorityTone(detail.priority)}>{titleCase(detail.priority)}</Badge>],
              ["Room", detail.room ? `Room ${detail.room.roomNumber} · Floor ${detail.room.floor}` : "–"],
              ["Assigned to", detail.assignedTo?.name ?? "Unassigned"],
              ["Scheduled", formatDate(detail.scheduledDate)],
              ["Started", detail.startedAt ? formatDate(detail.startedAt, true) : "–"],
              ["Completed", detail.completedAt ? formatDate(detail.completedAt, true) : "–"],
              ["Description", detail.description],
              ["Notes", detail.notes],
              ["Created by", detail.createdBy?.name],
              ["Created on", formatDate(detail.createdAt, true)],
            ]}
          />
        </Modal>
      )}
    </Page>
  );
}