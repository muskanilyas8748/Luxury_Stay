import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Navbar from "./Navbar";
import Footer from "./Footer";
import styles from "./PublicLayout.module.css";

import backgroundImage from "../../assets/images/background.webp";

function useScrollManager() {
  const { pathname, hash } = useLocation();
  const previousPath = useRef(pathname);

  useEffect(() => {
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;

    if (!hash) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: samePage ? "smooth" : "instant",
      });

      return undefined;
    }

    const id = decodeURIComponent(hash.slice(1));

    let attempts = 0;
    let timer = 0;

    const seek = () => {
      const target = document.getElementById(id);

      if (target) {
        target.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });

        return;
      }

      if (attempts++ < 30) {
        timer = window.setTimeout(seek, 120);
      }
    };

    seek();

    return () => window.clearTimeout(timer);
  }, [pathname, hash]);
}


function useSpotlight(ref) {
  useEffect(() => {
    const element = ref.current;

    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)"
    ).matches;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!element || !finePointer || reducedMotion) {
      return undefined;
    }

    let frame = 0;

    const handlePointerMove = (event) => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        element.style.setProperty("--mx", `${event.clientX}px`);
        element.style.setProperty("--my", `${event.clientY}px`);
      });
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });

    return () => {
      cancelAnimationFrame(frame);

      window.removeEventListener(
        "pointermove",
        handlePointerMove
      );
    };
  }, [ref]);
}


export default function PublicLayout({ children }) {
  const { pathname } = useLocation();

  const shellRef = useRef(null);

  useScrollManager();
  useSpotlight(shellRef);

  const overlayNav = pathname === "/";

  return (
    <div ref={shellRef} className={styles.shell}>

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div
        className={styles.background}
        style={{
          backgroundImage: `
            linear-gradient(
              rgba(25, 17, 21, 0.38),
              rgba(25, 17, 21, 0.58)
            ),
            url("${backgroundImage}")
          `,
        }}
        aria-hidden="true"
      />

      <div
        className={styles.spotlight}
        aria-hidden="true"
      />

      <Navbar />

      <main
        id="main-content"
        tabIndex={-1}
        className={`${styles.main} ${
          overlayNav ? "" : styles.offset
        }`}
      >
        <div key={pathname} className={styles.view}>
          {children ?? <Outlet />}
        </div>
      </main>

      <Footer />
    </div>
  );
}