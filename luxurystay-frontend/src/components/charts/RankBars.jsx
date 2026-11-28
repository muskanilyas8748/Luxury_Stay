import ChartCard from "./ChartCard";
import { colorFor } from "./chartKit";
import styles from "./Charts.module.css";

export default function RankBars({ rows = [], title, subtitle, badge, empty = "No data for this period.", className = "" }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.value) || 0));
  return (
    <ChartCard title={title} subtitle={subtitle} badge={badge} className={className}>
      {rows.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ol className={styles.ranks}>
          {rows.map((row, i) => {
            const c = row.color ?? colorFor(row.key ?? row.label, i);
            return (
              <li key={`${row.label}-${i}`} className={styles.rank} style={{ "--d": `${i * 90}ms` }}>
                <div className={styles.rankTop}>
                  <span>{row.label}</span>
                  <strong>{row.display ?? row.value}</strong>
                </div>
                <span className={styles.rankTrack}>
                  <i className={styles.rankFill} style={{ "--w": `${((Number(row.value) || 0) / max) * 100}%`, "--c1": `${c}99`, "--c2": c }} />
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </ChartCard>
  );
}
