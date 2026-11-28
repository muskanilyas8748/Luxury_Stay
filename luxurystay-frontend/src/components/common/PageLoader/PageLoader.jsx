import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./PageLoader.module.css";
import backgroundImage from "../../../assets/images/background.webp";

const SPLASH_DURATION = 1000;

export default function PageLoader({ leaving = false, timed = false, duration = 0 }) {
  return (
    <div
      className={`${styles.wrap} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <span
        className={styles.bg}
        style={{ backgroundImage: `url(${backgroundImage})` }}
        aria-hidden="true"
      />
      <span className={styles.shade} aria-hidden="true" />

      <div className={styles.center}>
        <div className={styles.spinner} aria-hidden="true">
          <span className={styles.glow} />
          <span className={styles.ring} />
          <span className={styles.ringSoft} />
          <svg viewBox="0 0 48 48" className={styles.gem} fill="none">
            <defs>
              <linearGradient id="plGold" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#f4e8de" />
                <stop offset="0.5" stopColor="#bea595" />
                <stop offset="1" stopColor="#8e6440" />
              </linearGradient>
            </defs>
            <path d="M24 4 L42 20 L24 44 L6 20 Z" stroke="url(#plGold)" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M6 20 H42 M16 20 L24 4 L32 20 M16 20 L24 44 L32 20" stroke="url(#plGold)" strokeWidth="1.1" strokeLinejoin="round" opacity="0.7" />
          </svg>
        </div>

        <span className={styles.text}>Loading</span>

        <span className={styles.bar} aria-hidden="true">
          <span
            className={timed ? styles.barTimed : styles.barFill}
            style={timed ? { animationDuration: `${duration}ms` } : undefined}
          />
        </span>
      </div>
    </div>
  );
}

function Splash({ onDone }) {
  const [phase, setPhase] = useState("show");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t1 = setTimeout(() => setPhase("leave"), SPLASH_DURATION);
    const t2 = setTimeout(() => onDone(), SPLASH_DURATION + 600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      document.body.style.overflow = prev;
    };
  }, [onDone]);

  return <PageLoader timed duration={SPLASH_DURATION} leaving={phase === "leave"} />;
}

let splashStarted = false;
function startSplash() {
  if (splashStarted || typeof document === "undefined") return;
  splashStarted = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const done = () => {
    root.unmount();
    host.remove();
  };
  root.render(<Splash onDone={done} />);
}
startSplash();

export function PageLoaderSplash() {
  return null;
}