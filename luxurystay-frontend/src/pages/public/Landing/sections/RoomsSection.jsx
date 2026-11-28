import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BedDouble,
  Maximize2,
  Sparkles,
  Crown,
  ChevronDown,
} from "lucide-react";

import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";
import { fileUrl } from "../../../../utils/fileUrl";
import styles from "./RoomsSection.module.css";

const INITIAL_VISIBLE = 3;
const LOAD_STEP = 3;
const API_LIMIT = 1000;

const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rooms)) return payload.rooms;
  if (Array.isArray(payload?.data?.rooms)) return payload.data.rooms;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const getRoomImage = (room) => {
  const candidates = [
    room?.imageUrl,
    room?.image,
    room?.images?.[0]?.url,
    room?.images?.[0],
    room?.roomType?.image,
  ];

  return (
    candidates.find(
      (item) => typeof item === "string" && item.trim()
    ) || ""
  );
};

const getRoomNumber = (room) =>
  room?.roomNumber || room?.number || room?.name || "Guest Room";

const getRoomTitle = (room) =>
  room?.roomType?.name ||
  room?.roomTypeName ||
  "Luxury Accommodation";

const getFloor = (room) => {
  const floor = room?.floor;

  if (floor === undefined || floor === null || floor === "") {
    return null;
  }

  return Number(floor) === 0
    ? "Ground Floor"
    : `Floor ${floor}`;
};

const getPrice = (room) =>
  room?.pricePerNight ??
  room?.price ??
  room?.roomType?.basePrice ??
  null;

const formatPrice = (price) => {
  if (price === null || price === undefined || price === "") {
    return null;
  }

  const amount = Number(price);

  if (!Number.isFinite(amount)) return null;

  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(amount);
};

const getDescription = (room) =>
  room?.description ||
  room?.roomType?.description ||
  "Thoughtfully designed interiors, exceptional comfort and timeless elegance come together to create a truly memorable stay.";

function RoomCard({ room, index }) {
  const [imageFailed, setImageFailed] = useState(false);

  const imagePath = getRoomImage(room);
  const imageSrc = imagePath ? fileUrl(imagePath) : "";

  const roomNumber = getRoomNumber(room);
  const roomTitle = getRoomTitle(room);
  const floor = getFloor(room);
  const price = formatPrice(getPrice(room));
  const description = getDescription(room);

  const roomId = room?._id || room?.id;

  const roomPath = roomId
    ? `/rooms/${roomId}`
    : "/rooms";

  return (
    <article
      className={styles.roomCard}
      style={{ "--card-index": index }}
    >
      <div className={styles.cardFrame}>
        <div className={styles.cardInner}>


          <Link
            to={roomPath}
            className={styles.imageLink}
            aria-label={`View ${roomTitle}`}
          >
            <div className={styles.imageWrap}>
              {imageSrc && !imageFailed ? (
                <img
                  src={imageSrc}
                  alt={`${roomTitle} - Room ${roomNumber}`}
                  className={styles.roomImage}
                  loading={index < 3 ? "eager" : "lazy"}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className={styles.imageFallback}>
                  <BedDouble size={48} strokeWidth={1.1} />
                  <span>LuxuryStay Collection</span>
                </div>
              )}

              <div className={styles.imageOverlay} />

              <div className={styles.imageTop}>
                <span className={styles.collectionTag}>
                  <Crown size={13} strokeWidth={1.5} />
                  SIGNATURE COLLECTION
                </span>

                <span className={styles.imageIndex}>
                  {String(index + 1).padStart(2, "0")}
                  <span />
                </span>
              </div>

              <div className={styles.imageBottom}>
                <div className={styles.imageCaption}>
                  <span className={styles.imageEyebrow}>
                    ROOM {roomNumber}
                  </span>

                  <h3>{roomTitle}</h3>
                </div>

                <span className={styles.imageArrow}>
                  <ArrowUpRight
                    size={21}
                    strokeWidth={1.5}
                  />
                </span>
              </div>

              <div className={styles.imageDecoration}>
                <span />
                <span />
                <span />
              </div>
            </div>
          </Link>


          <div className={styles.cardContent}>

            <div className={styles.cardHeading}>
              <div className={styles.roomHeading}>
                <span className={styles.smallLabel}>
                  <Sparkles size={11} />
                  EXCLUSIVE ACCOMMODATION
                </span>

                <h3>{roomTitle}</h3>
              </div>

              <div className={styles.price}>
                {price ? (
                  <>
                    <strong>{price} / Night</strong>

                  </>
                ) : (
                  <>
                    <strong className={styles.priceOnRequest}>
                      Enquire
                    </strong>
                    <span>PRICE</span>
                  </>
                )}
              </div>
            </div>
<p className={styles.description}>
  {description?.split(" ").slice(0, 15).join(" ")}
  {description?.split(" ").length > 15 ? "..." : ""}
</p>


            <div className={styles.roomMeta}>
              <div className={styles.metaItem}>
                <span className={styles.metaIcon}>
                  <BedDouble size={16} strokeWidth={1.5} />
                </span>

                <div className={styles.metaText}>
                  <span>ROOM NUMBER</span>
                  <strong>{roomNumber}</strong>
                </div>
              </div>

              {floor && (
                <div className={styles.metaItem}>
                  <span className={styles.metaIcon}>
                    <Maximize2 size={15} strokeWidth={1.5} />
                  </span>

                  <div className={styles.metaText}>
                    <span>LOCATION</span>
                    <strong>{floor}</strong>
                  </div>
                </div>
              )}
            </div>


            <div className={styles.cardFooter}>
              <div className={styles.footerBrand}>
                <span className={styles.footerDiamond}>✧</span>
                <span>THE ART OF A BETTER STAY</span>
              </div>

              <Link
                to={roomPath}
                className={styles.discoverLink}
              >
                Details

                <span>
                  <ArrowUpRight size={15} />
                </span>
              </Link>
            </div>
          </div>

          <div className={styles.cornerOrnament} />
        </div>
      </div>
    </article>
  );
}

export default function RoomsSection() {
  const { data, loading, error, refetch } = useFetch(() =>
    publicApi.getRooms({ limit: API_LIMIT })
  );

  const rooms = useMemo(() => {
    const list = toList(data);

    const uniqueRooms = new Map();

    list.forEach((room, index) => {
      const id = room?._id || room?.id || `room-${index}`;

      if (!uniqueRooms.has(id)) {
        uniqueRooms.set(id, room);
      }
    });

    return Array.from(uniqueRooms.values());
  }, [data]);

  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const visibleRooms = rooms.slice(0, visibleCount);

  const hasMoreRooms = visibleCount < rooms.length;

  const remainingRooms = Math.max(
    rooms.length - visibleCount,
    0
  );

  const handleShowMore = () => {
    setVisibleCount((previous) =>
      Math.min(previous + LOAD_STEP, rooms.length)
    );
  };

  const handleRetry = () => {
    setVisibleCount(INITIAL_VISIBLE);
    refetch();
  };

  const loginState = {
    from: {
      pathname: "/rooms",
    },
  };

  return (
    <section className={styles.roomsSection} id="rooms">
      <div className={styles.backgroundGlow} />

      <div className={styles.container}>


        <header className={styles.headingArea}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>THE LUXURYSTAY COLLECTION</span>
            <span className={styles.eyebrowLine} />
          </div>

          <h2 className={styles.sectionTitle}>
            Find your place ! {""}
            <span> Our Rooms</span>
          </h2>

          <p className={styles.sectionDescription}>
            Discover thoughtfully designed spaces where
            refined interiors, exceptional comfort and
            timeless elegance come together.
          </p>

          {!loading && !error && rooms.length > 0 && (
            <div className={styles.collectionStats}>
              <span className={styles.statsIcon}>
                <BedDouble size={17} />
              </span>

              <div>
                <strong>{rooms.length}</strong>
                <span> SIGNATURE ROOMS AVAILABLE</span>
              </div>
            </div>
          )}
        </header>


        <div className={styles.galleryIntro}>
          <div className={styles.galleryLabel}>
            <span className={styles.galleryNumber}>01</span>
            <span>CURATED LIVING SPACES</span>
          </div>

          <span className={styles.galleryRight}>
            A SPACE THAT FEELS LIKE YOUR OWN
          </span>
        </div>


        {loading ? (
          <div className={styles.roomGrid}>
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                className={styles.skeletonCard}
                key={index}
              >
                <div className={styles.skeletonImage} />

                <div className={styles.skeletonBody}>
                  <div className={styles.skeletonLine} />
                  <div className={styles.skeletonLineShort} />
                  <div className={styles.skeletonLine} />
                  <div className={styles.skeletonLineShort} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (


          <div className={styles.stateMessage}>
            <div className={styles.stateIcon}>
              <BedDouble size={25} />
            </div>

            <h3>Something went wrong</h3>

            <p>
              We couldn't load our beautiful rooms.
              Please try again.
            </p>

            <button
              className={styles.retryButton}
              onClick={handleRetry}
              type="button"
            >
              <ArrowUpRight size={16} />
              Try Again
            </button>
          </div>
        ) : rooms.length === 0 ? (


          <div className={styles.stateMessage}>
            <div className={styles.stateIcon}>
              <BedDouble size={27} />
            </div>

            <h3>Your next stay awaits</h3>

            <p>
              Our signature rooms will be showcased here soon.
            </p>
          </div>
        ) : (


          <>
            <div className={styles.roomGrid}>
              {visibleRooms.map((room, index) => (
                <RoomCard
                  key={room._id || room.id || index}
                  room={room}
                  index={index}
                />
              ))}
            </div>


            {hasMoreRooms && (
              <div className={styles.loadMoreWrap}>
                <div className={styles.loadMoreInfo}>
                  <span>
                    SHOWING
                    <strong>{visibleRooms.length}</strong>
                    OF
                    <strong>{rooms.length}</strong>
                    ROOMS
                  </span>

                  <div className={styles.progressTrack}>
                    <span
                      style={{
                        width: `${
                          (visibleRooms.length / rooms.length) * 100
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.loadMoreButton}
                  onClick={handleShowMore}
                >
                  <span className={styles.loadMoreText}>
                    Discover More Rooms

                    <small>
                      Explore {Math.min(LOAD_STEP, remainingRooms)} more
                      {remainingRooms === 1 ? " room" : " rooms"}
                    </small>
                  </span>

                  <span className={styles.loadMoreIcon}>
                    <ChevronDown size={19} />
                  </span>
                </button>

                <p className={styles.loadMoreNote}>
                  EVERY ROOM TELLS A STORY OF COMFORT & ELEGANCE
                </p>
              </div>
            )}


            {!hasMoreRooms && rooms.length > INITIAL_VISIBLE && (
              <div className={styles.allRoomsLoaded}>
                <span className={styles.loadedIcon}>
                  <Sparkles size={16} />
                </span>

                <div>
                  <strong>You've explored the entire collection</strong>
                  <span>
                    All {rooms.length} signature rooms are now displayed.
                  </span>
                </div>

                <span className={styles.loadedLine} />
              </div>
            )}
          </>
        )}


        {!loading && !error && rooms.length > 0 && (
          <div className={styles.exploreWrap}>
            <Link
              to="/login"
              state={loginState}
              className={styles.exploreButton}
            >
              <span>Explore Your Stay</span>

              <span className={styles.exploreIcon}>
                <ArrowUpRight size={17} />
              </span>
            </Link>

            <p className={styles.loadMoreNote}>
              SIGN IN TO EXPLORE YOUR COMPLETE GUEST EXPERIENCE
            </p>
          </div>
        )}


        <div className={styles.galleryEnd}>
          <span />
          <Sparkles size={13} strokeWidth={1.3} />
          <p>WHERE EVERY MOMENT FEELS EXTRAORDINARY</p>
          <span />
        </div>
      </div>
    </section>
  );
}