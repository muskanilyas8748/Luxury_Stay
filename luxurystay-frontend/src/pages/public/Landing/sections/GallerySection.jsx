
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
} from "lucide-react";

import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";
import { fileUrl } from "../../../../utils/fileUrl";
import styles from "./GallerySection.module.css";

const unwrapServices = (payload) => {
  let current = payload;

  for (let i = 0; i < 10; i += 1) {
    if (Array.isArray(current)) return current;

    if (!current || typeof current !== "object") {
      return [];
    }

    const next =
      current.services ??
      current.items ??
      current.results ??
      current.data;

    if (next === undefined || next === current) {
      return [];
    }

    current = next;
  }

  return Array.isArray(current) ? current : [];
};

const getGalleryServices = (payload) => {
  const records = unwrapServices(payload);

  return records
    .filter((service) => {
      return (
        service &&
        typeof service === "object" &&
        service.isActive !== false &&
        typeof service.imageUrl === "string" &&
        service.imageUrl.trim() !== ""
      );
    })
    .map((service) => ({
      id: service._id || service.id || service.imageUrl,
      name: service.name || "LuxuryStay Service",
      description: service.description || "",
      category: service.serviceType || "",
      image: service.imageUrl.trim(),
    }))
    .filter((service) => service.id && service.image);
};

const formatCategory = (value) => {
  if (!value) return "Service";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

function GalleryCard({ service, index, onOpen }) {
  const imageSrc = fileUrl(service.image);

  const [imageError, setImageError] = useState(false);

  if (!imageSrc || imageError) return null;

  return (
    <button
      type="button"
      className={styles.card}
      onClick={onOpen}
      aria-label={`View ${service.name}`}
    >
      <img
        className={styles.cardImage}
        src={imageSrc}
        alt={service.name}
        loading="lazy"
        onError={() => setImageError(true)}
      />

      <span className={styles.cardOverlay} />

      <span className={styles.cardTop}>
        <span className={styles.cardNumber}>
          {String(index + 1).padStart(2, "0")}
        </span>

        <span className={styles.expandIcon}>
          <Expand size={17} />
        </span>
      </span>

      <span className={styles.cardContent}>
        <span className={styles.category}>
          {formatCategory(service.category)}
        </span>

        <span className={styles.cardTitle}>
          {service.name}
        </span>

        {service.description && (
          <span className={styles.cardDescription}>
            {service.description}
          </span>
        )}
      </span>
    </button>
  );
}

function Lightbox({ services, activeIndex, onClose, onStep }) {
  const closeRef = useRef(null);
  const current = services[activeIndex];

  useEffect(() => {
    closeRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onStep(1);
      if (event.key === "ArrowLeft") onStep(-1);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, onStep]);

  if (!current) return null;

  return createPortal(
    <div
      className={styles.lightbox}
      role="dialog"
      aria-modal="true"
      aria-label="Service image preview"
      onClick={onClose}
    >
      <button
        ref={closeRef}
        type="button"
        className={`${styles.lightboxButton} ${styles.closeButton}`}
        onClick={onClose}
        aria-label="Close preview"
      >
        <X size={22} />
      </button>

      {services.length > 1 && (
        <>
          <button
            type="button"
            className={`${styles.lightboxButton} ${styles.previousButton}`}
            onClick={(event) => {
              event.stopPropagation();
              onStep(-1);
            }}
            aria-label="Previous image"
          >
            <ChevronLeft size={25} />
          </button>

          <button
            type="button"
            className={`${styles.lightboxButton} ${styles.nextButton}`}
            onClick={(event) => {
              event.stopPropagation();
              onStep(1);
            }}
            aria-label="Next image"
          >
            <ChevronRight size={25} />
          </button>
        </>
      )}

      <figure
        className={styles.lightboxFigure}
        onClick={(event) => event.stopPropagation()}
      >
        <img
          key={current.id}
          src={fileUrl(current.image)}
          alt={current.name}
        />

        <figcaption className={styles.lightboxCaption}>
          <div>
            <span>{formatCategory(current.category)}</span>
            <strong>{current.name}</strong>

            {current.description && (
              <p>{current.description}</p>
            )}
          </div>

          <small>
            {String(activeIndex + 1).padStart(2, "0")} /{" "}
            {String(services.length).padStart(2, "0")}
          </small>
        </figcaption>
      </figure>
    </div>,
    document.body
  );
}

export default function GallerySection() {
  const {
    data,
    loading,
    error,
    refetch,
  } = useFetch(
    () => publicApi.getServices(),
    []
  );

  const [activeIndex, setActiveIndex] = useState(null);

  const services = useMemo(
    () => getGalleryServices(data),
    [data]
  );

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
  }, []);

  const changeImage = useCallback(
    (direction) => {
      setActiveIndex((current) => {
        if (current === null || services.length <= 1) {
          return current;
        }

        return (
          (current + direction + services.length) %
          services.length
        );
      });
    },
    [services.length]
  );

  return (
    <section id="gallery" className={styles.section}>
      <div className="container-wide">
<header className={styles.headingArea}>
  <div className={styles.eyebrow}>
    <span className={styles.eyebrowLine} />
    <span>THE LUXURYSTAY EXPERIENCE</span>
    <span className={styles.eyebrowLine} />
  </div>

  <h2 className={styles.sectionTitle}>
    Beyond your stay !  {""}  
  <span>  Our Services</span>
  </h2>

  <p className={styles.sectionDescription}>
    From personalized guest assistance to exceptional
    dining, wellness and comfort, explore thoughtfully
    curated services designed to make every moment
    of your stay truly memorable.
  </p>
</header>

        {loading && (
          <div className={styles.emptyState}>
            <span>LOADING EXPERIENCES</span>
            <p>Discovering our luxury services...</p>
          </div>
        )}

        {!loading && error && (
          <div className={styles.emptyState}>
            <span>UNABLE TO LOAD GALLERY</span>
            <p>{error}</p>

            <button
              type="button"
              className={styles.retryButton}
              onClick={refetch}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && services.length > 0 && (
          <>
            <div className={styles.galleryTop}>
              <span>EXPLORE OUR EXPERIENCES</span>

              <span>
                {String(services.length).padStart(2, "0")} SERVICES
              </span>
            </div>

            <div className={styles.gallery}>
              {services.map((service, index) => (
                <GalleryCard
                  key={service.id}
                  service={service}
                  index={index}
                  onOpen={() => setActiveIndex(index)}
                />
              ))}
            </div>
          </>
        )}

        {!loading && !error && services.length === 0 && (
          <div className={styles.emptyState}>
            <span>OUR EXPERIENCES</span>
            <p>
              No service images are currently available.
              Please visit again soon.
            </p>
          </div>
        )}
      </div>

      {activeIndex !== null && services[activeIndex] && (
        <Lightbox
          services={services}
          activeIndex={activeIndex}
          onClose={closeLightbox}
          onStep={changeImage}
        />
      )}
    </section>
  );
}
