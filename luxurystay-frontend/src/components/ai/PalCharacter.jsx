import { useId } from "react";
import { useEyeTracking } from "./useEyeTracking";
import styles from "./PalCharacter.module.css";

/*
  Aria and Zayn: two cute chibi hotel concierges.
  Same props and moods as LumiRobot, pure SVG + CSS animation.

  kind: "girl" | "boy"
  mood: "idle" | "thinking" | "talking" | "happy" | "alert"
  variant: "full" | "head"
*/

const MOUTHS = {
  idle: { d: "M91 115 Q100 125 109 115", fill: "none" },
  happy: { d: "M89 112 Q100 135 111 112 Z", fill: "#8a2d40" },
  talking: { d: "M93 113 Q100 129 107 113 Z", fill: "#8a2d40" },
  thinking: { d: "M94 118 Q100 114 106 118", fill: "none" },
  alert: { d: "M93 121 Q100 112 107 121", fill: "none" },
};

const THEMES = {
  girl: { hairA: "#5a3446", hairB: "#2f1b2a", coatA: "#a63a4e", coatB: "#6b2030", skirt: true },
  boy: { hairA: "#4f3329", hairB: "#241612", coatA: "#3d2a3f", coatB: "#1d121f", skirt: false },
};

export default function PalCharacter({
  kind = "girl",
  size = 160,
  mood = "idle",
  variant = "full",
  tracking = true,
  className = "",
  title,
}) {
  const uid = useId().replace(/:/g, "");
  const [ref, look] = useEyeTracking(tracking);
  const isHead = variant === "head";
  const isGirl = kind !== "boy";
  const t = THEMES[isGirl ? "girl" : "boy"];
  const viewBox = isHead ? "14 0 172 156" : "0 0 200 244";
  const ratio = isHead ? 156 / 172 : 244 / 200;
  const mouth = MOUTHS[mood] || MOUTHS.idle;
  const happy = mood === "happy";
  const eyeX = mood === "thinking" ? 5 : look.x;
  const eyeY = mood === "thinking" ? -5 : look.y;
  const name = isGirl ? "Aria, the concierge" : "Zayn, the concierge";
  const browLift = mood === "alert" ? -4 : 0;

  const skin = `url(#${uid}-skin)`;
  const hair = `url(#${uid}-hair)`;
  const coat = `url(#${uid}-coat)`;
  const gold = `url(#${uid}-gold)`;

  const renderEye = (cx) => (
    <g className={styles.eye}>
      <ellipse cx={cx} cy="94" rx="12.5" ry="15" fill={`url(#${uid}-iris)`} />
      <ellipse cx={cx} cy="96" rx="6.5" ry="8.5" fill="#1d0f0d" />
      <circle cx={cx - 4.5} cy="88" r="4.8" fill="#fff" />
      <circle cx={cx + 5} cy="100" r="2.3" fill="#fff" fillOpacity="0.9" />
    </g>
  );

  const arm = (x, groupClass) => (
    <g className={groupClass}>
      <rect x={x} y="152" width="18" height="40" rx="9" fill={coat} />
      <circle cx={x + 9} cy="196" r="9" fill={skin} />
    </g>
  );

  return (
    <svg
      ref={ref}
      className={`${styles.pal} ${className}`}
      data-mood={mood}
      data-kind={kind}
      width={size}
      height={Math.round(size * ratio)}
      viewBox={viewBox}
      role="img"
      aria-label={title || name}
    >
      <title>{title || name}</title>
      <defs>
        <radialGradient id={`${uid}-skin`} cx="0.4" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ffeadb" />
          <stop offset="0.7" stopColor="#fbd0b3" />
          <stop offset="1" stopColor="#efb590" />
        </radialGradient>
        <linearGradient id={`${uid}-hair`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.hairA} />
          <stop offset="1" stopColor={t.hairB} />
        </linearGradient>
        <linearGradient id={`${uid}-coat`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.coatA} />
          <stop offset="1" stopColor={t.coatB} />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe7b8" />
          <stop offset="0.5" stopColor="#e2b873" />
          <stop offset="1" stopColor="#a87438" />
        </linearGradient>
        <radialGradient id={`${uid}-iris`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#c98a5e" />
          <stop offset="0.6" stopColor="#7a4630" />
          <stop offset="1" stopColor="#3a1f18" />
        </radialGradient>
      </defs>

      {!isHead && (
        <g className={styles.sparkles} aria-hidden="true">
          <path className={styles.sparkle} d="M22 62 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#ffe2a8" />
          <path className={styles.sparkle} d="M176 38 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#fff" />
          <path className={styles.sparkle} d="M172 150 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ffd0d6" />
        </g>
      )}

      <g className={styles.float}>
        {!isHead && (
          <>
            {/* Legs and shoes */}
            <rect x="78" y="216" width="16" height="14" rx="6" fill={skin} />
            <rect x="106" y="216" width="16" height="14" rx="6" fill={skin} />
            <ellipse cx="85" cy="233" rx="14" ry="6.5" fill="#2a1c2d" />
            <ellipse cx="115" cy="233" rx="14" ry="6.5" fill="#2a1c2d" />
            <ellipse cx="82" cy="231" rx="5" ry="2" fill="#fff" fillOpacity="0.3" />
            <ellipse cx="112" cy="231" rx="5" ry="2" fill="#fff" fillOpacity="0.3" />

            {/* Skirt or trousers */}
            {t.skirt ? (
              <path d="M62 198 Q100 210 138 198 L150 222 Q100 234 50 222 Z" fill={hair} />
            ) : (
              <path d="M66 198 Q100 208 134 198 L130 224 H104 L100 210 L96 224 H70 Z" fill={hair} />
            )}

            {/* Jacket */}
            <path d="M66 150 Q100 142 134 150 L140 202 Q100 212 60 202 Z" fill={coat} />
            <path d="M66 150 Q100 142 134 150 L140 202 Q100 212 60 202 Z" fill="none" stroke="#fff" strokeOpacity="0.25" />

            {/* Shirt collar */}
            <path d="M86 147 L100 170 L114 147 Q100 143 86 147 Z" fill="#fff8f0" />
            <path d="M100 170 V204" stroke="#000" strokeOpacity="0.25" strokeWidth="1.5" />
            <circle cx="94" cy="182" r="3.2" fill={gold} />
            <circle cx="94" cy="196" r="3.2" fill={gold} />

            {isGirl ? (
              <g>
                {/* Name badge */}
                <rect x="113" y="172" width="17" height="9" rx="3" fill={gold} />
                <rect x="116" y="175" width="9" height="1.8" rx="0.9" fill="#fff" fillOpacity="0.8" />
              </g>
            ) : (
              <g className={styles.bow}>
                <path d="M100 160 L84 152 Q80 160 84 168 Z" fill={gold} />
                <path d="M100 160 L116 152 Q120 160 116 168 Z" fill={gold} />
                <rect x="95" y="154" width="10" height="12" rx="4.5" fill="#b98342" />
              </g>
            )}

            {/* Arms (right one waves) */}
            {arm(42, styles.armLeft)}
            {arm(140, styles.armRight)}
          </>
        )}

        {/* Hair behind the head */}
        <g className={styles.hairBack}>
          {isGirl ? (
            <>
              <ellipse cx="100" cy="94" rx="70" ry="64" fill={hair} />
              <path d="M36 96 Q28 140 50 150 Q42 120 48 100 Z" fill={hair} />
              <path d="M164 96 Q172 140 150 150 Q158 120 152 100 Z" fill={hair} />
            </>
          ) : (
            <ellipse cx="100" cy="90" rx="64" ry="58" fill={hair} />
          )}
        </g>

        {/* Hair bun with a gold clip */}
        {isGirl && (
          <g className={styles.bun}>
            <circle cx="100" cy="30" r="19" fill={hair} />
            <path d="M88 24 Q98 16 110 22" stroke="#fff" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M82 40 Q100 48 118 40 L116 46 Q100 54 84 46 Z" fill={gold} />
          </g>
        )}

        {/* Ears (boy) */}
        {!isGirl && (
          <>
            <circle cx="36" cy="98" r="10" fill={skin} />
            <circle cx="164" cy="98" r="10" fill={skin} />
          </>
        )}

        {/* Face */}
        <ellipse cx="100" cy="94" rx="62" ry="56" fill={skin} />

        {/* Fringe */}
        {isGirl ? (
          <path
            d="M36 92 Q34 40 100 36 Q166 40 164 92 Q152 66 128 62 Q114 74 92 64 Q70 60 54 72 Q42 80 36 92 Z"
            fill={hair}
          />
        ) : (
          <g>
            <path d="M38 90 Q32 38 100 32 Q168 38 162 90 Q150 62 122 58 Q100 74 72 60 Q48 64 38 90 Z" fill={hair} />
            <path className={styles.tuft} d="M72 40 Q92 16 128 34 Q102 30 72 40 Z" fill={hair} />
          </g>
        )}
        <path d="M60 48 Q82 38 108 42" stroke="#fff" strokeOpacity="0.28" strokeWidth="5" strokeLinecap="round" fill="none" />

        {/* Eyebrows */}
        <g stroke={t.hairB} strokeWidth="3.4" strokeLinecap="round" fill="none" opacity="0.85">
          <path d={`M60 ${74 + browLift} Q72 ${68 + browLift} 84 ${74 + browLift}`} />
          <path d={`M116 ${74 + browLift} Q128 ${68 + browLift} 140 ${74 + browLift}`} />
        </g>

        {/* Eyes */}
        <g transform={`translate(${eyeX.toFixed(2)} ${eyeY.toFixed(2)})`} className={styles.eyesTrack}>
          {happy ? (
            <>
              <path className={styles.happyEye} d="M60 98 Q72 80 84 98" stroke="#3a1f18" strokeWidth="6" strokeLinecap="round" fill="none" />
              <path className={styles.happyEye} d="M116 98 Q128 80 140 98" stroke="#3a1f18" strokeWidth="6" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              {renderEye(72)}
              {renderEye(128)}
            </>
          )}
        </g>

        {/* Cheeks, nose, mouth */}
        <ellipse className={styles.cheek} cx="54" cy="113" rx="10" ry="6" fill="#ff8fa3" />
        <ellipse className={styles.cheek} cx="146" cy="113" rx="10" ry="6" fill="#ff8fa3" />
        <path d="M98 107 Q100 110 102 107" stroke="#d99a7c" strokeWidth="2.4" strokeLinecap="round" fill="none" />

        <path
          className={styles.mouth}
          d={mouth.d}
          fill={mouth.fill}
          stroke={happy || mood === "talking" ? "#8a2d40" : "#c4546a"}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g className={styles.thinkDots} fill="#c4546a">
          <circle cx="88" cy="124" r="2.6" />
          <circle cx="100" cy="124" r="2.6" />
          <circle cx="112" cy="124" r="2.6" />
        </g>
      </g>

      {!isHead && <ellipse className={styles.shadow} cx="100" cy="240" rx="44" ry="4.5" fill="#000" />}
    </svg>
  );
}
