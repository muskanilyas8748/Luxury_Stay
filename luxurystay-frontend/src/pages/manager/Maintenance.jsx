import { useState } from "react";
import toast from "react-hot-toast";
import { Eye, Plus, UserCheck, Wrench, XCircle } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { MAINTENANCE_CATEGORIES, PRIORITIES, TASK_STATUSES, maintenanceApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import ReportIssueModal from "../maintenance/ReportIssueModal";
import {
  ASSIGNEE_ROLES,
  filterOptions,
  formatDate,
  idOf,
  maintenanceLabel,
  money,
  priorityTone,
  statusTone,
  titleCase,
  useListQuery,
  usePermissions,
} from "./managerHelpers";
import { AssignModal, Badge, Chips, DataTable, DetailList, IconButton, Page, PageHeader, Panel, Person, SearchBox, SelectBox, Toolbar } from "./managerUi";
import styles from "./Maintenance.module.css";

const LIMIT = 10;
const STATUS_OPTIONS = filterOptions("All", TASK_STATUSES).map((option) => (option.value === "completed" ? { ...option, label: "Resolved" } : option));
const PRIORITY_OPTIONS = filterOptions("All priorities", PRIORITIES);
const CATEGORY_OPTIONS = filterOptions("All categories", MAINTENANCE_CATEGORIES);
const OPEN = ["pending", "assigned", "in_progress"];

export default function Maintenance() {
  const { can } = usePermissions();
  const canAssign = can("maintenance.assign");
  const canReport = can("maintenance.create");
  const query = useListQuery({ status: "all", priority: "all", category: "all" });
  const { status, priority, category } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () => maintenanceApi.list({ page: query.page, limit: LIMIT, status, priority, category, search: query.debouncedSearch }),
    [query.page, status, priority, category, query.debouncedSearch]
  );

  const [reporting, setReporting] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const detail = useFetch(() => (detailId ? maintenanceApi.get(detailId) : Promise.resolve(null)), [detailId]);
  const request = detailId ? detail.data?.request : null;

  const runAssign = async (staffId) => {
    const result = await maintenanceApi.assign(idOf(assignTarget), staffId);
    toast.success(result.message || "Repair assigned.");
    setAssignTarget(null);
    refetch();
  };

  const runCancel = async () => {
    setCancelling(true);
    try {
      const result = await maintenanceApi.cancel(idOf(cancelTarget));
      toast.success(result.message || "Request cancelled.");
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
      key: "issue",
      label: "Issue",
      render: (r) => (
        <div className={styles.stack}>
          <strong>{r.title}</strong>
          <small>
            {r.requestNumber} · {titleCase(r.category)}
          </small>
        </div>
      ),
    },
    { key: "room", label: "Room", render: (r) => (r.room?.roomNumber ? `Room ${r.room.roomNumber}` : "–") },
    { key: "who", label: "Assigned to", render: (r) => (r.assignedTo?.name ? <Person name={r.assignedTo.name} /> : <Badge tone="warn">Unassigned</Badge>) },
    { key: "priority", label: "Priority", render: (r) => <Badge tone={priorityTone(r.priority)}>{titleCase(r.priority)}</Badge> },
    { key: "reported", label: "Reported", render: (r) => formatDate(r.reportedAt) },
    { key: "status", label: "Status", render: (r) => <Badge tone={statusTone(r.status)}>{maintenanceLabel(r)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Operations"
        title="Maintenance"
        accent="requests"
        subtitle="Follow every repair reported by staff, give it to the right technician and cancel requests that are no longer needed."
        actions={
          canReport && (
            <Button leftIcon={<Plus size={17} />} onClick={() => setReporting(true)}>
              Report issue
            </Button>
          )
        }
      />

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search request number" />
          <SelectBox label="Priority" value={priority} onChange={query.setFilter("priority")} options={PRIORITY_OPTIONS} />
          <SelectBox label="Category" value={category} onChange={query.setFilter("category")} options={CATEGORY_OPTIONS} />
          <Chips label="Status" options={STATUS_OPTIONS} value={status} onChange={query.setFilter("status")} />
        </Toolbar>

        <DataTable
          columns={columns}
          rows={data?.requests ?? []}
          loading={loading}
          error={error}
          hasData={Boolean(data)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={data?.totalRequests ?? 0}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle="No maintenance requests"
          emptyText="Repairs reported by reception and housekeeping will appear here."
          actions={(r) => (
            <>
              <IconButton icon={Eye} label="View request" onClick={() => setDetailId(idOf(r))} />
              {canAssign && OPEN.includes(r.status) && <IconButton icon={UserCheck} tone="ok" label={r.assignedTo ? "Reassign" : "Assign"} onClick={() => setAssignTarget(r)} />}
              {canAssign && OPEN.includes(r.status) && <IconButton icon={XCircle} tone="danger" label="Cancel request" onClick={() => setCancelTarget(r)} />}
            </>
          )}
        />
      </Panel>

      <ReportIssueModal open={reporting} onClose={() => setReporting(false)} onCreated={() => refetch()} />

      {assignTarget && (
        <AssignModal
          title={assignTarget.assignedTo ? "Reassign repair" : "Assign repair"}
          subtitle={`${assignTarget.requestNumber} · ${assignTarget.title}`}
          roles={ASSIGNEE_ROLES.maintenance}
          currentId={idOf(assignTarget.assignedTo)}
          onSubmit={runAssign}
          onClose={() => setAssignTarget(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="danger"
        title="Cancel this request?"
        message={cancelTarget ? `${cancelTarget.requestNumber} (${cancelTarget.title}) will be cancelled.` : ""}
        confirmText="Cancel request"
        loading={cancelling}
        onConfirm={runCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {detailId && (
        <Modal
          open
          size="lg"
          title={request?.title ?? "Maintenance request"}
          subtitle={request?.requestNumber}
          onClose={() => setDetailId(null)}
          footer={<Button onClick={() => setDetailId(null)}>Close</Button>}
        >
          {detail.loading ? (
            <p className={styles.muted}>Loading…</p>
          ) : detail.error ? (
            <p className={styles.muted}>{detail.error}</p>
          ) : request ? (
            <DetailList
              rows={[
                ["Status", <Badge key="s" tone={statusTone(request.status)}>{maintenanceLabel(request)}</Badge>],
                ["Priority", <Badge key="p" tone={priorityTone(request.priority)}>{titleCase(request.priority)}</Badge>],
                ["Category", titleCase(request.category)],
                ["Room", request.room ? `Room ${request.room.roomNumber} · Floor ${request.room.floor ?? "–"}` : "–"],
                ["Description", request.description],
                ["Reported by", request.reportedBy ? `${request.reportedBy.name} (${titleCase(request.reportedByRole)})` : "–"],
                ["Reported on", formatDate(request.reportedAt, true)],
                ["Assigned to", request.assignedTo?.name ?? "Unassigned"],
                ["Started", request.startedAt ? formatDate(request.startedAt, true) : "–"],
                ["Resolved", request.completedAt ? formatDate(request.completedAt, true) : "–"],
                ["Estimated cost", request.estimatedCost !== undefined && request.estimatedCost !== null ? money(request.estimatedCost) : "–"],
                ["Actual cost", request.actualCost !== undefined && request.actualCost !== null ? money(request.actualCost) : "–"],
                ["Resolution notes", request.resolutionNotes],
                ["Notes", request.notes],
              ]}
            />
          ) : null}
          <p className={styles.footnote}>
            <Wrench size={14} /> Technicians update progress and costs from their own dashboard.
          </p>
        </Modal>
      )}
    </Page>
  );
}
