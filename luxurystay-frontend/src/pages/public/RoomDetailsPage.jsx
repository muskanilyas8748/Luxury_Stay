
import { useEffect, useMemo, useRef, useState } from "react";

import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";

import {
  ArrowLeft,
  ArrowUpRight,
  BedDouble,
  Bath,
  Check,
  Coffee,
  Dumbbell,
  Car,
  Flame,
  Phone,
  Shirt,
  Snowflake,
  Tv,
  Utensils,
  Waves,
  Wifi,
  Wine,
  Vault,
  ChevronLeft,
  ChevronRight,
  Crown,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { useAuth } from "../../hooks/useAuth";
import * as publicApi from "../../api/publicApi";
import { getDashboardPath } from "../../app/roleConfig";
import { fileUrl } from "../../utils/fileUrl";

import styles from "./RoomDetailsPage.module.css";


const asUrl = (value) =>
  typeof value === "string" ? value : value?.url ?? value?.src ?? "";

const unwrapRoom = (payload) =>
  payload?.data?.room ??
  payload?.room ??
  payload?.data ??
  payload ??
  null;

const toNames = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) => (typeof item === "string" ? item : item?.name))
    .filter(Boolean);

const titleCase = (value) =>
  String(value ?? "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatPrice = (price) => {
  const amount = Number(price);

  if (price === null || price === undefined || price === "") {
    return null;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(amount);
};


function Reveal({
  as: Tag = "div",
  className,
  delay = 0,
  children,
  ...rest
}) {
  const ref = useRef(null);

  const [seen, setSeen] = useState(() => {
    if (typeof window === "undefined") {
      return true;
    }

    if (typeof IntersectionObserver === "undefined") {
      return true;
    }

    return window
      .matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
  });

  useEffect(() => {
    if (seen) return undefined;

    const node = ref.current;

    if (!node) return undefined;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -6% 0px",
      }
    );

    io.observe(node);

    return () => io.disconnect();
  }, [seen]);

  return (
    <Tag
      ref={ref}
      className={className}
      data-reveal=""
      data-in={seen}
      style={{ "--d": `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}


function ScrollLine({ className }) {
  const ref = useRef(null);

  useEffect(() => {
    const update = () => {
      const max =
        document.documentElement.scrollHeight - window.innerHeight;

      const progress =
        max > 0 ? Math.min(1, window.scrollY / max) : 0;

      if (ref.current) {
        ref.current.style.transform = `scaleX(${progress})`;
      }
    };

    update();

    window.addEventListener("scroll", update, {
      passive: true,
    });

    window.addEventListener("resize", update);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <span
      ref={ref}
      className={className}
      aria-hidden="true"
    />
  );
}


const AMENITY_ICONS = [
  [/wi-?fi|internet|wireless/i, Wifi],
  [/\btv\b|television|netflix|cable|satellite/i, Tv],
  [/air ?con|a\/c|\bac\b|cooling|climate/i, Snowflake],
  [/heat|fireplace|warm/i, Flame],
  [/coffee|tea|kettle|nespresso/i, Coffee],
  [/mini ?bar|\bbar\b|wine|drink/i, Wine],
  [/bath|tub|shower|jacuzzi|spa/i, Bath],
  [/safe|locker|vault/i, Vault],
  [/park|\bcar\b|valet|shuttle|airport/i, Car],
  [
    /breakfast|dining|kitchen|meal|restaurant|food|room service/i,
    Utensils,
  ],
  [/pool|swim|\bsea\b|beach/i, Waves],
  [/gym|fitness|workout/i, Dumbbell],
  [/phone|call/i, Phone],
  [/laundry|iron|wardrobe|robe|closet/i, Shirt],
];

const amenityIcon = (name) =>
  AMENITY_ICONS.find(([rule]) => rule.test(name))?.[1] ?? Check;


const STATUS_INFO = {
  available: {
    label: "Available",
    tone: "ok",
  },
  occupied: {
    label: "Currently Occupied",
    tone: "bad",
  },
  reserved: {
    label: "Reserved",
    tone: "warn",
  },
  cleaning: {
    label: "Being Prepared",
    tone: "warn",
  },
  maintenance: {
    label: "Under Maintenance",
    tone: "bad",
  },
  inactive: {
    label: "Unavailable",
    tone: "bad",
  },
};


export default function RoomDetailsPage() {
  const { id } = useParams();

  const navigate = useNavigate();

  const { isAuthenticated, role } = useAuth();

  const {
    data,
    loading,
    error,
    refetch,
  } = useFetch(
    () => publicApi.getRoom(id),
    [id]
  );

  const room = useMemo(
    () => unwrapRoom(data),
    [data]
  );

  const [photo, setPhoto] = useState(0);

  const [failed, setFailed] = useState({});


  const type =
    room?.roomType && typeof room.roomType === "object"
      ? room.roomType
      : null;

  const typeName =
    type?.name ||
    room?.roomTypeName ||
    "Luxury Accommodation";

  const roomNumber =
    room?.roomNumber ||
    room?.number ||
    room?.name ||
    "Guest Room";


  useEffect(() => {
    if (!room) return undefined;

    const previous = document.title;

    document.title = `${typeName} · Room ${roomNumber} | LuxuryStay`;

    return () => {
      document.title = previous;
    };
  }, [room, typeName, roomNumber]);


  if (loading) {
    return (
      <div className={styles.page} aria-busy="true">
        <div className={styles.container}>
          <div className={styles.skelTop} />

          <div className={styles.skelGrid}>
            <div className={styles.skelHero} />
            <div className={styles.skelSide} />
          </div>
        </div>
      </div>
    );
  }


  if (error || !room) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.stateBox}>
            <span className={styles.stateIcon}>
              <BedDouble size={26} />
            </span>

            <h1>We couldn&apos;t find that room</h1>

            <p>
              It may have been removed, or the link is incorrect.
            </p>

            <div className={styles.stateActions}>
              {error && (
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => refetch()}
                >
                  <RefreshCw size={16} />
                  Try again
                </button>
              )}

              <Link
                to={{ pathname: "/", hash: "#rooms" }}
                className={styles.goldBtn}
              >
                <ArrowLeft size={16} />
                Browse all rooms
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }


  const cleanList = (list) =>
    list
      .map(asUrl)
      .filter(
        (src) =>
          typeof src === "string" && src.trim()
      )
      .map((src) => fileUrl(src))
      .filter(
        (src, index, all) =>
          all.indexOf(src) === index
      );


  const roomImages = cleanList([
    ...(Array.isArray(room.images) ? room.images : []),
    room.imageUrl,
    room.image,
  ]);

  const images = roomImages.length
    ? roomImages
    : cleanList([type?.image]);

  const current = images.length
    ? Math.min(photo, images.length - 1)
    : 0;

  const currentSrc = images[current];

  const showImage =
    currentSrc && !failed[currentSrc];

  const statusKey = String(
    room.status || "available"
  ).toLowerCase();

  const available =
    statusKey === "available" &&
    room.isActive !== false;

  const statusInfo = available
    ? STATUS_INFO.available
    : STATUS_INFO[statusKey] || STATUS_INFO.inactive;

  const price = formatPrice(
    room.pricePerNight ??
    room.price ??
    type?.basePrice
  );

  const description =
    room.description ||
    type?.description ||
    "Thoughtfully designed interiors, exceptional comfort and timeless elegance come together to create a truly memorable stay.";

  const amenities = [
    ...new Set([
      ...toNames(room.amenities),
      ...toNames(type?.amenities),
    ]),
  ];

  const capacity =
    room.capacity ?? type?.capacity;

  const bedType =
    room.bedType ?? type?.bedType;

  const floorRaw = room.floor;

  const floor =
    floorRaw === undefined ||
      floorRaw === null ||
      floorRaw === ""
      ? null
      : Number(floorRaw) === 0
        ? "Ground Floor"
        : `Floor ${floorRaw}`;

  const specs = [
    capacity && {
      icon: Users,
      label: "Guests",
      value: `Up to ${capacity}`,
    },
    bedType && {
      icon: BedDouble,
      label: "Bed",
      value: titleCase(bedType),
    },
    floor && {
      icon: Layers,
      label: "Location",
      value: floor,
    },
    {
      icon: Crown,
      label: "Room No.",
      value: roomNumber,
    },
  ].filter(Boolean);


  const trackPointer = (event) => {
    const box = event.currentTarget.getBoundingClientRect();

    const x =
      (event.clientX - box.left) / box.width - 0.5;

    const y =
      (event.clientY - box.top) / box.height - 0.5;

    event.currentTarget.style.setProperty(
      "--mx",
      x.toFixed(3)
    );

    event.currentTarget.style.setProperty(
      "--my",
      y.toFixed(3)
    );
  };

  const resetPointer = (event) => {
    event.currentTarget.style.setProperty("--mx", "0");
    event.currentTarget.style.setProperty("--my", "0");
  };

  const spotlight = (event) => {
    const box = event.currentTarget.getBoundingClientRect();

    event.currentTarget.style.setProperty(
      "--sx",
      `${event.clientX - box.left}px`
    );

    event.currentTarget.style.setProperty(
      "--sy",
      `${event.clientY - box.top}px`
    );
  };


  const titleWords = String(typeName).split(" ");

  const step = (direction) =>
    setPhoto(
      (i) =>
        (i + direction + images.length) % images.length
    );


  const handleBook = () => {
    if (!available) return;

    if (isAuthenticated) {
      navigate(getDashboardPath(role));
      return;
    }

    toast("Please sign in to book this room.", {
      icon: "🔐",
    });

    navigate("/login");
  };


  return (
    <div className={styles.page}>
      <ScrollLine className={styles.scrollLine} />

      <div
        className={styles.grid}
        aria-hidden="true"
      />

      <div
        className={styles.glow}
        aria-hidden="true"
      />

      <div className={styles.container}>

        <div className={styles.topBar}>
          <Link
            to={{ pathname: "/", hash: "#rooms" }}
            className={styles.back}
          >
            <span>
              <ArrowLeft size={16} />
            </span>

            All Rooms
          </Link>

          <nav
            className={styles.crumbs}
            aria-label="Breadcrumb"
          >
            <span>LuxuryStay</span>
            <i />
            <span>Rooms</span>
            <i />
            <strong>Room {roomNumber}</strong>
          </nav>
        </div>


        <section className={styles.hero}>
          <div
            className={styles.stage}
            onMouseMove={trackPointer}
            onMouseLeave={resetPointer}
          >
            <i
              className={`${styles.corner} ${styles.cTL}`}
            />

            <i
              className={`${styles.corner} ${styles.cTR}`}
            />

            <i
              className={`${styles.corner} ${styles.cBL}`}
            />

            <i
              className={`${styles.corner} ${styles.cBR}`}
            />

            {showImage ? (
              <div className={styles.photo}>
                <img
                  key={currentSrc}
                  src={currentSrc}
                  alt={`${typeName} - Room ${roomNumber}`}
                  onError={() =>
                    setFailed((prev) => ({
                      ...prev,
                      [currentSrc]: true,
                    }))
                  }
                />
              </div>
            ) : (
              <div className={styles.imageFallback}>
                <BedDouble
                  size={54}
                  strokeWidth={1}
                />

                <span>LuxuryStay Collection</span>
              </div>
            )}

            <div className={styles.stageShade} />

            <span
              className={styles.scan}
              aria-hidden="true"
            />

            <span className={styles.collectionTag}>
              <Crown
                size={13}
                strokeWidth={1.5}
              />
              SIGNATURE COLLECTION
            </span>

            <span
              className={styles.statusPill}
              data-tone={statusInfo.tone}
            >
              <i />
              {statusInfo.label}
            </span>

            <div className={styles.stageCaption}>
              <span>ROOM {roomNumber}</span>

              <h1 aria-label={typeName}>
                {titleWords.map((word, i) => (
                  <span
                    key={i}
                    className={styles.word}
                    aria-hidden="true"
                  >
                    <span
                      style={{
                        animationDelay: `${0.9 + i * 0.14
                          }s`,
                      }}
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </h1>
            </div>

            {price && (
              <div className={styles.heroPrice}>
                <strong>{price}</strong>
                <span>PER NIGHT</span>
              </div>
            )}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.nav} ${styles.prev}`}
                  onClick={() => step(-1)}
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={20} />
                </button>

                <button
                  type="button"
                  className={`${styles.nav} ${styles.next}`}
                  onClick={() => step(1)}
                  aria-label="Next photo"
                >
                  <ChevronRight size={20} />
                </button>

                <span className={styles.count}>
                  <b>
                    {String(current + 1).padStart(2, "0")}
                  </b>

                  <i />

                  {String(images.length).padStart(2, "0")}
                </span>

                <span
                  className={styles.progress}
                  aria-hidden="true"
                >
                  <span
                    style={{
                      width: `${((current + 1) / images.length) *
                        100
                        }%`,
                    }}
                  />
                </span>
              </>
            )}
          </div>


          {images.length > 1 && (
            <ul className={styles.thumbs}>
              {images.map((src, index) => (
                <li key={src}>
                  <button
                    type="button"
                    data-active={index === current}
                    onClick={() => setPhoto(index)}
                    aria-label={`Show photo ${index + 1}`}
                  >
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                    />

                    <span>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

    
        <Reveal
          as="ul"
          className={styles.specs}
        >
          {specs.map(
            ({ icon: Icon, label, value }) => (
              <li key={label}>
                <span className={styles.specIcon}>
                  <Icon
                    size={20}
                    strokeWidth={1.5}
                  />
                </span>

                <div>
                  <span>{label.toUpperCase()}</span>
                  <strong>{value}</strong>
                </div>
              </li>
            )
          )}
        </Reveal>


        <div className={styles.layout}>

          <div className={styles.main}>

            <Reveal
              as="section"
              className={styles.block}
            >
              <span
                className={styles.ghost}
                aria-hidden="true"
              >
                {roomNumber}
              </span>

              <div className={styles.blockHead}>
                <span className={styles.blockNumber}>
                  01
                </span>

                <h2>About this room</h2>

                <span className={styles.blockLine} />
              </div>

              <p className={styles.description}>
                {description}
              </p>
            </Reveal>


            {amenities.length > 0 && (
              <Reveal
                as="section"
                className={styles.block}
                delay={120}
              >
                <div className={styles.blockHead}>
                  <span className={styles.blockNumber}>
                    02
                  </span>

                  <h2>Your suite features</h2>

                  <span className={styles.blockLine} />

                  <span className={styles.included}>
                    {String(amenities.length).padStart(
                      2,
                      "0"
                    )}
                  </span>
                </div>

                <p className={styles.amenIntro}>
                  Everything below is already waiting for
                  you in the room.
                </p>

                <ul className={styles.amenities}>
                  {amenities.map((name, index) => {
                    const Icon = amenityIcon(name);

                    return (
                      <li key={name}>
                        <span className={styles.amenNo}>
                          {String(index + 1).padStart(
                            2,
                            "0"
                          )}
                        </span>

                        <span className={styles.amenIcon}>
                          <Icon
                            size={20}
                            strokeWidth={1.5}
                          />
                        </span>

                        <span className={styles.amenName}>
                          {name}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Reveal>
            )}


            <Reveal
              className={styles.promise}
              delay={160}
            >
              <Sparkles
                size={15}
                strokeWidth={1.4}
              />

              <p>THE ART OF A BETTER STAY</p>
            </Reveal>
          </div>


          <Reveal
            as="aside"
            className={styles.aside}
            delay={200}
          >
            <div className={styles.cardFrame}>
              <div
                className={styles.card}
                onMouseMove={spotlight}
              >
                <span
                  className={styles.spot}
                  aria-hidden="true"
                />

                <span className={styles.cardLabel}>
                  <Sparkles size={11} />
                  EXCLUSIVE ACCOMMODATION
                </span>

                <h2 className={styles.cardTitle}>
                  {typeName}
                </h2>

                <p className={styles.cardRoom}>
                  Room {roomNumber}
                </p>

                <div className={styles.priceBox}>
                  {price ? (
                    <>
                      <strong>{price}</strong>
                      <span>PER NIGHT</span>
                    </>
                  ) : (
                    <>
                      <strong className={styles.onRequest}>
                        Price on request
                      </strong>

                      <span>ENQUIRE AT BOOKING</span>
                    </>
                  )}
                </div>

                <ul className={styles.cardList}>
                  <li>
                    <span>Status</span>

                    <b data-tone={statusInfo.tone}>
                      {statusInfo.label}
                    </b>
                  </li>

                  {capacity && (
                    <li>
                      <span>Guests</span>
                      <b>Up to {capacity}</b>
                    </li>
                  )}

                  {floor && (
                    <li>
                      <span>Location</span>
                      <b>{floor}</b>
                    </li>
                  )}
                </ul>

                <button
                  type="button"
                  className={styles.bookBtn}
                  onClick={handleBook}
                  disabled={!available}
                  aria-disabled={!available}
                >
                  <span>
                    {available
                      ? "Book Now"
                      : "Not Available"}
                  </span>

                  <i>
                    {available ? (
                      <ArrowUpRight size={18} />
                    ) : (
                      <Lock size={16} />
                    )}
                  </i>
                </button>

                {available ? (
                  <p className={styles.note}>
                    <ShieldCheck size={14} />

                    {isAuthenticated
                      ? "Continue to your dashboard to complete the booking."
                      : "Sign in required. You won't be charged yet."}
                  </p>
                ) : (
                  <p
                    className={styles.note}
                    data-bad="true"
                  >
                    <Lock size={14} />

                    This room can&apos;t be booked right now.
                    Please explore our other rooms.
                  </p>
                )}

                {!available && (
                  <Link
                    to={{
                      pathname: "/",
                      hash: "#rooms",
                    }}
                    className={styles.ghostBtn}
                  >
                    View other rooms
                  </Link>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>


      <div className={styles.mobileBar}>
        <div>
          <span>
            {price ? "PER NIGHT" : "PRICE"}
          </span>

          <strong>
            {price ?? "On request"}
          </strong>
        </div>

        <button
          type="button"
          onClick={handleBook}
          disabled={!available}
          aria-disabled={!available}
        >
          {available ? "Book Now" : "Unavailable"}

          {available ? (
            <ArrowUpRight size={16} />
          ) : (
            <Lock size={14} />
          )}
        </button>
      </div>
    </div>
  );
}
