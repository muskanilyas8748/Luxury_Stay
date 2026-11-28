import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { BedDouble, CalendarCheck, Heart, ImageOff, Sparkles, Users } from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import Pagination from "../../components/common/Pagination/Pagination";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { perksApi } from "../../api/extrasApi";
import { fileUrl } from "../../utils/fileUrl";
import { formatCurrency } from "../../utils/formatters";
import { Chips, EmptyState, ErrorState, Page, SkeletonRows } from "./ExtrasKit";
import styles from "./SavedRooms.module.css";

const LIMIT = 9;

function RoomImage({ room }) {
  const [failed, setFailed] = useState(false);
  const src = fileUrl(room.imageUrl);
  if (!src || failed) {
    return <span className={styles.noImage}><ImageOff size={28} strokeWidth={1.3} /></span>;
  }
  return <img src={src} alt={`Room ${room.roomNumber}`} loading="lazy" onError={() => setFailed(true)} />;
}

function RoomCard({ room, saved, onToggle, index }) {
  return (
    <article className={styles.card} style={{ "--i": index }}>
      <div className={styles.media}>
        <RoomImage room={room} />
        <button
          type="button"
          className={styles.heart}
          data-saved={saved}
          aria-pressed={saved}
          aria-label={saved ? `Remove room ${room.roomNumber} from saved` : `Save room ${room.roomNumber}`}
          onClick={() => onToggle(room)}
        >
          <Heart size={20} fill={saved ? "currentColor" : "none"} />
        </button>
        <span className={styles.price}>{formatCurrency(room.pricePerNight)}<small> / night</small></span>
      </div>
      <div className={styles.body}>
        <h3>Room {room.roomNumber}</h3>
        <p>{room.roomType?.name || "Room"} · Floor {room.floor}</p>
        <ul>
          <li><Users size={14} /> Up to {room.capacity}</li>
          {room.roomType?.bedType && <li><BedDouble size={14} /> {room.roomType.bedType} bed</li>}
        </ul>
        {room.description && <span className={styles.desc}>{room.description}</span>}
        <Link to="/guest/book"><Button size="sm" variant="secondary" fullWidth leftIcon={<CalendarCheck size={15} />}>Book a stay</Button></Link>
      </div>
    </article>
  );
}

export default function SavedRooms() {
  const [tab, setTab] = useState("saved");
  const [page, setPage] = useState(1);

  const saved = useFetch(() => perksApi.wishlist(), []);
  const discover = useFetch(() => perksApi.discoverRooms({ page, limit: LIMIT }), [page]);

  const savedRooms = useMemo(() => saved.data?.rooms ?? [], [saved.data]);
  const savedIds = useMemo(() => new Set(saved.data?.roomIds ?? []), [saved.data]);

  const toggle = async (room) => {
    const id = String(room._id);
    const was = savedIds.has(id);
    // Update the screen immediately, then confirm with the server.
    saved.setData((current) => {
      const rooms = current?.rooms ?? [];
      const nextRooms = was ? rooms.filter((r) => String(r._id) !== id) : [{ ...room, savedAt: new Date().toISOString() }, ...rooms];
      return { ...current, rooms: nextRooms, roomIds: nextRooms.map((r) => String(r._id)) };
    });
    try {
      const res = await perksApi.toggleSaved(id);
      toast.success(res.saved ? "Saved to your list." : "Removed from saved rooms.");
    } catch (err) {
      toast.error(getErrorMessage(err));
      saved.refetch();
    }
  };

  const discoverRooms = discover.data?.rooms ?? [];
  const pagination = discover.data?.pagination;

  return (
    <Page>
      <Masthead
        title="Saved"
        accent="rooms"
        icon={Heart}
        subtitle="Keep a shortlist of the rooms you love and come back to book them whenever you are ready."
      />

      <Chips
        label="View"
        value={tab}
        onChange={setTab}
        options={[
          { value: "saved", label: "My saved rooms", count: savedRooms.length },
          { value: "discover", label: "Discover rooms" },
        ]}
      />

      {tab === "saved" ? (
        saved.loading && !saved.data ? (
          <SkeletonRows rows={4} />
        ) : saved.error && !saved.data ? (
          <ErrorState message={saved.error} onRetry={saved.refetch} />
        ) : savedRooms.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Your list is empty"
            text="Tap the heart on any room to save it here."
            action={<Button size="sm" leftIcon={<Sparkles size={15} />} onClick={() => setTab("discover")}>Discover rooms</Button>}
          />
        ) : (
          <div className={styles.grid}>
            {savedRooms.map((room, index) => (
              <RoomCard key={room._id} room={room} saved onToggle={toggle} index={index} />
            ))}
          </div>
        )
      ) : discover.loading && !discover.data ? (
        <SkeletonRows rows={4} />
      ) : discover.error && !discover.data ? (
        <ErrorState message={discover.error} onRetry={discover.refetch} />
      ) : discoverRooms.length === 0 ? (
        <EmptyState icon={BedDouble} title="No rooms to show" text="Please check again soon." />
      ) : (
        <>
          <div className={styles.grid}>
            {discoverRooms.map((room, index) => (
              <RoomCard key={room._id} room={room} saved={savedIds.has(String(room._id))} onToggle={toggle} index={index} />
            ))}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <Pagination page={page} totalPages={pagination.totalPages} totalItems={pagination.totalRooms} limit={LIMIT} limits={[LIMIT]} onPageChange={setPage} />
          )}
        </>
      )}
    </Page>
  );
}
