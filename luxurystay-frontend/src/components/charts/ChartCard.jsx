import { useInView } from "./chartKit";
import styles from "./Charts.module.css";

export default function ChartCard({ title, subtitle, badge, className = "", children }) {
  const [ref, seen] = useInView();
  return (
    <figure ref={ref} className={[styles.card, className].filter(Boolean).join(" ")} data-seen={seen}>
      {(title || subtitle || badge) && (
        <figcaption className={styles.head}>
          <div>
            {title && <h3 className={styles.title}>{title}</h3>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {badge && <span className={styles.badge}>{badge}</span>}
        </figcaption>
      )}
      {typeof children === "function" ? children(seen) : children}
    </figure>
  );
}
