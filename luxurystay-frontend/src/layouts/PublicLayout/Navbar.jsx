
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, LayoutDashboard } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { getDashboardPath } from "../../app/roleConfig";
import styles from "./Navbar.module.css";

import Logo from "../../components/common/Logo/Logo";

const NAV_LINKS = [
  { key: "home", label: "Home", to: "/" },
  { key: "about", label: "About", to: { pathname: "/", hash: "#about" } },
  { key: "rooms", label: "Rooms", to: { pathname: "/", hash: "#rooms" } },
  { key: "room-types", label: "Suites", to: { pathname: "/", hash: "#room-types" } },
  { key: "services", label: "Services", to: { pathname: "/", hash: "#services" } },
  { key: "reviews", label: "Reviews", to: { pathname: "/", hash: "#reviews" } },
  { key: "contact", label: "Contact", to: { pathname: "/", hash: "#contact" } },
];

const SECTION_KEYS = NAV_LINKS
  .filter((link) => link.key !== "home")
  .map((link) => link.key);

export default function Navbar() {
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();

  const isHome = location.pathname === "/";
  const routeKey = `${location.pathname}${location.hash}`;

  const [menuAt, setMenuAt] = useState(null);
  const menuOpen = menuAt === routeKey;

  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("home");

  const progressRef = useRef(null);
  const listRef = useRef(null);
  const indicatorRef = useRef(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;

      const y = window.scrollY;
      const max =
        document.documentElement.scrollHeight - window.innerHeight;

      setScrolled(y > 24);

      if (progressRef.current) {
        progressRef.current.style.transform =
          `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }

      if (isHome) {
        let current = "home";
        let bestTop = -Infinity;

        for (const key of SECTION_KEYS) {
          const element = document.getElementById(key);

          if (!element) continue;

          const top = element.getBoundingClientRect().top;

          if (top <= window.innerHeight * 0.4 && top > bestTop) {
            bestTop = top;
            current = key;
          }
        }

        if (max > 0 && max - y < 8) {
          current = SECTION_KEYS[SECTION_KEYS.length - 1];
        }

        setActive(current);
      }
    };

    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    };

    frame = requestAnimationFrame(update);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isHome]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;

    if (!list || !indicator) return undefined;

    const placeIndicator = () => {
      const element = list.querySelector('[data-active="true"]');

      if (!element) {
        indicator.style.opacity = "0";
        return;
      }

      indicator.style.opacity = "1";
      indicator.style.width = `${element.offsetWidth}px`;
      indicator.style.transform =
        `translateX(${element.offsetLeft}px)`;
    };

    placeIndicator();

    const observer = new ResizeObserver(placeIndicator);
    observer.observe(list);

    return () => observer.disconnect();
  }, [active, isHome]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    document.body.classList.add("no-scroll");

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuAt(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.classList.remove("no-scroll");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuAt(null);

  const handleNavClick = (event, link) => {
    closeMenu();

    if (!isHome) return;

    if (link.key === "home" && !location.hash) {
      event.preventDefault();

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    if (
      link.key !== "home" &&
      location.hash === `#${link.key}`
    ) {
      event.preventDefault();

      document.getElementById(link.key)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const authActions = isAuthenticated ? (
    <Link
      to={getDashboardPath(user?.role)}
      className={styles.dashboardLink}
      onClick={closeMenu}
    >
      <LayoutDashboard size={16} />
      <span>Dashboard</span>
      <ArrowRight size={14} className={styles.actionArrow} />
    </Link>
  ) : (
    <>
      <Link
        to="/login"
        className={styles.signIn}
        onClick={closeMenu}
      >
        Sign in
      </Link>

      <Link
        to="/register"
        className={styles.bookLink}
        onClick={closeMenu}
      >
        <span>Book a stay</span>
        <ArrowRight size={16} />
      </Link>
    </>
  );

  return (
    <>
      <header
        className={styles.header}
        data-scrolled={scrolled}
        data-menu={menuOpen}
      >
        <div className={`container-wide ${styles.bar}`}>
          <Link
            to="/"
            className={styles.brand}
            aria-label="LuxuryStay home"
            onClick={closeMenu}
          >
            <Logo className={styles.brandLogo} />
          </Link>

          <nav
            className={styles.nav}
            aria-label="Primary navigation"
          >
            <div className={styles.listWrap} ref={listRef}>
              <span
                ref={indicatorRef}
                className={styles.indicator}
                aria-hidden="true"
              />

              <ul className={styles.list}>
                {NAV_LINKS.map((link) => (
                  <li key={link.key}>
                    <Link
                      to={link.to}
                      className={styles.link}
                      data-active={isHome && active === link.key}
                      onClick={(event) =>
                        handleNavClick(event, link)
                      }
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className={styles.actions}>
            {authActions}
          </div>

          <button
            type="button"
            className={styles.toggle}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() =>
              setMenuAt(menuOpen ? null : routeKey)
            }
          >
            <span />
            <span />
          </button>
        </div>

        <span
          ref={progressRef}
          className={styles.progress}
          aria-hidden="true"
        />
      </header>

      <div
        id="mobile-menu"
        className={styles.sheet}
        data-open={menuOpen}
        inert={!menuOpen}
      >
        <div className={styles.sheetBrand}>
          <Logo size="2.2rem" />
        </div>

        <p className={styles.sheetKicker}>
          Discover LuxuryStay
        </p>

        <ul className={styles.sheetList}>
          {NAV_LINKS.map((link, index) => (
            <li key={link.key} style={{ "--i": index }}>
              <Link
                to={link.to}
                className={styles.sheetLink}
                onClick={(event) =>
                  handleNavClick(event, link)
                }
              >
                <span className={styles.sheetNum}>
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span className={styles.sheetText}>
                  {link.label}
                </span>

                <ArrowRight
                  className={styles.sheetArrow}
                  size={19}
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>

        <div className={styles.sheetActions}>
          {authActions}
        </div>

        <span className={styles.sheetFooter}>
          AN EXPERIENCE BEYOND EXPECTATIONS
        </span>
      </div>
    </>
  );
}
