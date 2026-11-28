import { useId } from "react";
import { useEyeTracking } from "./useEyeTracking";
import styles from "./LumiRobot.module.css";

/*
  Lumi – the LuxuryStay AI concierge robot.
  Glossy ivory body, black visor with glowing purple eyes (pure SVG + CSS, no dependencies).

  mood: "idle" | "thinking" | "talking" | "happy" | "alert"
  variant: "full" (body, arms, legs) | "head" (compact, for the chat button)
*/

const LEFT_ARC = "M69 92 Q82 68 95 92";
const RIGHT_ARC = "M117 92 Q130 68 143 92";

export default function LumiRobot({
  size = 160,
  mood = "idle",
  variant = "full",
  tracking = true,
  className = "",
  title = "Lumi, the AI concierge",
}) {
  const uid = useId().replace(/:/g, "");
  const [ref, look] = useEyeTracking(tracking);
  const isHead = variant === "head";
  const viewBox = isHead ? "8 10 184 142" : "0 0 200 250";
  const ratio = isHead ? 142 / 184 : 250 / 200;

  const eyeX = (mood === "thinking" ? 4 : look.x) * 0.9;
  const eyeY = (mood === "thinking" ? -4 : look.y) * 0.9;

  const ivory = `url(#${uid}-ivory)`;
  const glowStroke = `url(#${uid}-glowline)`;
  const glowFill = `url(#${uid}-glowfill)`;

  const arcs = (cls) => (
    <g className={cls}>
      <g className={styles.eye}>
        <path d={LEFT_ARC} stroke={glowStroke} strokeWidth="10" strokeLinecap="round" fill="none" filter={`url(#${uid}-blur)`} opacity="0.9" />
        <path d={LEFT_ARC} stroke={glowStroke} strokeWidth="8" strokeLinecap="round" fill="none" />
      </g>
      <g className={styles.eye}>
        <path d={RIGHT_ARC} stroke={glowStroke} strokeWidth="10" strokeLinecap="round" fill="none" filter={`url(#${uid}-blur)`} opacity="0.9" />
        <path d={RIGHT_ARC} stroke={glowStroke} strokeWidth="8" strokeLinecap="round" fill="none" />
      </g>
    </g>
  );

  const roundEyes = (rx, ry) => (
    <g className={styles.eyeRound}>
      <g className={styles.eye}>
        <ellipse cx="82" cy="84" rx={rx + 3} ry={ry + 3} fill={glowFill} filter={`url(#${uid}-blur)`} opacity="0.8" />
        <ellipse cx="82" cy="84" rx={rx} ry={ry} fill={glowFill} />
        <circle cx="79.5" cy="80" r="2.4" fill="#fff" fillOpacity="0.9" />
      </g>
      <g className={styles.eye}>
        <ellipse cx="130" cy="84" rx={rx + 3} ry={ry + 3} fill={glowFill} filter={`url(#${uid}-blur)`} opacity="0.8" />
        <ellipse cx="130" cy="84" rx={rx} ry={ry} fill={glowFill} />
        <circle cx="127.5" cy="80" r="2.4" fill="#fff" fillOpacity="0.9" />
      </g>
    </g>
  );

  return (
    <svg
      ref={ref}
      className={`${styles.robot} ${className}`}
      data-mood={mood}
      data-variant={variant}
      width={size}
      height={Math.round(size * ratio)}
      viewBox={viewBox}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <defs>
        <radialGradient id={`${uid}-ivory`} cx="0.35" cy="0.25" r="0.95">
          <stop offset="0" stopColor="#fffefa" />
          <stop offset="0.55" stopColor="#f5eee3" />
          <stop offset="1" stopColor="#d8ccbb" />
        </radialGradient>
        <linearGradient id={`${uid}-glowline`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6fd0ff" />
          <stop offset="1" stopColor="#b48cff" />
        </linearGradient>
        <radialGradient id={`${uid}-glowfill`} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#e7dcff" />
          <stop offset="0.5" stopColor="#a98bff" />
          <stop offset="1" stopColor="#6a8bff" />
        </radialGradient>
        <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b2b38" />
          <stop offset="0.45" stopColor="#0b0b11" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <radialGradient id={`${uid}-ring`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.45" stopColor="#1c1830" />
          <stop offset="0.7" stopColor="#8f7bff" />
          <stop offset="1" stopColor="#bda8ff" />
        </radialGradient>
        <radialGradient id={`${uid}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#b48cff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#b48cff" stopOpacity="0" />
        </radialGradient>
        <filter id={`${uid}-blur`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {!isHead && (
        <g className={styles.sparkles} aria-hidden="true">
          <path className={styles.sparkle} d="M20 70 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#c9b3ff" />
          <path className={styles.sparkle} d="M178 46 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#fff" />
          <path className={styles.sparkle} d="M176 176 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#9fd9ff" />
        </g>
      )}

      <g className={styles.float}>
        {!isHead && (
          <>
            {/* Legs with glowing pads */}
            <g>
              <ellipse cx="82" cy="216" rx="17" ry="19" fill={ivory} />
              <ellipse cx="82" cy="216" rx="17" ry="19" fill="none" stroke="#fff" strokeOpacity="0.6" />
              <rect className={styles.pad} x="70" y="226" width="24" height="5" rx="2.5" fill={glowFill} />
            </g>
            <g>
              <ellipse cx="118" cy="216" rx="17" ry="19" fill={ivory} />
              <ellipse cx="118" cy="216" rx="17" ry="19" fill="none" stroke="#fff" strokeOpacity="0.6" />
              <rect className={styles.pad} x="106" y="226" width="24" height="5" rx="2.5" fill={glowFill} />
            </g>

            {/* Left arm (hangs) */}
            <g className={styles.armLeft}>
              <path d="M66 156 Q44 160 42 184 Q42 200 54 198 Q66 196 70 176 Z" fill={ivory} />
              <path d="M66 156 Q44 160 42 184 Q42 200 54 198 Q66 196 70 176 Z" fill="none" stroke="#fff" strokeOpacity="0.55" />
            </g>

            {/* Body */}
            <path
              d="M100 142 C74 142 60 156 60 178 C60 202 78 218 100 218 C122 218 140 202 140 178 C140 156 126 142 100 142 Z"
              fill={ivory}
            />
            <path
              d="M100 142 C74 142 60 156 60 178 C60 202 78 218 100 218 C122 218 140 202 140 178 C140 156 126 142 100 142 Z"
              fill="none"
              stroke="#fff"
              strokeOpacity="0.6"
            />
            <path d="M68 196 Q100 208 132 196" stroke="#b9ab97" strokeOpacity="0.55" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M76 156 Q90 148 108 150" stroke="#fff" strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" fill="none" />

            {/* Glowing neck ring */}
            <ellipse className={styles.halo} cx="100" cy="144" rx="30" ry="9" fill={`url(#${uid}-halo)`} />
            <path className={styles.neck} d="M78 143 Q100 152 122 143" stroke={glowStroke} strokeWidth="5" strokeLinecap="round" fill="none" />

            {/* Right arm (waves) */}
            <g className={styles.armRight}>
              <path d="M128 158 Q150 140 164 128 Q176 118 182 128 Q186 138 172 150 Q154 168 134 174 Z" fill={ivory} />
              <path d="M128 158 Q150 140 164 128 Q176 118 182 128 Q186 138 172 150 Q154 168 134 174 Z" fill="none" stroke="#fff" strokeOpacity="0.55" />
              <ellipse cx="177" cy="129" rx="6" ry="9" fill="#1c1830" />
              <ellipse className={styles.handRing} cx="177" cy="129" rx="4" ry="7" fill={glowFill} />
            </g>
          </>
        )}

        {/* Head */}
        <g className={styles.head}>
          {/* Egg-shaped shell */}
          <path
            d="M100 18 C146 18 176 46 176 84 C176 122 146 146 100 146 C54 146 24 122 24 84 C24 46 54 18 100 18 Z"
            fill={ivory}
          />
          <path
            d="M100 18 C146 18 176 46 176 84 C176 122 146 146 100 146 C54 146 24 122 24 84 C24 46 54 18 100 18 Z"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.7"
          />
          <path d="M44 56 Q58 32 92 26" stroke="#fff" strokeOpacity="0.9" strokeWidth="6" strokeLinecap="round" fill="none" />

          {/* Glowing ear ring on the side of the head */}
          <ellipse cx="33" cy="90" rx="9" ry="17" fill="#2a2640" />
          <ellipse className={styles.ear} cx="33" cy="90" rx="6.5" ry="14" fill={`url(#${uid}-ring)`} />

          {/* Black visor */}
          <path
            d="M104 40 C146 40 168 60 168 86 C168 112 140 128 104 128 C68 128 42 112 42 86 C42 60 66 40 104 40 Z"
            fill={`url(#${uid}-visor)`}
          />
          <path
            d="M104 40 C146 40 168 60 168 86 C168 112 140 128 104 128 C68 128 42 112 42 86 C42 60 66 40 104 40 Z"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.15"
          />
          <path className={styles.shine} d="M62 58 Q80 46 108 46" stroke="#fff" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="160" cy="62" r="2" fill="#ffd9a1" fillOpacity="0.8" />

          {/* Eyes */}
          <g transform={`translate(${eyeX.toFixed(2)} ${eyeY.toFixed(2)})`} className={styles.eyesTrack}>
            {mood === "alert" ? roundEyes(8, 10) : mood === "thinking" ? roundEyes(5.5, 7) : arcs(styles.eyeArcs)}
          </g>

          {/* Small mouth: only when talking or happy */}
          {mood === "talking" && <ellipse className={styles.mouth} cx="106" cy="108" rx="6" ry="3.2" fill={glowFill} />}
          {mood === "happy" && (
            <path d="M96 104 Q106 116 116 104" stroke={glowStroke} strokeWidth="4" strokeLinecap="round" fill="none" />
          )}

          {/* Thinking dots */}
          <g className={styles.thinkDots} fill="#b48cff">
            <circle cx="92" cy="110" r="2.6" />
            <circle cx="106" cy="110" r="2.6" />
            <circle cx="120" cy="110" r="2.6" />
          </g>
        </g>
      </g>

      {!isHead && (
        <>
          <ellipse className={styles.shadowGlow} cx="100" cy="242" rx="52" ry="7" fill={`url(#${uid}-halo)`} />
          <ellipse className={styles.shadow} cx="100" cy="243" rx="40" ry="4.5" fill="#000" />
        </>
      )}
    </svg>
  );
}
