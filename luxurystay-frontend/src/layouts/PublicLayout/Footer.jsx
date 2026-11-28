
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import Logo from "../../components/common/Logo/Logo";
import styles from "./Footer.module.css";

const YEAR = new Date().getFullYear();
const RING_LENGTH = 2 * Math.PI * 21;

const CONTACT = {
  address: "Luxury Stay Hotel, Main Boulevard",
  city: "Karachi, Sindh, Pakistan",
  phone: "+92-300-1234567",
  email: "info@luxurystay.com",
  hours: "Reception open 24 hours",
};

const EXPLORE_LINKS = [
  { label: "About us", to: { pathname: "/", hash: "#about" } },
  { label: "Rooms & Suites", to: { pathname: "/", hash: "#rooms" } },
  { label: "Services", to: { pathname: "/", hash: "#services" } },
  { label: "Gallery", to: { pathname: "/", hash: "#gallery" } },
  { label: "Guest reviews", to: { pathname: "/", hash: "#reviews" } },
  { label: "Contact", to: { pathname: "/", hash: "#contact" } },
];

const GUEST_LINKS = [
  { label: "Sign in", to: "/login" },
  { label: "Create an account", to: "/register" },
  { label: "My bookings", to: "/guest/bookings" },
  { label: "Request a service", to: "/guest/services" },
];

const SOCIALS = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/",
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" />
      </>
    ),
  },
  {
    label: "Facebook",
    href: "https://www.facebook.com/",
    icon: (
      <path d="M17 3h-2.5A4.5 4.5 0 0 0 10 7.5V10H7v4h3v7h4v-7h2.5l.5-4H14V7.8c0-.5.3-.8.8-.8H17z" />
    ),
  },
  {
    label: "X",
    href: "https://x.com/",
    icon: (
      <path d="M4 4l7.2 9.6L4.4 20h2l5.6-5.2L16 20h4.4l-7.6-10.2L19.2 4h-2l-5 4.6L8.4 4z" />
    ),
  },
];

function BackToTop() {
  const buttonRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;

      const y = window.scrollY;
      const max =
        document.documentElement.scrollHeight - window.innerHeight;

      const progress = max > 0 ? Math.min(1, y / max) : 0;

      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = String(
          RING_LENGTH * (1 - progress)
        );
      }

      if (buttonRef.current) {
        buttonRef.current.dataset.show = y > 700 ? "true" : "false";
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={styles.top}
      data-show="false"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <svg viewBox="0 0 48 48" className={styles.topRing} aria-hidden="true">
        <circle cx="24" cy="24" r="21" className={styles.topTrack} />
        <circle
          ref={ringRef}
          cx="24"
          cy="24"
          r="21"
          className={styles.topProgress}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH}
        />
      </svg>
      <ArrowUp size={18} />
    </button>
  );
}

export default function Footer() {
  const footerRef = useRef(null);

  useEffect(() => {
    const el = footerRef.current;
    if (!el) return undefined;

    if (!("IntersectionObserver" in window)) {
      el.dataset.inview = "true";
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.inview = "true";
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <footer ref={footerRef} className={styles.footer}>

      <div className={`container ${styles.grid}`}>
        <div className={styles.about}>
          <Link to="/" className={styles.brand} aria-label="Luxury Stay home">
            <Logo className={styles.brandLogo} />
          </Link>

          <p className={styles.blurb}>
            Quiet luxury, thoughtfully delivered. From the moment you
            book to the moment you leave, every detail is arranged with care.
          </p>

          <p className={styles.socialHeading}>FOLLOW OUR JOURNEY</p>

          <ul className={styles.socials}>
            {SOCIALS.map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className={styles.social}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {social.icon}
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Explore" className={styles.col}>
          <h3 className={styles.colTitle}>Explore</h3>

          <ul>
            {EXPLORE_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className={styles.link}>
                  <span>{link.label}</span>
                  <ArrowUpRight size={13} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Guest area" className={styles.col}>
          <h3 className={styles.colTitle}>Guests</h3>

          <ul>
            {GUEST_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className={styles.link}>
                  <span>{link.label}</span>
                  <ArrowUpRight size={13} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.col}>
          <h3 className={styles.colTitle}>Get in touch</h3>

          <ul className={styles.contact}>
            <li>
              <MapPin size={16} />
              <span>
                {CONTACT.address}
                <br />
                {CONTACT.city}
              </span>
            </li>

            <li>
              <Phone size={16} />
              <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>
                {CONTACT.phone}
              </a>
            </li>

            <li>
              <Mail size={16} />
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </li>

            <li>
              <Clock size={16} />
              <span>{CONTACT.hours}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className={`container ${styles.bottom}`}>
        <p>
          © {YEAR} <span>LuxuryStay</span>. All rights reserved.
        </p>

        <p className={styles.bottomNote}>
          Crafted for guests who notice the details.
        </p>
      </div>

      <BackToTop />
    </footer>
  );
}
