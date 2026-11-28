
import { useState } from "react";
import {
  Gem,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  ConciergeBell,
  MoveRight,
  Plus,
} from "lucide-react";

import { useFetch } from "../../../../hooks/useFetch";
import * as publicApi from "../../../../api/publicApi";
import styles from "./AboutSection.module.css";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api/v1";

const API_ORIGIN = API_BASE
  .replace(/\/+$/, "")
  .replace(/\/api\/v1\/?$/i, "");

const FALLBACK = {
  hotelName: "LuxuryStay Hospitality",
  tagline: "Where Luxury Meets Comfort",
  description:
    "LuxuryStay Hospitality offers an exceptional blend of refined luxury, modern comfort, and personalized hospitality, creating unforgettable experiences for every guest.",
};

const VALUE_ICONS = [
  Gem,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  ConciergeBell,
];

function pickAbout(payload) {
  return (
    payload?.about ??
    payload?.data?.about ??
    payload?.data ??
    payload ??
    {}
  );
}

function resolveImageUrl(path) {
  if (!path || typeof path !== "string") return "";

  const cleanPath = path.trim();

  if (!cleanPath) return "";

  if (/^https?:\/\//i.test(cleanPath)) {
    return cleanPath;
  }

  const normalizedPath = cleanPath.startsWith("/")
    ? cleanPath
    : `/${cleanPath}`;

  return `${API_ORIGIN}${normalizedPath}`;
}

function formatNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "0";

  return number.toLocaleString();
}

export default function AboutSection() {
  const { data } = useFetch(() => publicApi.getAbout(), []);

  const about = pickAbout(data);

  const hotelName = about.hotelName || FALLBACK.hotelName;
  const tagline = about.tagline || FALLBACK.tagline;
  const description = about.description || FALLBACK.description;

  const story = about.ourStory || "";
  const mission = about.mission || "";
  const vision = about.vision || "";

  const imageUrl = resolveImageUrl(about.mainImage);

  const [failedImageUrl, setFailedImageUrl] = useState("");

  const imageFailed =
    Boolean(imageUrl) && failedImageUrl === imageUrl;

  const coreValues = Array.isArray(about.coreValues)
    ? about.coreValues.filter(
        (item) => item?.title || item?.description
      )
    : [];

  const statistics = about.statistics || {};

  const stats = [
    { label: "Rooms", value: statistics.rooms },
    { label: "Suites", value: statistics.suites },
    {
      label: "Years of experience",
      value: statistics.yearsOfExperience,
    },
    { label: "Happy guests", value: statistics.happyGuests },
  ].filter(
    (item) =>
      item.value !== undefined &&
      item.value !== null &&
      item.value !== ""
  );

  return (
    <section id="about" className={styles.section}>
      <div className={styles.container}>
        <header className={styles.headingArea}>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>THE ART OF HOSPITALITY</span>
            <span className={styles.eyebrowLine} />
          </div>

          <h2 className={styles.heading}>
            More than a stay !
            <span> About Us</span>
          </h2>

          <p className={styles.headingDescription}>
            Discover a world shaped by thoughtful details,
            genuine warmth and a timeless sense of comfort.
          </p>
        </header>

        <div className={styles.mainGrid}>
          <div className={styles.visual}>
            <div className={styles.visualHeader}>
              <span>01 / THE EXPERIENCE</span>
              <Gem size={17} strokeWidth={1.35} />
            </div>

            <div className={styles.imageFrame}>
              <div className={styles.imageWrap}>
                {imageUrl && !imageFailed ? (
                  <img
                    key={imageUrl}
                    src={imageUrl}
                    alt={`${hotelName} hotel`}
                    loading="lazy"
                    onError={() => setFailedImageUrl(imageUrl)}
                  />
                ) : (
                  <div className={styles.imageFallback}>
                    <Gem size={54} strokeWidth={1} />
                    <span>{hotelName}</span>
                    <small>HOSPITALITY & COMFORT</small>
                  </div>
                )}

                <div className={styles.imageShade} />

                <div className={styles.imageTopLabel}>
                  <span>AN ELEVATED EXPERIENCE</span>
                  <span className={styles.imageTopDot} />
                </div>

                <div className={styles.imageCaption}>
                  <span>WELCOME TO</span>
                  <strong>{hotelName}</strong>
                  <div className={styles.imageCaptionRule} />
                </div>

                <div className={styles.imageCounter}>
                  <span>01</span>
                  <span className={styles.counterLine} />
                  <span>04</span>
                </div>
              </div>
            </div>

            <div className={styles.visualFooter}>
              <span>DESIGNED AROUND YOU</span>
              <span>COMFORT IN EVERY DETAIL</span>
            </div>
          </div>

          <div className={styles.content}>
            <div className={styles.contentEyebrow}>
              <span className={styles.contentEyebrowLine} />
              OUR STORY
            </div>

            <div className={styles.contentTitleRow}>
              <h3 className={styles.hotelName}>{hotelName}</h3>

              <span className={styles.contentSeal}>
                <Gem size={21} strokeWidth={1.25} />
              </span>
            </div>

            <p className={styles.tagline}>{tagline}</p>

            <div className={styles.goldDivider}>
              <span />
              <span />
              <span />
            </div>

            <div className={styles.description}>
              <p>{description}</p>

              {story && <p>{story}</p>}
            </div>

            {(mission || vision) && (
              <div className={styles.statements}>
                {mission && (
                  <article className={styles.statement}>
                    <div className={styles.statementHeading}>
                      <span>01</span>
                      <h4>OUR MISSION</h4>
                    </div>

                    <p>{mission}</p>
                  </article>
                )}

                {vision && (
                  <article className={styles.statement}>
                    <div className={styles.statementHeading}>
                      <span>02</span>
                      <h4>OUR VISION</h4>
                    </div>

                    <p>{vision}</p>
                  </article>
                )}
              </div>
            )}

            <a href="#rooms" className={styles.discoverLink}>
              <span>EXPLORE OUR ROOMS</span>
              <MoveRight size={18} strokeWidth={1.5} />
            </a>
          </div>
        </div>

        {stats.length > 0 && (
          <div className={styles.statistics}>
            <div className={styles.statsIntro}>
              <span>OUR HOSPITALITY, IN NUMBERS</span>
              <h3>
                A little more
                <span> to discover.</span>
              </h3>
            </div>

            <div className={styles.statsGrid}>
              {stats.map((item, index) => (
                <div className={styles.stat} key={item.label}>
                  <span className={styles.statIndex}>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <strong>{formatNumber(item.value)}</strong>

                  <span className={styles.statLabel}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {coreValues.length > 0 && (
          <div className={styles.valuesSection}>
            <div className={styles.valuesHeader}>
              <div className={styles.valuesHeading}>
                <div className={styles.valuesEyebrow}>
                  <span />
                  WHAT WE BELIEVE IN
                </div>

                <h3>
                  The values behind
                  <span> every experience.</span>
                </h3>
              </div>

              <p>
                Every detail matters. From the way we welcome
                you to the care we put into every moment,
                these are the principles that define us.
              </p>
            </div>

            <div className={styles.valuesGrid}>
              {coreValues.map((item, index) => {
                const Icon =
                  VALUE_ICONS[index % VALUE_ICONS.length];

                return (
                  <article
                    className={styles.valueCard}
                    key={`${item.title || "value"}-${index}`}
                  >
                    <div className={styles.valueTop}>
                      <span className={styles.valueIcon}>
                        <Icon size={21} strokeWidth={1.35} />
                      </span>

                      <span className={styles.valueIndex}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    </div>

                    {item.title && <h4>{item.title}</h4>}

                    {item.description && (
                      <p>{item.description}</p>
                    )}

                    <Plus
                      className={styles.valuePlus}
                      size={16}
                      strokeWidth={1.3}
                    />

                    <span className={styles.valueBottomLine} />
                  </article>
                );
              })}
            </div>
          </div>
        )}

        <div className={styles.closingLine}>
          <span />
          <Gem size={15} strokeWidth={1.3} />
          <span />
        </div>
      </div>
    </section>
  );
}
