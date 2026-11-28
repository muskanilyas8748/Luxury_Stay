import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BedDouble, ImageOff, Layers, Sparkles, Users } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { housekeepingApi, roomsApi, ROOM_STATUSES } from "../../api/managerApi";
import { fileUrl } from "../../utils/fileUrl";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import Pagination from "../../components/common/Pagination/Pagination";
import { errorText, idOf, money, priorityTone, statusTone, titleCase, useListQuery } from "./managerHelpers";
import { Badge, Chips, DetailList, EmptyState, ErrorState, Page, PageHeader, Panel, SearchBox, SelectBox, StatCard, StatGrid, Toolbar } from "./managerUi";
import styles from "./Rooms.module.css";

const LIMIT = 12;

function RoomImage({ room }) {
  const [failed, setFailed] = useState(false);
  const src = fileUrl(room.imageUrl);
  if (!src || failed) {
    return (
      <span className={styles.noImage}>
        <ImageOff size={26} strokeWidth={1.3} />
      </span>
    );
  }
  return <img src={src} alt={`Room ${room.roomNumber}`} loading="lazy" onError={() => setFailed(true)} />;
}

export default function Rooms() {
  const navigate = useNavigate();
  const query = useListQuery({ status: "all", floor: "all" });
  const { status, floor } = query.filters;

  const board = useFetch(() => housekeepingApi.board(), []);
  const { data, loading, error, refetch } = useFetch(
    () => roomsApi.list({ page: query.page, limit: LIMIT, search: query.debouncedSearch, status, isActive: "true", floor: floor === "all" ? "" : floor }),
    [query.page, query.debouncedSearch, status, floor]
  );
  const [selected, setSelected] = useState(null);

  const summary = board.data?.summary;
  const openTasks = useMemo(() => {
    const map = new Map();
    (board.data?.rooms ?? []).forEach((room) => map.set(idOf(room), room.openTasks ?? []));
    return map;
  }, [board.data]);

  const floors = useMemo(() => {
    const list = [...new Set((board.data?.rooms ?? []).map((room) => room.floor))].sort((a, b) => a - b);
    return [{ value: "all", label: "All floors" }, ...list.map((value) => ({ value: String(value), label: value === 0 ? "Ground floor" : `Floor ${value}` }))];
  }, [board.data]);

  const statusOptions = [
    { value: "all", label: "All", count: board.data?.totalRooms },
    ...ROOM_STATUSES.filter((value) => value !== "inactive").map((value) => ({ value, label: titleCase(value), count: summary?.[value] })),
  ];

  const rooms = data?.rooms ?? [];
  const pagination = data?.pagination;
  const selectedTasks = selected ? (openTasks.get(idOf(selected)) ?? []) : [];

  return (
    <Page>
      <PageHeader
        eyebrow="Inventory"
        title="Room"
        accent="status board"
        subtitle="See every room, its current status and the cleaning work still open. Room details and prices are managed by the administrator."
        actions={
          <Button variant="secondary" leftIcon={<Sparkles size={16} />} onClick={() => navigate("/manager/housekeeping")}>
            Cleaning tasks
          </Button>
        }
      />

      <StatGrid>
        <StatCard index={0} icon={BedDouble} label="Active rooms" value={board.data?.totalRooms ?? "–"} />
        <StatCard index={1} icon={BedDouble} label="Available" value={summary?.available ?? "–"} tone="ok" />
        <StatCard index={2} icon={Users} label="Occupied" value={summary?.occupied ?? "–"} tone="info" />
        <StatCard index={3} icon={Sparkles} label="Cleaning" value={summary?.cleaning ?? "–"} tone="warn" />
        <StatCard index={4} icon={Layers} label="Maintenance" value={summary?.maintenance ?? "–"} tone={summary?.maintenance ? "bad" : "ok"} />
      </StatGrid>

      <Panel flush>
        <Toolbar>
          <SearchBox value={query.search} onChange={query.setSearch} placeholder="Search room number" />
          <SelectBox label="Floor" value={floor} onChange={query.setFilter("floor")} options={floors} />
          <Chips label="Status" options={statusOptions} value={status} onChange={query.setFilter("status")} />
        </Toolbar>

        <div className={styles.body}>
          {loading && !data ? (
            <div className={styles.grid} aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className={styles.skeleton} style={{ "--i": i }} />
              ))}
            </div>
          ) : error && !data ? (
            <ErrorState message={errorText(error)} onRetry={() => refetch()} />
          ) : rooms.length === 0 ? (
            <EmptyState title="No rooms found" text="Try another status, floor or room number." icon={BedDouble} />
          ) : (
            <div className={styles.grid} data-dim={loading ? "true" : undefined}>
              {rooms.map((room, index) => {
                const tasks = openTasks.get(idOf(room)) ?? [];
                return (
                  <button key={idOf(room)} type="button" className={styles.card} style={{ "--i": index }} onClick={() => setSelected(room)}>
                    <span className={styles.photo}>
                      <RoomImage room={room} />
                      <span className={styles.statusTag}>
                        <Badge tone={statusTone(room.liveStatus ?? room.status)}>{titleCase(room.liveStatus ?? room.status)}</Badge>
                      </span>
                    </span>
                    <span className={styles.info}>
                      <strong>Room {room.roomNumber}</strong>
                      <small>
                        {room.roomType?.name ?? "Room"} · {room.floor === 0 ? "Ground floor" : `Floor ${room.floor}`}
                      </small>
                      <span className={styles.meta}>
                        <span>
                          <Users size={14} /> {room.capacity}
                        </span>
                        <b>{money(room.pricePerNight)}</b>
                      </span>
                      {tasks.length > 0 && (
                        <span className={styles.tasks}>
                          <Sparkles size={13} /> {tasks.length} open task{tasks.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {pagination && pagination.totalPages > 0 && (
          <div className={styles.pager}>
            <Pagination
              page={query.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalRooms}
              limit={LIMIT}
              limits={[LIMIT]}
              onPageChange={query.setPage}
            />
          </div>
        )}
      </Panel>

      {selected && (
        <Modal
          open
          size="lg"
          title={`Room ${selected.roomNumber}`}
          subtitle={`${selected.roomType?.name ?? "Room"} · ${selected.floor === 0 ? "Ground floor" : `Floor ${selected.floor}`}`}
          onClose={() => setSelected(null)}
          footer={<Button onClick={() => setSelected(null)}>Close</Button>}
        >
          <div className={styles.detail}>
            <div className={styles.detailPhoto}>
              <RoomImage room={selected} />
            </div>
            <DetailList
              rows={[
                ["Status", <Badge key="s" tone={statusTone(selected.liveStatus ?? selected.status)}>{titleCase(selected.liveStatus ?? selected.status)}</Badge>],
                ["Price per night", money(selected.pricePerNight)],
                ["Capacity", `${selected.capacity} guest(s)`],
                ["Bed type", selected.roomType?.bedType],
                ["Active", selected.isActive ? "Yes" : "No"],
                ["Amenities", Array.isArray(selected.amenities) && selected.amenities.length ? selected.amenities.join(", ") : "–"],
                ["Description", selected.description],
              ]}
            />
          </div>

          <h3 className={styles.sub}>Open housekeeping tasks</h3>
          {selectedTasks.length === 0 ? (
            <p className={styles.muted}>No cleaning work is open for this room.</p>
          ) : (
            <ul className={styles.taskList}>
              {selectedTasks.map((task) => (
                <li key={idOf(task)}>
                  <div>
                    <strong>{task.taskNumber}</strong>
                    <small>{task.assignedTo?.name ? `Assigned to ${task.assignedTo.name}` : "Not assigned yet"}</small>
                  </div>
                  <div className={styles.taskTags}>
                    <Badge tone={priorityTone(task.priority)}>{titleCase(task.priority)}</Badge>
                    <Badge tone={statusTone(task.status)}>{titleCase(task.status)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </Page>
  );
}