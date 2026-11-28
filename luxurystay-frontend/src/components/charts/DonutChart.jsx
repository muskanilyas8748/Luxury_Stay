import { useState } from "react";
import ChartCard from "./ChartCard";
import { colorFor, num, useCountUp } from "./chartKit";
import styles from "./Charts.module.css";

export default function DonutChart({
  data = [],
  title,
  subtitle,
  badge,
  centerLabel = "Total",
  centerValue,
  size = 190,
  thickness = 22,
  formatValue = (n) => n.toLocaleString(),
  className = "",
}) {
  const [hover, setHover] = useState(null);
  const rows = data.map((d, i) => ({ ...d, value: Math.max(0, num(d.value)), color: d.color ?? colorFor(d.key ?? d.label, i) }));
  const total = rows.reduce((sum, d) => sum + d.value, 0);

  return (
    <ChartCard title={title} subtitle={subtitle} badge={badge} className={className}>
      {(seen) => <DonutBody {...{ rows, total, seen, hover, setHover, centerLabel, centerValue, size, thickness, formatValue }} />}
    </ChartCard>
  );
}

function DonutBody({ rows, total, seen, hover, setHover, centerLabel, centerValue, size, thickness, formatValue }) {
  const shownTotal = useCountUp(total, seen);
  const r = 50 - thickness / 4.2;
  const box = 100;
  const gap = rows.filter((d) => d.value > 0).length > 1 ? 0.8 : 0;
  const slices = rows.reduce((list, d) => {
    const len = total > 0 ? (d.value / total) * 100 : 0;
    const start = list.length ? list[list.length - 1].start + list[list.length - 1].len : 0;
    list.push({ start, len });
    return list;
  }, []);
  const active = hover !== null ? rows[hover] : null;

  if (total === 0) return <p className={styles.empty}>No data to display</p>;

  return (
    <div className={styles.donutBody}>
      <div className={styles.donutSvgWrap} style={{ width: size, height: size }}>
        <svg className={styles.donutSvg} width={size} height={size} viewBox={`0 0 ${box} ${box}`} role="img" aria-label="Donut chart">
          <circle cx="50" cy="50" r={r} className={styles.donutTrack} strokeWidth={thickness / 2.1} />
          {rows.map((d, i) => {
            const { start, len } = slices[i];
            if (len <= 0) return null;
            const drawn = Math.max(len - gap, 0.01);
            return (
              <circle
                key={`${d.label}-${i}`}
                className={styles.seg}
                cx="50"
                cy="50"
                r={r}
                pathLength="100"
                stroke={d.color}
                style={{ color: d.color, "--d": `${i * 120}ms` }}
                strokeWidth={(thickness / 2.1) * (hover === i ? 1.16 : 1)}
                strokeDasharray={seen ? `${drawn} ${100 - drawn}` : "0 100"}
                strokeDashoffset={-start}
                data-on={hover === i}
                data-dim={hover !== null && hover !== i}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            );
          })}
        </svg>
        <div className={styles.donutCenter}>
          <strong>{active ? formatValue(active.value) : centerValue ?? formatValue(Math.round(shownTotal))}</strong>
          <span>{active ? active.label : centerLabel}</span>
        </div>
      </div>

      <ul className={styles.legend}>
        {rows.map((d, i) => (
          <li
            key={`${d.label}-${i}`}
            className={styles.legendItem}
            style={{ "--d": `${300 + i * 90}ms` }}
            data-on={hover === i}
            data-dim={hover !== null && hover !== i}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <i className={styles.dot} style={{ background: d.color, color: d.color }} />
            <span>{d.label}</span>
            <strong>{formatValue(d.value)}</strong>
            <em>{Math.round((d.value / total) * 100)}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}
