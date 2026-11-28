import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, BedDouble, Layers, Play, Sparkles, Wrench } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { getRoomBoard, startCleaningTask } from "../../api/housekeepingApi";
import { Button, EmptyBlock, ErrorBlock, LiveDot, Notice, PageHero, Pill, RefreshButton, SearchField, Sheet, SkeletonGrid } from "./HousekeepingKit";
import {
  PRIORITY_META,
  ROOM_STATUS_META,
  ROOM_STATUS_ORDER,
  TASK_STATUS_META,
  canStartTask,
  compareRoomNumbers,
  idOf,
  titleCase,
  toneStyle,
  useAutoRefresh,
  userIdOf,
} from "./housekeepingUtils";
import styles from "./RoomBoard.module.css";

const floorLabel = (floor) => (Number(floor) === 0 ? "Ground floor" : `Floor ${floor}`);

export default function RoomBoard() {
  const navigate = useNavigate();
  const { user } = useAuth() ?? {};
  const userId = userIdOf(user);

  const { data, loading, error, refetch } = useFetch(() => getRoomBoard().then((board) => ({ ...board, loadedAt: Date.now() })), []);
  useAutoRefresh(refetch);

  const [status, setStatus] = useState("all");
  const [floor, setFloor] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const floors = useMemo(() => [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b), [rooms]);
  const selected = rooms.find((room) => idOf(room) === selectedId) ?? null;

  const summary = useMemo(() => {
    const counts = Object.fromEntries(ROOM_STATUS_ORDER.map((key) => [key, 0]));
    rooms.forEach((room) => {
      const live = room.liveStatus ?? room.status;
      if (counts[live] !== undefined) counts[live] += 1;
    });
    return counts;
  }, [rooms]);

  const grouped = useMemo(() => {
    const query = search.trim().toLowerCase();
    const byFloor = new Map();
    rooms
      .filter((room) => {
        if (status !== "all" && (room.liveStatus ?? room.status) !== status) return false;
        if (floor !== "all" && String(room.floor) !== floor) return false;
        if (!query) return true;
        return `${room.roomNumber} ${room.roomType?.name ?? ""}`.toLowerCase().includes(query);
      })
      .sort((a, b) => compareRoomNumbers(a.roomNumber, b.roomNumber))
      .forEach((room) => {
        if (!byFloor.has(room.floor)) byFloor.set(room.floor, []);
        byFloor.get(room.floor).push(room);
      });
    return [...byFloor.entries()].sort(([a], [b]) => a - b);
  }, [rooms, status, floor, search]);

  const initialLoad = loading && !data;
  const shownCount = grouped.reduce((sum, [, list]) => sum + list.length, 0);

  const startTask = async (task, roomNumber) => {
    setBusyId(idOf(task));
    try {
      await startCleaningTask(idOf(task));
      toast.success(`Room ${roomNumber} started. Good luck!`);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      await refetch();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow="Housekeeping"
        title="Room"
        accent="board"
        subtitle="Every room in the hotel at a glance. Rooms marked Cleaning are waiting for housekeeping, tap a room to see its open tasks."
        actions={
          <>
            <RefreshButton onClick={() => refetch()} loading={loading && Boolean(data)} />
            <LiveDot at={data?.loadedAt} />
          </>
        }
      />

      <div className={styles.summary} role="group" aria-label="Filter rooms by status">
        <button type="button" data-active={status === "all"} onClick={() => setStatus("all")} style={toneStyle("gold")}>
          <strong>{initialLoad ? "–" : rooms.length}</strong>
          <span>All rooms</span>
        </button>
        {ROOM_STATUS_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            data-active={status === key}
            onClick={() => setStatus(status === key ? "all" : key)}
            style={toneStyle(ROOM_STATUS_META[key].tone)}
          >
            <strong>{initialLoad ? "–" : summary[key]}</strong>
            <span>{ROOM_STATUS_META[key].label}</span>
          </button>
        ))}
      </div>

      <div className={styles.toolbar}>
        <label className={styles.select}>
          <select value={floor} onChange={(event) => setFloor(event.target.value)} aria-label="Filter by floor">
            <option value="all">All floors</option>
            {floors.map((value) => (
              <option key={value} value={String(value)}>
                {floorLabel(value)}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.searchWrap}>
          <SearchField value={search} onChange={setSearch} placeholder="Search room number or type" />
        </div>
      </div>

      {initialLoad && <SkeletonGrid count={4} height={140} />}
      {!initialLoad && error && !data && <ErrorBlock message={error} onRetry={refetch} />}
      {error && data && <Notice tone="bad">Could not refresh: {error}. Showing the last loaded data.</Notice>}

      {data && shownCount === 0 && (
        <EmptyBlock
          icon={BedDouble}
          title={rooms.length === 0 ? "No rooms found" : "No rooms match your filters"}
          text={rooms.length === 0 ? "Rooms added by the admin will appear here." : "Try another status, floor or search."}
        />
      )}

      {grouped.map(([floorNumber, list], groupIndex) => (
        <section key={floorNumber} className={styles.floor} style={{ "--g": groupIndex }}>
          <h2>
            <Layers size={16} /> {floorLabel(floorNumber)} <small>{list.length} {list.length === 1 ? "room" : "rooms"}</small>
          </h2>
          <div className={styles.rooms}>
            {list.map((room, index) => {
              const meta = ROOM_STATUS_META[room.liveStatus ?? room.status] ?? ROOM_STATUS_META.inactive;
              const open = room.openTasks ?? [];
              const hasUrgent = open.some((task) => task.priority === "urgent");
              return (
                <button
                  key={idOf(room)}
                  type="button"
                  className={styles.room}
                  style={{ ...toneStyle(meta.tone), "--i": Math.min(index, 14) }}
                  data-needs={room.status === "cleaning" || undefined}
                  onClick={() => setSelectedId(idOf(room))}
                  aria-label={`Room ${room.roomNumber}, ${meta.label}, ${open.length} open tasks`}
                >
                  <strong>{room.roomNumber}</strong>
                  <small>{room.roomType?.name ?? "Room"}</small>
                  <Pill tone={meta.tone} dot>
                    {meta.label}
                  </Pill>
                  {open.length > 0 && (
                    <span className={styles.tasks} data-urgent={hasUrgent || undefined}>
                      <Sparkles size={12} /> {open.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {/* ---------- room sheet ---------- */}
      <Sheet
        open={Boolean(selected)}
        icon={BedDouble}
        title={selected ? `Room ${selected.roomNumber}` : ""}
        subtitle={selected ? `${floorLabel(selected.floor)} · ${selected.roomType?.name ?? "Room"}` : ""}
        busy={busyId !== null}
        onClose={() => setSelectedId(null)}
        footer={
          selected && (
            <>
              <Button variant="soft" icon={Wrench} onClick={() => navigate("/housekeeping/maintenance", { state: { roomId: idOf(selected) } })}>
                Report an issue
              </Button>
              <Button icon={ArrowRight} onClick={() => navigate("/housekeeping/tasks")}>
                Open my tasks
              </Button>
            </>
          )
        }
      >
        {selected && (
          <>
            <div className={styles.sheetStatus}>
              <Pill tone={ROOM_STATUS_META[selected.liveStatus ?? selected.status]?.tone} dot>
                {ROOM_STATUS_META[selected.liveStatus ?? selected.status]?.label ?? titleCase(selected.liveStatus ?? selected.status)}
              </Pill>
              <span>{(selected.openTasks ?? []).length} open task(s)</span>
            </div>

            {(selected.openTasks ?? []).length === 0 ? (
              <p className={styles.none}>No open housekeeping tasks for this room.</p>
            ) : (
              <ul className={styles.taskList}>
                {selected.openTasks.map((task) => (
                  <li key={idOf(task)} style={toneStyle(PRIORITY_META[task.priority]?.tone)}>
                    <div>
                      <strong>{task.taskNumber}</strong>
                      <span>
                        {TASK_STATUS_META[task.status]?.label ?? titleCase(task.status)} · {PRIORITY_META[task.priority]?.label ?? titleCase(task.priority)} priority
                        {task.assignedTo?.name ? ` · ${task.assignedTo.name}` : " · Unassigned"}
                      </span>
                    </div>
                    {canStartTask(task, userId) && (
                      <Button size="sm" icon={Play} loading={busyId === idOf(task)} disabled={busyId !== null} onClick={() => startTask(task, selected.roomNumber)}>
                        {task.assignedTo ? "Start" : "Claim"}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Sheet>
    </div>
  );
}