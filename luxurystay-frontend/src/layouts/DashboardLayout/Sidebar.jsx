/* eslint-disable react-refresh/only-export-components */

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import {
  Archive,
  BarChart3,
  BedDouble,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  ClipboardList,
  ConciergeBell,
  CreditCard,
  Gift,
  Globe,
  Heart,
  Info,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Receipt,
  ScrollText,
  Settings,
  Sparkles,
  Star,
  Bot,
  Ticket,
  User,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";

import { fileUrl } from "../../utils/fileUrl";
import Logo from "../../components/common/Logo/Logo";

import styles from "./Sidebar.module.css";

const ICONS = {
  LayoutDashboard,
  Users,
  BedDouble,
  Layers,
  ConciergeBell,
  Info,
  Star,
  BarChart3,
  Settings,
  CalendarCheck,
  CalendarPlus,
  KeyRound,
  Receipt,
  Sparkles,
  Wrench,
  ClipboardList,
  User,
  UserCog,
  Briefcase,
  CreditCard,
  Megaphone,
  Ticket,
  Archive,
  CalendarClock,
  CalendarDays,
  Gift,
  Heart,
  ScrollText,
  Bot,
};

export const getMenuIcon = (name) => ICONS[name] || Circle;

export const getDisplayName = (user) =>
  user?.name ||
  user?.fullName ||
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
  user?.username ||
  user?.email?.split("@")[0] ||
  "Guest";

export const getInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "LS";

const normalizePath = (path = "/") => {
  const value = path.startsWith("/") ? path : `/${path}`;
  const normalized = value.replace(/\/+/g, "/");

  return normalized.length > 1
    ? normalized.replace(/\/+$/, "")
    : "/";
};

export const isMenuItemActive = (pathname, item) => {
  const current = normalizePath(pathname);
  const target = normalizePath(item.path);

  if (target === "/") {
    return current === "/";
  }

  if (item.end === true) {
    return current === target;
  }

  return (
    current === target ||
    current.startsWith(`${target}/`)
  );
};

export function Avatar({ user, size = 44, className = "" }) {
  const name = getDisplayName(user);

  const source =
    user?.avatar ||
    user?.profileImage ||
    user?.image ||
    user?.photo;

  const [failedSource, setFailedSource] = useState(null);

  const showImage = Boolean(source) && failedSource !== source;

  return (
    <span
      className={`${styles.avatar} ${className}`}
      style={{ "--size": `${size}px` }}
    >
      {showImage ? (
        <img
          src={fileUrl(source)}
          alt=""
          onError={() => setFailedSource(source)}
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </span>
  );
}

export default function Sidebar({
  menu = [],
  roleLabel,
  homePath = "/",
  user,
  collapsed = false,
  open = false,
  onClose,
  onToggleCollapse,
  onLogout,
}) {
  const { pathname } = useLocation();

  const hasGroups = menu.some((item) => item.section);

  const navRef = useRef(null);
  const indicatorRef = useRef(null);

  const [tip, setTip] = useState(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;

    if (!nav || !indicator) return undefined;

    const updateIndicator = () => {
      const activeLink = nav.querySelector(
        '[aria-current="page"]'
      );

      if (!activeLink) {
        indicator.style.opacity = "0";
        return;
      }

      const navRect = nav.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();

      const top =
        linkRect.top - navRect.top + nav.scrollTop;

      indicator.style.height = `${linkRect.height}px`;
      indicator.style.transform = `translateY(${top}px)`;
      indicator.style.opacity = "1";
    };

    updateIndicator();

    const observer = new ResizeObserver(updateIndicator);

    observer.observe(nav);

    const activeLink = nav.querySelector(
      '[aria-current="page"]'
    );

    if (activeLink) observer.observe(activeLink);

    window.addEventListener("resize", updateIndicator);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [pathname, collapsed, menu]);

  const handlePointerMove = (event) => {
    const link = event.target.closest("a");

    if (!link || !link.closest(`.${styles.nav}`)) return;

    const rect = link.getBoundingClientRect();

    link.style.setProperty(
      "--mx",
      `${event.clientX - rect.left}px`
    );
  };

  const showTip = (event, label) => {
    if (!collapsed) return;

    const rect = event.currentTarget.getBoundingClientRect();

    setTip({
      label,
      top: rect.top + rect.height / 2,
    });
  };

  const hideTip = () => setTip(null);

  const tipHandlers = (label) => ({
    onPointerEnter: (event) => showTip(event, label),
    onPointerLeave: hideTip,
    onFocus: (event) => showTip(event, label),
    onBlur: hideTip,
  });

  return (
    <aside
      className={styles.sidebar}
      data-collapsed={collapsed ? "true" : "false"}
      data-open={open ? "true" : "false"}
      aria-label="Dashboard sidebar"
    >

      <div className={styles.top}>
        <Link
          to={homePath}
          className={styles.brand}
          aria-label="LuxuryStay dashboard home"
          onClick={onClose}
        >
          <span className={styles.logoMark} aria-hidden="true">
            LS
          </span>

          <Logo size="1.65rem" className={styles.logoText} />
        </Link>

        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={19} />
        </button>
      </div>

      <button
        type="button"
        className={styles.handle}
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={
          collapsed ? "Expand sidebar" : "Collapse sidebar"
        }
      >
        {collapsed ? (
          <ChevronsRight size={16} />
        ) : (
          <ChevronsLeft size={16} />
        )}
      </button>

      <div className={styles.scroll}>

        <div className={styles.profile}>
          <Avatar user={user} size={46} />

          <div className={styles.profileText}>
            <strong>{getDisplayName(user)}</strong>

            <span>
              <i className={styles.statusDot} aria-hidden="true" />
              {roleLabel || "Dashboard"}
            </span>
          </div>
        </div>

        {!hasGroups && (
          <div className={styles.sectionHeading}>
            <span className={styles.sectionLabel}>
              Workspace
            </span>

            <span className={styles.sectionLine} />
          </div>
        )}

        <nav
          ref={navRef}
          className={styles.nav}
          aria-label="Primary navigation"
          onPointerMove={handlePointerMove}
        >
          <span
            ref={indicatorRef}
            className={styles.indicator}
            aria-hidden="true"
          />

          <ul>
            {menu.map((item, index) => {
              const Icon = getMenuIcon(item.icon);

              const active = isMenuItemActive(pathname, item);

              return (
                <Fragment key={item.path}>
                {item.section && (
                  <li
                    className={styles.groupLabel}
                    style={{ "--i": index }}
                    aria-hidden="true"
                  >
                    <span>{item.section}</span>
                  </li>
                )}
                <li
                  className={styles.item}
                  style={{ "--i": index }}
                >
                  <Link
                    to={item.path}
                    className={`${styles.link} ${
                      active ? styles.active : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    aria-label={
                      collapsed ? item.label : undefined
                    }
                    onClick={onClose}
                    {...tipHandlers(item.label)}
                  >
                    <span className={styles.iconWrap}>
                      <Icon size={19} strokeWidth={1.7} />
                    </span>

                    <span className={styles.label}>
                      {item.label}
                    </span>

                    <span className={styles.linkArrow}>
                      <span />
                    </span>
                  </Link>
                </li>
                </Fragment>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className={styles.foot}>
        <Link
          to="/"
          className={styles.footBtn}
          onClick={onClose}
          {...tipHandlers("Visit website")}
        >
          <span className={styles.iconWrap}>
            <Globe size={19} strokeWidth={1.7} />
          </span>

          <span className={styles.label}>
            Visit website
          </span>
        </Link>

        <button
          type="button"
          className={`${styles.footBtn} ${styles.danger}`}
          onClick={onLogout}
          {...tipHandlers("Sign out")}
        >
          <span className={styles.iconWrap}>
            <LogOut size={19} strokeWidth={1.7} />
          </span>

          <span className={styles.label}>
            Sign out
          </span>
        </button>
      </div>

      {collapsed && tip && (
        <span
          className={styles.tooltip}
          style={{ top: tip.top }}
          role="tooltip"
        >
          {tip.label}
        </span>
      )}
    </aside>
  );
}