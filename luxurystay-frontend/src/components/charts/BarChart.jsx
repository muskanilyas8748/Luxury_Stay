import { useId, useState } from "react";
import useTilt from "../../hooks/useTilt";
import useChartSize, { compact, niceMax, useGrow } from "./useChartSize";
import styles from "./BarChart.module.css";

const ease = (p) => 1 - Math.pow(1 - Math.min(Math.max(p, 0), 1), 3);

export default function BarChart({
  data = [],
  title,
  subtitle,
  height = 300,
  formatValue = (n) => n.toLocaleString(),
  highlightMax = true,
  loading = false,
  className = "",
}) {
  const gid = useId().replace(/:/g, "");
  const [wrapRef, width] = useChartSize();
  const tilt = useTilt({ max: 3, scale: 1.005 });
  const [hover, setHover] = useState(null);
  const t = useGrow(JSON.stringify(data), 1500);

  const pad = { l: 46, r: 26, t: 26, b: 36 };
  const w = width;
  const h = height;
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const n = data.length;
  const values = data.map((d) => Number(d.value) || 0);
  const max = niceMax(Math.max(0, ...values));
  const slot = n ? iw / n : iw;
  const bw = Math.min(Math.max(slot * 0.5, 14), 64);
  const depth = Math.min(bw * 0.38, 16);
  const dy = depth * 0.6;
  const base = pad.t + ih;
  const maxIdx = values.indexOf(Math.max(...values));
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k);
  const y = (v) => base - (v / max) * ih;

  const onMove = (e) => tilt.onMouseMove(e);
  const onLeave = (e) => {
    tilt.onMouseLeave(e);
    setHover(null);
  };

  return (
    <figure
      // eslint-disable-next-line react-hooks/refs
      ref={tilt.ref}
      className={[styles.card, className].filter(Boolean).join(" ")}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <span className={styles.glare} aria-hidden="true" />
      {(title || subtitle) && (
        <figcaption className={styles.head}>
          {title && <h3 className={styles.title}>{title}</h3>}
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </figcaption>
      )}

      <div ref={wrapRef} className={styles.plot} style={{ height }}>
        {loading ? (
          <div className={styles.shimmer} />
        ) : n === 0 ? (
          <p className={styles.empty}>No data to display</p>
        ) : (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={title || "Bar chart"}>
            <defs>
              <linearGradient id={`${gid}-front`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e3d0c4" />
                <stop offset="55%" stopColor="#bea595" />
                <stop offset="100%" stopColor="#8e6440" />
              </linearGradient>
              <linearGradient id={`${gid}-side`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8e6440" />
                <stop offset="100%" stopColor="#4a3020" />
              </linearGradient>
              <linearGradient id={`${gid}-fronthl`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f4e8de" />
                <stop offset="55%" stopColor="#e3d0c4" />
                <stop offset="100%" stopColor="#bea595" />
              </linearGradient>
              <linearGradient id={`${gid}-sidehl`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8e6440" />
                <stop offset="100%" stopColor="#5c3f27" />
              </linearGradient>
            </defs>

            {ticks.map((tk) => (
              <g key={tk}>
                <line x1={pad.l} x2={w - pad.r} y1={y(tk)} y2={y(tk)} className={styles.grid} />
                <text x={pad.l - 10} y={y(tk) + 4} textAnchor="end" className={styles.tick}>
                  {compact(tk)}
                </text>
              </g>
            ))}

            {data.map((d, i) => {
              const p = ease(t * (1 + n * 0.1) - i * 0.1);
              const v = values[i];
              const bh = Math.max((v / max) * ih * p, 0);
              const cx = pad.l + slot * i + slot / 2;
              const x0 = cx - bw / 2;
              const top = base - bh;
              const active = hover === i;
              const hl = highlightMax && i === maxIdx && hover === null;
              const F = active || hl ? `${gid}-fronthl` : `${gid}-front`;
              const S = active || hl ? `${gid}-sidehl` : `${gid}-side`;
              const lift = active ? -4 : 0;

              return (
                <g
                  key={d.label ?? i}
                  className={styles.bar}
                  style={{ transform: `translateY(${lift}px)` }}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  <ellipse cx={cx + depth / 2} cy={base + 3} rx={bw * 0.75} ry={3} fill="rgba(0,0,0,0.45)" />
                  <polygon points={`${x0 + bw},${top} ${x0 + bw + depth},${top - dy} ${x0 + bw + depth},${base - dy} ${x0 + bw},${base}`} fill={`url(#${S})`} />
                  <rect x={x0} y={top} width={bw} height={bh} fill={`url(#${F})`} />
                  <polygon points={`${x0},${top} ${x0 + depth},${top - dy} ${x0 + bw + depth},${top - dy} ${x0 + bw},${top}`} fill="#f6e9de" opacity={bh > 1 ? 0.85 : 0} />
                  <rect x={x0} y={top} width={bw} height={bh} fill="url(#none)" />
                  <rect x={x0 + 2} y={top} width={Math.max(bw * 0.16, 2)} height={bh} fill="rgba(255,255,255,0.22)" />
                  <rect x={cx - slot / 2} y={pad.t - 10} width={slot} height={ih + 10} fill="transparent" />

                  {(active || hl) && p > 0.95 && (
                    <text x={cx + depth / 2} y={top - dy - 8} textAnchor="middle" className={styles.value}>
                      {formatValue(v)}
                    </text>
                  )}
                  <text x={cx + depth / 2} y={h - 12} textAnchor="middle" className={`${styles.tick} ${active ? styles.tickOn : ""}`}>
                    {String(d.label).length > 10 && slot < 90 ? `${String(d.label).slice(0, 9)}…` : d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </figure>
  );
}