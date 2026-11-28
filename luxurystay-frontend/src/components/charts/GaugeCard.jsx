import ChartCard from "./ChartCard";
import { CHART_COLORS, num, useCountUp } from "./chartKit";
import styles from "./Charts.module.css";

export function RingGauge({ value, max = 100, label, display, size = 120, thickness = 9, color = CHART_COLORS[0], color2 = "#f4e8de", seen = true }) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (num(value) / max) * 100 : 0));
  const shown = useCountUp(pct, seen, 1500);
  const r = 50 - thickness / 2 - 2;
  const id = `g${String(color).replace(/[^a-z0-9]/gi, "")}${size}`;
  return (
    <div className={styles.gaugeWrap} style={{ width: size, height: size }}>
      <svg className={styles.gaugeSvg} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${label ?? "Value"} ${Math.round(pct)} percent`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={color2} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} className={styles.gTrack} strokeWidth={thickness} />
        <circle
          cx="50"
          cy="50"
          r={r}
          pathLength="100"
          className={styles.gValue}
          stroke={`url(#${id})`}
          strokeWidth={thickness}
          strokeDasharray="100"
          strokeDashoffset={seen ? 100 - pct : 100}
        />
      </svg>
      <div className={styles.gCenter}>
        <strong style={{ fontSize: size < 110 ? "1.5rem" : undefined }}>{display ?? `${Math.round(shown)}%`}</strong>
      </div>
    </div>
  );
}

export default function GaugeCard({ items = [], title, subtitle, badge, size = 118, className = "" }) {
  return (
    <ChartCard title={title} subtitle={subtitle} badge={badge} className={className}>
      {(seen) => (
        <div className={styles.gauges}>
          {items.map((item, i) => (
            <div key={item.label} className={styles.gaugeItem}>
              <RingGauge size={size} seen={seen} color={item.color ?? CHART_COLORS[i % CHART_COLORS.length]} {...item} />
              <small>{item.label}</small>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  );
}
