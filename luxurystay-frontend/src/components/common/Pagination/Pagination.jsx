import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import styles from "./Pagination.module.css";

function buildPages(current, total, siblings = 1) {
  if (total <= 5 + siblings * 2) return Array.from({ length: total }, (_, i) => i + 1);

  const left = Math.max(current - siblings, 2);
  const right = Math.min(current + siblings, total - 1);
  const pages = [1];
  if (left > 2) pages.push("start-gap");
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push("end-gap");
  pages.push(total);
  return pages;
}

export default function Pagination({
  page = 1,
  totalPages = 1,
  totalItems,
  limit,
  limits = [10, 20, 50, 100],
  onPageChange,
  onLimitChange,
  className = "",
}) {
  if (totalPages < 1) return null;

  const go = (p) => {
    const next = Math.min(Math.max(p, 1), totalPages);
    if (next !== page) onPageChange?.(next);
  };

  const showInfo = typeof totalItems === "number" && typeof limit === "number";
  const from = showInfo ? (totalItems === 0 ? 0 : (page - 1) * limit + 1) : 0;
  const to = showInfo ? Math.min(page * limit, totalItems) : 0;

  const pages = buildPages(page, totalPages);

  return (
    <nav className={[styles.wrap, className].filter(Boolean).join(" ")} aria-label="Pagination">
      <div className={styles.info}>
        {showInfo ? (
          <p>
            Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{totalItems}</strong>
          </p>
        ) : (
          <p>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong>
          </p>
        )}

        {onLimitChange && limit && (
          <label className={styles.limit}>
            <span>Rows</span>
            <select value={limit} onChange={(e) => onLimitChange(Number(e.target.value))}>
              {limits.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <ul className={styles.list}>
        <li>
          <button type="button" className={styles.btn} onClick={() => go(1)} disabled={page <= 1} aria-label="First page">
            <ChevronsLeft size={16} />
          </button>
        </li>
        <li>
          <button type="button" className={styles.btn} onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
        </li>

        {pages.map((p) =>
          typeof p === "number" ? (
            <li key={p}>
              <button
                type="button"
                className={`${styles.btn} ${styles.num} ${p === page ? styles.current : ""}`}
                onClick={() => go(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </button>
            </li>
          ) : (
            <li key={p} className={styles.gap} aria-hidden="true">
              …
            </li>
          )
        )}

        <li>
          <button type="button" className={styles.btn} onClick={() => go(page + 1)} disabled={page >= totalPages} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </li>
        <li>
          <button type="button" className={styles.btn} onClick={() => go(totalPages)} disabled={page >= totalPages} aria-label="Last page">
            <ChevronsRight size={16} />
          </button>
        </li>
      </ul>
    </nav>
  );
}