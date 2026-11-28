
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Users,
  BedDouble,
  Sparkles,
  ChevronRight,
} from "lucide-react";

import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";
import { fileUrl } from "../../../../utils/fileUrl";
import styles from "./RoomTypesSection.module.css";

const CURRENCY = "PKR";
const PAGE_LIMIT = 10;

const toList = (payload) => {
  const raw = Array.isArray(payload)
    ? payload
    : payload?.roomTypes ??
      payload?.types ??
      payload?.data?.roomTypes ??
      payload?.data?.items ??
      payload?.data ??
      payload?.items ??
      payload?.results ??
      [];

  return Array.isArray(raw) ? raw : [];
};

const fetchAllRoomTypes = async () => {
  const firstPage = await publicApi.getRoomTypes({
    params: {
      page: 1,
      limit: PAGE_LIMIT,
    },
  });

  const firstTypes = toList(firstPage);
  const totalPages = Number(firstPage?.totalPages) || 1;

  if (totalPages <= 1) {
    return {
      ...firstPage,
      roomTypes: firstTypes,
    };
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      publicApi.getRoomTypes({
        params: {
          page: index + 2,
          limit: PAGE_LIMIT,
        },
      })
    )
  );

  const allTypes = [
    ...firstTypes,
    ...remainingPages.flatMap((page) => toList(page)),
  ];

  const uniqueTypes = Array.from(
    new Map(
      allTypes.map((type) => [
        type?._id ||
          type?.id ||
          `${type?.name}-${type?.basePrice}`,
        type,
      ])
    ).values()
  );

  return {
    ...firstPage,
    roomTypes: uniqueTypes,
    totalRoomTypes: uniqueTypes.length,
  };
};

const money = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 0,
  }).format(amount);
};

const getImage = (type) => {
  const candidates = [
    type?.image,
    type?.imageUrl,
    type?.images?.[0]?.url,
    type?.images?.[0],
  ];

  const image = candidates.find(
    (item) => typeof item === "string" && item.trim()
  );

  return image ? fileUrl(image) : "";
};

const getBedLabel = (bedType) => {
  if (!bedType) return "Luxury Bedding";

  return String(bedType)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getDescription = (type) => {
  return (
    type?.description ||
    "Discover a thoughtfully designed space where refined comfort meets exceptional hospitality."
  );
};

export default function RoomTypesSection() {
  const { data, loading, error } = useFetch(
    () => fetchAllRoomTypes(),
    []
  );

  const [activePanels, setActivePanels] = useState([0, 0]);

  const types = toList(data).filter(
    (type) => type?.isActive !== false
  );

  const splitIndex = Math.ceil(types.length / 2);

  const rows = [
    types.slice(0, splitIndex),
    types.slice(splitIndex),
  ].filter((row) => row.length > 0);

  const setRowActive = (rowIndex, panelIndex) => {
    setActivePanels((previous) => {
      const next = [...previous];
      next[rowIndex] = panelIndex;
      return next;
    });
  };

  return (
    <section className={styles.section} id="room-types">
      <div className={styles.backgroundGlow} />
      <div className={styles.backgroundOrb} />

      <div className={styles.container}>


<header className={styles.headingArea}>
  <div className={styles.eyebrow}>
    <span className={styles.eyebrowLine} />
    <span>THE ART OF LUXURY LIVING</span>
    <span className={styles.eyebrowLine} />
  </div>

  <h2 className={styles.sectionTitle}>
    Indulge in elegance !{" "}
    <span>Our Suites</span>
  </h2>

  <p className={styles.sectionDescription}>
    Discover spacious retreats where refined design,
    premium amenities and exceptional comfort come
    together to create an elevated stay filled with
    privacy, relaxation and timeless luxury.
  </p>
</header>


        <div className={styles.collectionIntro}>
          <div className={styles.collectionLabel}>
            <span className={styles.collectionNumber}>01</span>
            <span>CURATED ACCOMMODATION COLLECTION</span>
          </div>

          <span className={styles.collectionRight}>
            EXPLORE YOUR PERFECT STAY
          </span>
        </div>


        {loading && (
          <div className={styles.loadingArea}>
            {[0, 1].map((row) => (
              <div className={styles.skeletonRail} key={row}>
                {[0, 1, 2, 3, 4, 5].map((item) => (
                  <div
                    className={styles.skeletonPanel}
                    key={item}
                  />
                ))}
              </div>
            ))}
          </div>
        )}


        {!loading && error && (
          <div className={styles.emptyState}>
            <Sparkles size={28} />

            <h3>Unable to Load Room Types</h3>

            <p>
              Something went wrong while loading our
              accommodations. Please try again later.
            </p>
          </div>
        )}


        {!loading && !error && types.length === 0 && (
          <div className={styles.emptyState}>
            <BedDouble size={30} />

            <h3>No Room Types Available</h3>

            <p>
              Our accommodation collection will be
              available soon.
            </p>
          </div>
        )}


        {!loading && !error && types.length > 0 && (
          <div className={styles.railRows}>
            {rows.map((rowTypes, rowIndex) => {
              const offset =
                rowIndex === 0 ? 0 : rows[0].length;

              return (
                <div className={styles.railGroup} key={rowIndex}>

                  <div className={styles.rowCaption}>
                    <span className={styles.rowCaptionLine} />

                    <span>
                      COLLECTION{" "}
                      {String(rowIndex + 1).padStart(2, "0")}
                    </span>

                    <span className={styles.rowCaptionRange}>
                      {String(offset + 1).padStart(2, "0")} —{" "}
                      {String(offset + rowTypes.length).padStart(2, "0")}
                    </span>
                  </div>

                  <div className={styles.rail}>
                    {rowTypes.map((type, panelIndex) => {
                      const globalIndex = offset + panelIndex;

                      const isActive =
                        (activePanels[rowIndex] ?? 0) === panelIndex;

                      const image = getImage(type);
                      const price = money(type?.basePrice);
                      const capacity = Number(type?.capacity) || 0;

                      return (
                        <article
                          className={styles.panel}
                          data-active={isActive}
                          key={type?._id || type?.id || globalIndex}
                          style={{
                            "--panel-position": `${
                              18 + ((globalIndex * 19) % 65)
                            }%`,
                          }}
                          onMouseEnter={() =>
                            setRowActive(rowIndex, panelIndex)
                          }
                        >

                          {image ? (
                            <img
                              className={styles.media}
                              src={image}
                              alt={type?.name || "Luxury room"}
                              loading="lazy"
                            />
                          ) : (
                            <div className={styles.imageFallback} />
                          )}

                          <div className={styles.overlay} />


                          <button
                            type="button"
                            className={styles.hit}
                            aria-label={`Explore ${
                              type?.name || "room type"
                            }`}
                            aria-expanded={isActive}
                            onClick={() =>
                              setRowActive(rowIndex, panelIndex)
                            }
                            onFocus={() =>
                              setRowActive(rowIndex, panelIndex)
                            }
                          >
                            <span className={styles.hitNumber}>
                              {String(globalIndex + 1).padStart(2, "0")}
                            </span>

                            <span className={styles.verticalLabel}>
                              {type?.name || "Luxury Accommodation"}
                            </span>

                            <span className={styles.expandIcon}>
                              <ChevronRight size={18} />
                            </span>
                          </button>


                          <div
                            className={styles.content}
                            aria-hidden={!isActive}
                            inert={!isActive}
                          >
                            <div className={styles.contentTop}>
                              <span className={styles.category}>
                                <Sparkles size={12} />
                                SIGNATURE COLLECTION
                              </span>

                              <span className={styles.contentNumber}>
                                {String(globalIndex + 1).padStart(2, "0")}
                                <span> / </span>
                                {String(types.length).padStart(2, "0")}
                              </span>
                            </div>

                            <h3>
                              {type?.name || "Luxury Room"}
                            </h3>

                            <p className={styles.roomDescription}>
                              {getDescription(type)}
                            </p>


                            <div className={styles.meta}>
                              <span>
                                <Users size={15} />

                                {capacity > 0
                                  ? `${capacity} Guests`
                                  : "Guest Capacity"}
                              </span>

                              <span>
                                <BedDouble size={15} />
                                {getBedLabel(type?.bedType)}
                              </span>
                            </div>


                            <div className={styles.contentBottom}>
                              <div className={styles.priceBlock}>
                                <span className={styles.priceLabel}>
                                  STARTING FROM
                                </span>

                                <strong className={styles.price}>
                                  {price || "Price on request"}
                                </strong>

                                {price && (
                                  <span className={styles.priceUnit}>
                                    / NIGHT
                                  </span>
                                )}
                              </div>

                              <Link
                                to="/login"
                                state={{
                                  from: `/room-types/${type?._id || ""}`,
                                  roomTypeId: type?._id || null,
                                }}
                                className={styles.link}
                                aria-label={`View details for ${
                                  type?.name || "room type"
                                } - Login required`}
                              >
                                <span>VIEW DETAILS</span>

                                <span className={styles.linkIcon}>
                                  <ArrowUpRight size={18} />
                                </span>
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}


        <footer className={styles.footer}>
          <span />
          <Sparkles size={13} strokeWidth={1.3} />
          <p>WHERE EVERY STAY BECOMES A SIGNATURE EXPERIENCE</p>
          <span />
        </footer>

      </div>
    </section>
  );
}
