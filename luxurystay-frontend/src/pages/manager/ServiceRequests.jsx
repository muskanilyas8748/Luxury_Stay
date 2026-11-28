import { useState } from "react";
import { Eye, Info } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { PRIORITIES, SERVICE_STATUSES, SERVICE_TYPES, serviceRequestsApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { filterOptions, formatDate, money, priorityTone, statusTone, titleCase, useListQuery } from "./managerHelpers";
import { Badge, Chips, DataTable, DetailList, IconButton, Page, PageHeader, Panel, Person, SearchBox, SelectBox, Toolbar } from "./managerUi";
import styles from "./ServiceRequests.module.css";

const LIMIT = 10;
const STATUS_OPTIONS = filterOptions("All", SERVICE_STATUSES);
const TYPE_OPTIONS = filterOptions("All services", SERVICE_TYPES);
const PRIORITY_OPTIONS = filterOptions("All priorities", PRIORITIES);

export default function ServiceRequests() {
  const query = useListQuery({ status: "all", serviceType: "all", priority: "all" });
  const { status, serviceType, priority } = query.filters;

  const { data, loading, error, refetch } = useFetch(
    () => serviceRequestsApi.list({ page: query.page, limit: LIMIT, status, serviceType, priority, search: query.debouncedSearch }),
    [query.page, status, serviceType, priority, query.debouncedSearch]
  );
  const [detail, setDetail] = useState(null);

  const columns = [
    {
      key: "service",
      label: "Service",
      render: (r) => (
        <div className={styles.stack}>
          <strong>{titleCase(r.serviceType)}</strong>
          <small>{r.requestNumber}</small>
        </div>
      ),
    },
    { key: "guest", label: "Guest", render: (r) => <Person name={r.guest?.name ?? "Guest"} sub={r.room?.roomNumber ? `Room ${r.room.roomNumber}` : undefined} /> },
    { key: "qty", label: "Qty", align: "center", render: (r) => r.quantity },
    { key: "total", label: "Amount", render: (r) => <strong>{money(r.totalAmount)}</strong> },
    { key: "priority", label: "Priority", render: (r) => <Badge tone={priorityTone(r.priority)}>{titleCase(r.priority)}</Badge> },
    { key: "requested", label: "Requested", render: (r) => formatDate(r.requestedAt, true) },
    { key: "status", label: "Status", render: (r) => <Badge tone={statusTone(r.status)}>{titleCase(r.status)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Guest experience"
        title="Guest"
        accent="services"
        subtitle="Room service, laundry, transfers and other requests from in-house guests. Reception handles assignment; here you keep watch on delivery."
      />

      <p className={styles.notice}>
        <Info size={16} />
        <span>This view is read-only for managers. Staff accept and complete requests from their own dashboards.</span>
      </p>

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search request number" />
          <SelectBox label="Service" value={serviceType} onChange={query.setFilter("serviceType")} options={TYPE_OPTIONS} />
          <SelectBox label="Priority" value={priority} onChange={query.setFilter("priority")} options={PRIORITY_OPTIONS} />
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
          emptyTitle="No service requests"
          emptyText="Requests made by guests during their stay will show up here."
          actions={(r) => <IconButton icon={Eye} label="View request" onClick={() => setDetail(r)} />}
        />
      </Panel>

      {detail && (
        <Modal
          open
          size="md"
          title={titleCase(detail.serviceType)}
          subtitle={detail.requestNumber}
          onClose={() => setDetail(null)}
          footer={<Button onClick={() => setDetail(null)}>Close</Button>}
        >
          <DetailList
            rows={[
              ["Status", <Badge key="s" tone={statusTone(detail.status)}>{titleCase(detail.status)}</Badge>],
              ["Priority", <Badge key="p" tone={priorityTone(detail.priority)}>{titleCase(detail.priority)}</Badge>],
              ["Guest", detail.guest?.name],
              ["Phone", detail.guest?.phone],
              ["Room", detail.room?.roomNumber ? `Room ${detail.room.roomNumber}` : "–"],
              ["Description", detail.description],
              ["Quantity", detail.quantity],
              ["Unit price", money(detail.price)],
              ["Total", money(detail.totalAmount)],
              ["Assigned to", detail.assignedTo?.name ?? "Not assigned"],
              ["Requested", formatDate(detail.requestedAt, true)],
              ["Completed", detail.completedAt ? formatDate(detail.completedAt, true) : "–"],
              ["Notes", detail.notes],
            ]}
          />
        </Modal>
      )}
    </Page>
  );
}
