
import {
  ArrowUpRight,
  Car,
  ConciergeBell,
  Dumbbell,
  Flower2,
  Shirt,
  Sparkles,
  UtensilsCrossed,
  Wifi,
} from "lucide-react";

import { Link } from "react-router-dom";
import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";
import styles from "./ServicesSection.module.css";

const CURRENCY = "USD";

const FALLBACK = [
  {
    name: "In-room dining",
    description:
      "Thoughtfully prepared seasonal dishes, delivered directly to your private suite.",
    serviceType: "food_order",
  },
  {
    name: "Spa & wellness",
    description:
      "Restore your balance with relaxing treatments and moments of complete calm.",
    serviceType: "spa",
  },
  {
    name: "Laundry & pressing",
    description:
      "Expert garment care with convenient collection and timely delivery.",
    serviceType: "laundry",
  },
  {
    name: "Airport transfers",
    description:
      "Enjoy effortless arrivals and departures with our private transport service.",
    serviceType: "airport_pickup",
  },
  {
    name: "Housekeeping",
    description:
      "Discreet room care, thoughtful details and comfort arranged around you.",
    serviceType: "housekeeping",
  },
  {
    name: "High-speed Wi-Fi",
    description:
      "Stay connected with reliable, high-speed internet throughout your stay.",
    serviceType: "other",
  },
];

const toList = (payload) => {
  const raw = Array.isArray(payload)
    ? payload
    : payload?.services ??
    payload?.data?.services ??
    payload?.data ??
    payload?.items ??
    [];

  return Array.isArray(raw) ? raw : [];
};

const pickIcon = (service) => {
  const text = `${service.name ?? ""} ${service.category ?? ""
    } ${service.serviceType ?? ""}`.toLowerCase();

  if (/spa|massage|wellness|salon/.test(text)) return Flower2;

  if (
    /food|dining|restaurant|meal|breakfast|room.?service/.test(text)
  ) {
    return UtensilsCrossed;
  }

  if (/laundry|iron|dry|press/.test(text)) return Shirt;

  if (/transport|airport|taxi|car|transfer|driver/.test(text)) {
    return Car;
  }

  if (/wifi|wi-fi|internet/.test(text)) return Wifi;

  if (/gym|fitness|pool/.test(text)) return Dumbbell;

  if (/clean|housekeep|maintenance/.test(text)) return Sparkles;

  return ConciergeBell;
};

const money = (value) =>
  Number.isFinite(Number(value)) && Number(value) > 0
    ? new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: CURRENCY,
      maximumFractionDigits: 0,
    }).format(Number(value))
    : null;

export default function ServicesSection() {
  const { data } = useFetch(
    () => publicApi.getServices?.() ?? Promise.resolve(null),
    []
  );

  const fromApi = toList(data).slice(0, 8);
  const services = fromApi.length ? fromApi : FALLBACK;

  return (
    <section id="services" className={styles.section}>
      <div className={`container-wide ${styles.container}`}>
        <header className={styles.headingArea}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>CURATED FOR YOUR COMFORT</span>
            <span className={styles.eyebrowLine} />
          </div>

          <h2 className={styles.sectionTitle}>
            Experience more !{" "}
            <span>Our Services</span>
          </h2>

          <p className={styles.sectionDescription}>
            Discover a collection of exceptional services,
            from personalized concierge assistance and
            fine dining to relaxing wellness experiences,
            thoughtfully designed to make your stay effortless
            and unforgettable.
          </p>
        </header>

        <div className={styles.servicesGrid}>
          {services.map((service, index) => {
            const Icon = pickIcon(service);
            const price = money(
              service.price ?? service.cost ?? service.basePrice
            );

            return (
              <article
                key={service._id ?? service.id ?? service.name}
                className={styles.card}
                style={{ "--card-index": index }}
              >
                <div className={styles.cardTop}>
                  <span className={styles.number}>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className={styles.iconWrap}>
                    <Icon size={23} strokeWidth={1.45} />
                  </span>

                  <span className={styles.cardArrow}>
                    <ArrowUpRight size={19} strokeWidth={1.5} />
                  </span>
                </div>

                <div className={styles.cardContent}>
                  <h3>{service.name}</h3>

                  <p>
                    {service.description ||
                      "Thoughtful service, tailored around your comfort and convenience."}
                  </p>
                </div>

                <div className={styles.cardBottom}>
                  <span className={styles.serviceLabel}>
                    LUXURY EXPERIENCE
                  </span>

                  {price && (
                    <span className={styles.price}>{price}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className={styles.bottomAction}>
          <span className={styles.actionText}>
            Your comfort is always our priority.
          </span>

          <Link
            to="/guest/services"
            className={styles.requestButton}
          >
            Request a service
            <ArrowUpRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}
