import { useId, useState } from "react";
import ChartCard from "./ChartCard";
import useChartSize, { compact, niceMax } from "./useChartSize";
import { smoothPath } from "./chartKit";
import styles from "./Charts.module.css";

export default function AreaChart({
  data = [],
  title,
  subtitle,
  badge,
  height = 280,
  formatValue = (n) => n.toLocaleString(),
  formatTick = compact,
  stats,
  color = "#c9a27a",
  color2 = "#8e6440",
  className = "",
}) {
  return (
    <ChartCard title={title} subtitle={subtitle} badge={badge} className={className}>
      {(seen) => <AreaBody {...{ data, height, formatValue, formatTick, stats, color, color2, seen, title }} />}
    </ChartCard>
  );
}

function AreaBody({ data, height, formatValue, formatTick, stats, color, color2, seen, title }) {
  const gid = useId().replace(/:/g, "");
  const [wrapRef, width] = useChartSize();
  const [hover, setHover] = useState(null);

  const n = data.length;
  if (n === 0) return <p className={styles.empty}>No data to display</p>;

  const pad = { l: 44, r: 18, t: 20, b: 32 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const values = data.map((d) => Number(d.value) || 0);
  const max = niceMax(Math.max(0, ...values));
  const base = pad.t + ih;
  const x = (i) => pad.l + (n === 1 ? iw / 2 : (iw * i) / (n - 1));
  const y = (v) => base - (v / max) * ih;
  const pts = values.map((v, i) => [x(i), y(v)]);
  const line = smoothPath(pts);
  const areaPath = `${line} L${x(n - 1)},${base} L${x(0)},${base} Z`;
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 56))));
  const peak = values.indexOf(Math.max(...values));

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - pad.l;
    setHover(Math.min(n - 1, Math.max(0, Math.round((px / Math.max(iw, 1)) * (n - 1)))));
  };

  const hv = hover !== null ? hover : null;

  return (
    <>
      <div ref={wrapRef} className={styles.plot} style={{ height }} data-seen={seen}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title || "Area chart"}>
          <defs>
            <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.55" />
              <stop offset="60%" stopColor={color2} stopOpacity="0.16" />
              <stop offset="100%" stopColor={color2} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${gid}-stroke`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={color2} />
              <stop offset="55%" stopColor={color} />
              <stop offset="100%" stopColor="#f4e8de" />
            </linearGradient>
          </defs>

          {ticks.map((tk) => (
            <g key={tk}>
              <line x1={pad.l} x2={width - pad.r} y1={y(tk)} y2={y(tk)} className={styles.grid} />
              <text x={pad.l - 10} y={y(tk) + 4} textAnchor="end" className={styles.tick}>
                {formatTick(tk)}
              </text>
            </g>
          ))}

          <path d={areaPath} fill={`url(#${gid}-fill)`} className={styles.area} />
          <path d={line} pathLength="1" stroke={`url(#${gid}-stroke)`} className={styles.line} />

          {hv !== null && <line x1={x(hv)} x2={x(hv)} y1={pad.t} y2={base} className={styles.cross} />}

          {pts.map(([px, py], i) => (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={hv === i ? 6 : i === peak ? 4.5 : n > 24 ? 0 : 3.2}
              className={styles.pt}
              data-on={hv === i}
              style={{ "--d": `${900 + i * 55}ms` }}
            />
          ))}

          {data.map((d, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <text key={i} x={x(i)} y={height - 10} textAnchor="middle" className={`${styles.tick} ${hv === i ? styles.tickOn : ""}`}>
                {d.label}
              </text>
            ) : null
          )}

          <rect x={pad.l - 8} y={pad.t - 10} width={iw + 16} height={ih + 20} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
        </svg>

        {hv !== null && (
          <div className={styles.tip} style={{ left: Math.min(Math.max(x(hv), 56), width - 56), top: y(values[hv]) }}>
            <small>{data[hv].label}</small>
            <strong>{formatValue(values[hv])}</strong>
          </div>
        )}
      </div>

      {stats?.length > 0 && (
        <div className={styles.summary}>
          {stats.map((s) => (
            <div key={s.label}>
              <small>{s.label}</small>
              <strong>{s.value}</strong>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
