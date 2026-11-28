
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronDown,
  CornerDownLeft,
  Globe,
  LogOut,
  Menu,
  Search,
  User,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../api/settingsApi";
import { getErrorMessage } from "../../api/axiosInstance";
import { formatDateTime } from "../../utils/formatters";
import {
  Avatar,
  getDisplayName,
  getMenuIcon,
} from "./Sidebar";

import styles from "./Topbar.module.css";


const normalizePath = (path = "/") => {
  const value = path.startsWith("/") ? path : `/${path}`;
  const normalized = value.replace(/\/+/g, "/");

  return normalized.length > 1
    ? normalized.replace(/\/+$/, "")
    : "/";
};

const toList = (payload) => {
  const raw = Array.isArray(payload)
    ? payload
    : payload?.notifications ?? payload?.data ?? payload?.items ?? [];

  return Array.isArray(raw) ? raw : [];
};

const isUnread = (note) =>
  !(note?.isRead ?? note?.read ?? false);

const noteId = (note) => note?._id ?? note?.id;


function resolveTitle(pathname, menu = []) {
  const currentPath = normalizePath(pathname);

  if (currentPath.endsWith("/profile")) return "My Profile";
  if (currentPath.endsWith("/notifications")) return "Notifications";

  let bestMatch = null;

  for (const item of menu) {
    const targetPath = normalizePath(item.path);

    const matches =
      targetPath === "/"
        ? currentPath === "/"
        : currentPath === targetPath ||
          (item.end !== true &&
            currentPath.startsWith(`${targetPath}/`));

    if (
      matches &&
      (!bestMatch || targetPath.length > normalizePath(bestMatch.path).length)
    ) {
      bestMatch = item;
    }
  }

  return bestMatch?.label ?? "Overview";
}


function useDismiss(ref, active, onDismiss) {
  const callback = useRef(onDismiss);

  useEffect(() => {
    callback.current = onDismiss;
  });

  useEffect(() => {
    if (!active) return undefined;

    const handlePointerDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        callback.current();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        callback.current();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, ref]);
}


function NotificationBell({ basePath }) {
  const { data, refetch } = useFetch(
    () => getNotifications({ limit: 6 }),
    []
  );

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const wrapRef = useRef(null);

  useDismiss(wrapRef, open, () => setOpen(false));

 useEffect(() => {
  const timer = window.setInterval(() => {
    if (!document.hidden) {
      refetch();
    }
  }, 1000);

  return () => window.clearInterval(timer);
}, [refetch]);

  const list = toList(data);

  const unread =
    data?.unreadCount ??
    data?.unread ??
    list.filter(isUnread).length;

  const markOne = async (note) => {
    if (!isUnread(note)) return;

    try {
      await markNotificationRead(noteId(note));
      await refetch();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const markAll = async () => {
    if (busy || unread === 0) return;

    setBusy(true);

    try {
      await markAllNotificationsRead();
      await refetch();
      toast.success("All notifications marked as read.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.anchor} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.iconBtn} ${open ? styles.iconBtnActive : ""}`}
        aria-label={
          unread
            ? `Notifications, ${unread} unread`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell
          size={19}
          strokeWidth={1.65}
          className={unread > 0 ? styles.ring : ""}
        />

        {unread > 0 && (
          <span className={styles.count}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`${styles.popover} ${styles.notificationPopover}`}
          role="dialog"
          aria-label="Notifications"
        >
          <div className={styles.popHead}>
            <div>
              <span className={styles.popEyebrow}>YOUR ACTIVITY</span>
              <h2 className={styles.popTitle}>Notifications</h2>
            </div>

            <button
              type="button"
              className={styles.textBtn}
              onClick={markAll}
              disabled={busy || unread === 0}
            >
              <CheckCheck size={15} />
              <span>{busy ? "Please wait..." : "Mark all read"}</span>
            </button>
          </div>

          {list.length === 0 ? (
            <div className={styles.empty}>
              <span className={styles.emptyIcon}>
                <BellOff size={25} strokeWidth={1.4} />
              </span>

              <strong>All caught up</strong>
              <p>You don't have any new notifications.</p>
            </div>
          ) : (
            <ul className={styles.popList}>
              {list.map((note, index) => (
                <li key={noteId(note) ?? index}>
                  <button
                    type="button"
                    className={styles.note}
                    data-unread={isUnread(note)}
                    onClick={() => markOne(note)}
                  >
                    <span className={styles.noteDot} />

                    <span className={styles.noteBody}>
                      <strong>
                        {note.title || note.message || "Notification"}
                      </strong>

                      {note.title && note.message && (
                        <span className={styles.noteMessage}>
                          {note.message}
                        </span>
                      )}

                      <time>
                        {note.createdAt
                          ? formatDateTime(note.createdAt)
                          : ""}
                      </time>
                    </span>

                    {isUnread(note) && (
                      <span className={styles.unreadLabel}>NEW</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            to={`${basePath}/notifications`}
            className={styles.popFoot}
            onClick={() => setOpen(false)}
          >
            View all notifications
            <CornerDownLeft size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}


function UserMenu({ user, roleLabel, basePath, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useDismiss(wrapRef, open, () => setOpen(false));

  return (
    <div className={styles.anchor} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.userBtn} ${open ? styles.userBtnActive : ""}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar user={user} size={39} />

        <span className={styles.userMeta}>
          <strong>{getDisplayName(user)}</strong>
          <span>{roleLabel || "Member"}</span>
        </span>

        <ChevronDown
          size={15}
          className={`${styles.chevron} ${
            open ? styles.chevronOpen : ""
          }`}
        />
      </button>

      {open && (
        <div className={`${styles.popover} ${styles.userPopover}`} role="menu">
          <div className={styles.menuProfile}>
            <Avatar user={user} size={43} />

            <span>
              <strong>{getDisplayName(user)}</strong>
              <small>{roleLabel || "Member"}</small>
            </span>
          </div>

          <div className={styles.menuDivider} />

          <Link
            role="menuitem"
            to={`${basePath}/profile`}
            className={styles.menuItem}
            onClick={() => setOpen(false)}
          >
            <User size={17} />
            <span>My profile</span>
          </Link>

          <Link
            role="menuitem"
            to={`${basePath}/notifications`}
            className={styles.menuItem}
            onClick={() => setOpen(false)}
          >
            <Bell size={17} />
            <span>Notifications</span>
          </Link>

          <Link
            role="menuitem"
            to="/"
            className={styles.menuItem}
            onClick={() => setOpen(false)}
          >
            <Globe size={17} />
            <span>Visit website</span>
          </Link>

          <div className={styles.menuDivider} />

          <button
            role="menuitem"
            type="button"
            className={`${styles.menuItem} ${styles.menuDanger}`}
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}


function Palette({ items, onClose, onSelect }) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  const inputRef = useRef(null);
  const listRef = useRef(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    return q
      ? items.filter((item) =>
          item.label.toLowerCase().includes(q)
        )
      : items;
  }, [items, query]);

  const safeCursor = Math.min(cursor, Math.max(results.length - 1, 0));

  useEffect(() => {
    inputRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-cursor="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [safeCursor, results]);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((safeCursor + 1) % Math.max(results.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor(
        (safeCursor - 1 + results.length) % Math.max(results.length, 1)
      );
    } else if (event.key === "Enter" && results[safeCursor]) {
      event.preventDefault();
      onSelect(results[safeCursor]);
    }
  };

  return createPortal(
    <div className={styles.overlay} onMouseDown={onClose}>
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.paletteTop}>
          <span className={styles.paletteMark}>
            <Search size={19} />
          </span>

          <div className={styles.pSearch}>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              placeholder="Where would you like to go?"
              aria-label="Search pages and actions"
            />
          </div>

          <kbd className={styles.kbd}>ESC</kbd>
        </div>

        <div className={styles.paletteHint}>
          <span>QUICK NAVIGATION</span>
          <span>{results.length} RESULTS</span>
        </div>

        <ul className={styles.pList} ref={listRef} role="listbox">
          {results.length === 0 && (
            <li className={styles.pEmpty}>
              <Search size={23} />
              <strong>No results found</strong>
              <span>Try another page or keyword.</span>
            </li>
          )}

          {results.map((item, index) => {
            const Icon = item.icon;
            const heading = item.group !== results[index - 1]?.group;
            const selected = index === safeCursor;

            return (
              <li key={item.id} role="presentation">
                {heading && (
                  <p className={styles.pGroup}>{item.group}</p>
                )}

                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-cursor={selected}
                  className={styles.pItem}
                  onMouseMove={() => setCursor(index)}
                  onClick={() => onSelect(item)}
                >
                  <span className={styles.pItemIcon}>
                    <Icon size={18} strokeWidth={1.65} />
                  </span>

                  <span className={styles.pItemLabel}>
                    {item.label}
                  </span>

                  {selected && (
                    <span className={styles.pEnter}>
                      <CornerDownLeft size={15} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <div className={styles.pFoot}>
          <span>
            <kbd className={styles.kbd}>↑</kbd>
            <kbd className={styles.kbd}>↓</kbd>
            Navigate
          </span>

          <span>
            <kbd className={styles.kbd}>↵</kbd>
            Open page
          </span>

          <span className={styles.paletteBrand}>LUXURYSTAY</span>
        </div>
      </div>
    </div>,
    document.body
  );
}


export default function Topbar({
  user,
  roleLabel,
  basePath,
  menu,
  onOpenDrawer,
  onLogout,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [paletteOpen, setPaletteOpen] = useState(false);

  const [today] = useState(() =>
    new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date())
  );

  const title = resolveTitle(pathname, menu);

  useEffect(() => {
    const onKey = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const paletteItems = useMemo(() => {
    const hasProfile = menu.some(
      (item) => normalizePath(item.path) === normalizePath(`${basePath}/profile`)
    );

    return [
      ...menu.map((item) => ({
        id: item.path,
        group: "Pages",
        label: item.label,
        icon: getMenuIcon(item.icon),
        to: item.path,
      })),

      ...(!hasProfile
        ? [
            {
              id: "profile",
              group: "Account",
              label: "My profile",
              icon: User,
              to: `${basePath}/profile`,
            },
          ]
        : []),

      {
        id: "notifications",
        group: "Account",
        label: "Notifications",
        icon: Bell,
        to: `${basePath}/notifications`,
      },
      {
        id: "website",
        group: "Account",
        label: "Visit website",
        icon: Globe,
        to: "/",
      },
      {
        id: "logout",
        group: "Account",
        label: "Sign out",
        icon: LogOut,
        action: "logout",
      },
    ];
  }, [menu, basePath]);

  const handleSelect = (item) => {
    setPaletteOpen(false);

    if (item.action === "logout") {
      onLogout();
    } else {
      navigate(item.to);
    }
  };

  return (
    <header className={styles.topbar}>
      <div className={styles.bar}>
        <div className={styles.left}>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.menuBtn}`}
            onClick={onOpenDrawer}
            aria-label="Open menu"
          >
            <Menu size={20} strokeWidth={1.65} />
          </button>

          <div className={styles.crumb}>
            <span className={styles.eyebrow}>
              {roleLabel || "LUXURYSTAY"}
            </span>

            <div key={title} className={styles.title}>
              {title}
            </div>
          </div>
        </div>

        <div className={styles.right}>
          <button
            type="button"
            className={styles.search}
            onClick={() => setPaletteOpen(true)}
            aria-label="Quick jump (Ctrl K)"
          >
            <Search size={17} strokeWidth={1.65} />
            <span>Quick jump...</span>
            <kbd className={styles.kbd}>CTRL K</kbd>
          </button>

          <button
            type="button"
            className={`${styles.iconBtn} ${styles.searchIcon}`}
            onClick={() => setPaletteOpen(true)}
            aria-label="Quick jump"
          >
            <Search size={19} strokeWidth={1.65} />
          </button>

          <span className={styles.date}>{today}</span>

          <span className={styles.headerDivider} />

          <NotificationBell basePath={basePath} />

          <UserMenu
            user={user}
            roleLabel={roleLabel}
            basePath={basePath}
            onLogout={onLogout}
          />
        </div>
      </div>

      {paletteOpen && (
        <Palette
          items={paletteItems}
          onClose={() => setPaletteOpen(false)}
          onSelect={handleSelect}
        />
      )}
    </header>
  );
}
