import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, BedDouble, KeyRound } from "lucide-react";
import styles from "./NotFoundPage.module.css";

export default function NotFoundPage() {
  const { pathname } = useLocation();

  useEffect(() => {
    const previous = document.title;
    document.title = "Page not found | Luxury Stay";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <section className={styles.page} aria-labelledby="nf-title">
      <div className={styles.bg} aria-hidden="true">
        <span />
        <span />
      </div>

      <div className={`container ${styles.inner}`}>
        <div className={styles.numbers} aria-hidden="true">
          <span>4</span>
          <span className={styles.door}>
            <span className={styles.arch}>
              <KeyRound className={styles.key} size={46} strokeWidth={1.2} />
            </span>
          </span>
          <span>4</span>
        </div>

        <p className={styles.eyebrow}>Error 404</p>
        <h1 id="nf-title" className={styles.title}>
          This door <em className="shimmer-text">doesn&apos;t open.</em>
        </h1>
        <p className={styles.text}>
          We couldn&apos;t find <code>{pathname}</code>. The page may have moved, or the key was left at reception.
        </p>

        <div className={styles.actions}>
          <Link to="/" className="btn btn-primary btn-lg btn-pill">
            <ArrowLeft /> Back to the lobby
          </Link>
          <Link to={{ pathname: "/", hash: "#rooms" }} className="btn btn-secondary btn-lg btn-pill">
            <BedDouble /> Browse rooms
          </Link>
        </div>
      </div>
    </section>
  );
}