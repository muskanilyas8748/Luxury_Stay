import { createElement } from "react";
import { CircleDot, Sparkles } from "lucide-react";
import { useLocation } from "react-router-dom";

import { useAuth } from "../../../hooks/useAuth";
import { getMenu } from "../../../app/roleConfig";
import { getMenuIcon } from "../../../layouts/DashboardLayout/Sidebar";

import styles from "./Masthead.module.css";

const ROLE_COPY = {
  admin: {
    org: "HOTEL ADMINISTRATION",
    foot: "PROPERTY MANAGEMENT CONSOLE",
    lead: "THE HEART OF",
    strong: "Exceptional stays.",
    tag: "ADMIN",
  },
  manager: {
    org: "HOTEL MANAGEMENT",
    foot: "OPERATIONS MANAGEMENT CONSOLE",
    lead: "LEADING WITH",
    strong: "Seamless operations.",
    tag: "MANAGER",
  },
  receptionist: {
    org: "FRONT DESK",
    foot: "ARRIVALS, STAYS & GUEST SERVICE",
    lead: "FIRST IMPRESSIONS",
    strong: "Warm welcomes.",
    tag: "RECEPTION",
  },
  housekeeping: {
    org: "HOUSEKEEPING",
    foot: "ROOM CARE & READINESS",
    lead: "EVERY DETAIL,",
    strong: "Spotless stays.",
    tag: "HOUSEKEEPING",
  },
  maintenance: {
    org: "MAINTENANCE",
    foot: "REPAIRS & PROPERTY UPKEEP",
    lead: "KEEPING IT",
    strong: "Running smoothly.",
    tag: "MAINTENANCE",
  },
  guest: {
    org: "GUEST PORTAL",
    foot: "YOUR STAY, YOUR WAY",
    lead: "MADE FOR",
    strong: "Memorable stays.",
    tag: "GUEST",
  },
};

const pad = (n) => String(n).padStart(2, "0");

function matchMenu(menu, pathname) {
  let best = -1;
  let bestLength = -1;

  menu.forEach((item, index) => {
    const hit = item.end
      ? pathname === item.path || pathname === `${item.path}/`
      : pathname === item.path || pathname.startsWith(`${item.path}/`);

    if (hit && item.path.length > bestLength) {
      best = index;
      bestLength = item.path.length;
    }
  });

  return best;
}

export default function Masthead({ eyebrow, title, accent, subtitle, actions, icon, aside, children }) {
  const { user } = useAuth() ?? {};
  const { pathname } = useLocation();

  const role = user?.role ?? "admin";
  const copy = ROLE_COPY[role] ?? ROLE_COPY.admin;

  const menu = getMenu(role).filter((item) => item.path);
  const index = matchMenu(menu, pathname);
  const current = index >= 0 ? menu[index] : null;

  const PageIcon = icon ?? (current ? getMenuIcon(current.icon) : Sparkles);
  const pageName = (current?.label ?? title ?? "").toUpperCase();
  const number = index >= 0 ? pad(index + 1) : "—";

  return (
    <header className={styles.masthead}>
      <div className={styles.mastCopy}>
        <div className={styles.eyebrow}>
          <span className={styles.eyebrowIcon}>
            {createElement(PageIcon, { size: 15 })}
          </span>
          <span>{copy.org}</span>
          <i />
          <span>
            {number} / {pageName}
          </span>
        </div>

        <h1>
          {title}
          {accent && (
            <>
              {" "}
              <span>{accent}</span>
            </>
          )}
        </h1>

        {subtitle && <p>{subtitle}</p>}

        {actions && <div className={styles.mastActions}>{actions}</div>}

        <div className={styles.mastFoot}>
          <span>
            <CircleDot size={12} />
            {String(eyebrow || copy.tag).toUpperCase()}
          </span>

          <span className={styles.mastDivider} />

          <span>{copy.foot}</span>
        </div>

        {children}
      </div>

      <div className={styles.mastAside}>
        {aside ?? (
          <>
            <div className={styles.asideDecoration}>
              <span className={styles.asideOrbit} />

              <span className={styles.asideInner}>
                {createElement(PageIcon, { size: 37, strokeWidth: 1 })}
              </span>

              <Sparkles className={styles.asideSparkle} size={17} />
            </div>

            <div className={styles.asideCopy}>
              <span>{copy.lead}</span>
              <strong>{copy.strong}</strong>
              <small>
                {copy.tag} · {pageName}
              </small>
            </div>

            <div className={styles.asideNumber}>{number}</div>
          </>
        )}
      </div>
    </header>
  );
}
