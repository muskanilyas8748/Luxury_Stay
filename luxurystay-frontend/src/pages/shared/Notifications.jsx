
import { useState } from "react";
import toast from "react-hot-toast";

import {
  Bell,
  BellRing,
  CalendarCheck,
  CheckCheck,
  ConciergeBell,
  CreditCard,
  Info,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Trash2,
  Wrench,
  ArrowUpRight,
  Inbox,
} from "lucide-react";

import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";

import {
  clearReadNotifications,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../api/settingsApi";

import {
  ConfirmDialog,
  Spinner,
} from "../../components/admin/AdminKit";

import {
  formatDate,
  idOf,
  titleCase,
} from "../../components/admin/adminUtils";

import styles from "./Notifications.module.css";

const PAGE_SIZE = 20;

const TYPE_ICON = {
  reservation: CalendarCheck,
  payment: CreditCard,
  housekeeping: Sparkles,
  maintenance: Wrench,
  service: ConciergeBell,
  feedback: MessageSquareText,
  system: Info,
  other: Bell,
};

const TYPE_TONE = {
  reservation: "info",
  payment: "success",
  housekeeping: "gold",
  maintenance: "warning",
  service: "info",
  feedback: "gold",
  system: "muted",
  other: "muted",
};

const TYPE_OPTIONS = [
  { value: "all", label: "All types" },
  ...Object.keys(TYPE_ICON).map((value) => ({
    value,
    label: titleCase(value),
  })),
];

const timeAgo = (value) => {
  const time = new Date(value ?? 0).getTime();

  if (!Number.isFinite(time) || time <= 0) return "";

  const minutes = Math.floor((Date.now() - time) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} h ago`;

  const days = Math.floor(hours / 24);

  if (days < 7) return `${days} d ago`;

  return formatDate(value);
};


const getPayload = (response) => {
  let result = response;

  if (
    result?.data &&
    !Array.isArray(result.data) &&
    typeof result.data === "object"
  ) {
    result = result.data;
  }

  return result;
};

const getNotificationsList = (response) => {
  const payload = getPayload(response);

  const raw = Array.isArray(payload)
    ? payload
    : payload?.notifications ??
      payload?.data ??
      payload?.items ??
      [];

  return Array.isArray(raw) ? raw : [];
};

const isReadNotification = (note) =>
  Boolean(note?.isRead ?? note?.read ?? false);

const getNotificationId = (note) =>
  idOf(note) ?? note?._id ?? note?.id;


export default function Notifications() {
  const [view, setView] = useState("all");
  const [type, setType] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [busyId, setBusyId] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const { data, loading, error, refetch } = useFetch(
    () =>
      getNotifications({
        limit,
        page: 1,
        ...(view === "unread" ? { unread: "true" } : {}),
        ...(type !== "all" ? { type } : {}),
      }),
    [view, type, limit]
  );

  const payload = getPayload(data);
  const notifications = getNotificationsList(data);

  const total = Number(
    payload?.total ??
      payload?.pagination?.total ??
      notifications.length
  );

  const unreadCount = Number(
    payload?.unreadCount ??
      payload?.unread ??
      notifications.filter((note) => !isReadNotification(note)).length
  );

  const initialLoad = loading && !data;
  const hasMore = notifications.length < total;
  const readCount = Math.max(0, total - unreadCount);

  const changeView = (value) => {
    setView(value);
    setLimit(PAGE_SIZE);
  };

  const changeType = (value) => {
    setType(value);
    setLimit(PAGE_SIZE);
  };


  const open = async (note) => {
    if (isReadNotification(note) || busyId) return;

    const id = getNotificationId(note);

    if (!id) {
      toast.error("Notification ID not found.");
      return;
    }

    setBusyId(String(id));

    try {
      await markNotificationRead(id);
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };


  const remove = async (note) => {
    const id = getNotificationId(note);

    if (!id || busyId) return;

    setBusyId(String(id));

    try {
      await deleteNotification(id);

      toast.success("Notification deleted.");

      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId("");
    }
  };


  const markAll = async () => {
    if (markingAll || unreadCount === 0) return;

    setMarkingAll(true);

    try {
      await markAllNotificationsRead();

      toast.success("All notifications marked as read.");

      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setMarkingAll(false);
    }
  };


  const clearRead = async () => {
    if (clearing) return;

    setClearing(true);

    try {
      await clearReadNotifications();

      toast.success("Read notifications cleared.");

      setConfirmClear(false);

      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <div className={styles.decorativeGrid} aria-hidden="true" />


      <header className={styles.masthead}>
        <div className={styles.mastContent}>
          <div className={styles.mastEyebrow}>
            <span className={styles.eyebrowLine} />
            <BellRing size={13} />
            <span>LuxuryStay / Inbox</span>
          </div>

          <h1 className={styles.mastTitle}>
            Your <em>notifications.</em>
          </h1>

          <p className={styles.mastSubtitle}>
            Stay informed with every update, reservation and
            important moment from your hospitality dashboard.
          </p>

          <div className={styles.headerStatus}>
            <span className={styles.statusDot} />

            <span>
              {unreadCount > 0
                ? `${unreadCount} unread updates waiting for you`
                : "Everything is up to date"}
            </span>
          </div>
        </div>

        <div className={styles.headerVisual} aria-hidden="true">
          <div className={styles.visualOuter}>
            <div className={styles.visualMiddle}>
              <div className={styles.visualInner}>
                <BellRing size={43} strokeWidth={1} />
              </div>
            </div>
          </div>

          <span className={styles.visualOrbit} />
          <span className={styles.visualDot} />

          <span className={styles.visualCaption}>
            STAY CONNECTED
          </span>
        </div>

        <div className={styles.mastActions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => refetch()}
            disabled={loading}
          >
            {loading ? <Spinner /> : <RefreshCw size={15} />}
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className={styles.btnGold}
            onClick={markAll}
            disabled={markingAll || unreadCount === 0}
          >
            {markingAll ? <Spinner /> : <CheckCheck size={16} />}

            <span>Mark all read</span>

            <ArrowUpRight
              size={14}
              className={styles.buttonArrow}
            />
          </button>

          <button
            type="button"
            className={styles.btnDanger}
            onClick={() => setConfirmClear(true)}
            disabled={clearing || readCount === 0}
          >
            <Trash2 size={15} />
            <span>Clear read</span>
          </button>
        </div>
      </header>


      <section className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon}>
            <Inbox size={19} />
          </div>

          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>
              TOTAL NOTIFICATIONS
            </span>

            <strong>{total}</strong>
          </div>

          <span className={styles.summaryDecoration}>01</span>
        </div>

        <div
          className={styles.summaryCard}
          data-variant="unread"
        >
          <div className={styles.summaryIcon}>
            <BellRing size={19} />
          </div>

          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>
              UNREAD UPDATES
            </span>

            <strong>{unreadCount}</strong>
          </div>

          <span className={styles.summaryDecoration}>02</span>
        </div>

        <div
          className={styles.summaryCard}
          data-variant="read"
        >
          <div className={styles.summaryIcon}>
            <CheckCheck size={19} />
          </div>

          <div className={styles.summaryInfo}>
            <span className={styles.summaryLabel}>
              READ NOTIFICATIONS
            </span>

            <strong>{readCount}</strong>
          </div>

          <span className={styles.summaryDecoration}>03</span>
        </div>
      </section>


      <section className={styles.filterPanel}>
        <div className={styles.filterHeading}>
          <div>
            <span className={styles.sectionEyebrow}>
              PERSONAL INBOX
            </span>

            <h2>Notification feed</h2>
          </div>

          <span className={styles.feedCount}>
            {notifications.length} of {total}
          </span>
        </div>

        <div className={styles.filterStrip}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>VIEW</span>

            <div className={styles.chips}>
              <button
                type="button"
                className={styles.chip}
                data-on={view === "all"}
                aria-pressed={view === "all"}
                onClick={() => changeView("all")}
              >
                All
              </button>

              <button
                type="button"
                className={styles.chip}
                data-on={view === "unread"}
                aria-pressed={view === "unread"}
                onClick={() => changeView("unread")}
              >
                Unread

                {unreadCount > 0 && (
                  <span className={styles.chipCount}>
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>
              CATEGORY
            </span>

            <div className={styles.chips}>
              {TYPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={styles.chip}
                  data-on={type === option.value}
                  aria-pressed={type === option.value}
                  onClick={() => changeType(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>


      {initialLoad && (
        <div
          className={styles.skeletonGrid}
          aria-busy="true"
        >
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className={styles.skeletonCard}>
              <span />
              <i />
              <i />
            </div>
          ))}
        </div>
      )}


      {!initialLoad && error && !data && (
        <div className={styles.errorState}>
          <span
            className={styles.stateIcon}
            data-tone="danger"
          >
            <BellRing size={29} strokeWidth={1.4} />
          </span>

          <span className={styles.stateEyebrow}>
            CONNECTION ISSUE
          </span>

          <h3 className={styles.stateTitle}>
            Could not load notifications
          </h3>

          <p className={styles.stateText}>
            {typeof error === "string"
              ? error
              : error?.message ?? "Please try again."}
          </p>

          <button
            type="button"
            className={styles.btnGold}
            onClick={() => refetch()}
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      )}


      {!initialLoad &&
        !(error && !data) &&
        notifications.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyArtwork}>
              <div className={styles.emptyRing}>
                <BellRing
                  size={35}
                  strokeWidth={1.1}
                />
              </div>

              <span className={styles.emptySpark}>✦</span>
              <span className={styles.emptySparkTwo}>✧</span>
            </div>

            <span className={styles.stateEyebrow}>
              ALL CLEAR
            </span>

            <h3 className={styles.stateTitle}>
              {view === "unread"
                ? "No unread notifications"
                : "Your inbox is quiet"}
            </h3>

            <p className={styles.stateText}>
              {view === "unread" || type !== "all"
                ? "There are no notifications matching your selected filters."
                : "New updates, reservations and important messages will appear here."}
            </p>

            {(view !== "all" || type !== "all") && (
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => {
                  changeView("all");
                  changeType("all");
                }}
              >
                <RefreshCw size={14} />
                Reset filters
              </button>
            )}
          </div>
        )}


      {!initialLoad &&
        !(error && !data) &&
        notifications.length > 0 && (
          <section className={styles.feedPanel}>
            <div className={styles.feedTopline}>
              <div className={styles.feedTopLabel}>
                <span className={styles.feedLiveDot} />
                LIVE NOTIFICATION STREAM
              </div>

              <span className={styles.feedTopRight}>
                LUXURYSTAY / SYSTEM
              </span>
            </div>

            <ul className={styles.feedList}>
              {notifications.map((note, index) => {
                const id = getNotificationId(note);
                const read = isReadNotification(note);
                const Icon = TYPE_ICON[note.type] ?? Bell;
                const busy = busyId === String(id);

                return (
                  <li
                    key={id ?? index}
                    className={styles.note}
                    data-read={read ? "true" : "false"}
                    data-type={note.type}
                    style={{ "--i": index }}
                  >
                    <div className={styles.noteTimeline}>
                      <span className={styles.timelineNode} />
                      <span className={styles.timelineLine} />
                    </div>

                    <span className={styles.noteIcon}>
                      <Icon
                        size={21}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />

                      <span className={styles.iconCorner} />
                    </span>

                    <div className={styles.noteBody}>
                      <div className={styles.noteHead}>
                        <h3 className={styles.noteTitle}>
                          {note.title || "Notification"}
                        </h3>

                        {!read && (
                          <span
                            className={styles.noteUnread}
                            aria-label="Unread"
                            title="Unread notification"
                          />
                        )}

                        <span
                          className={styles.badge}
                          data-tone={
                            TYPE_TONE[note.type] ?? "muted"
                          }
                        >
                          {titleCase(note.type || "other")}
                        </span>
                      </div>

                      <p className={styles.noteMessage}>
                        {note.message}
                      </p>

                      <div className={styles.noteMeta}>
                        <span className={styles.noteTime}>
                          {timeAgo(note.createdAt)}
                        </span>

                        <span className={styles.metaSeparator} />

                        <span className={styles.noteDate}>
                          {formatDate(note.createdAt)}
                        </span>

                        {!read && (
                          <span className={styles.unreadLabel}>
                            NEW UPDATE
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={styles.noteActions}>
                      {!read && (
                        <button
                          type="button"
                          className={styles.noteBtn}
                          onClick={() => open(note)}
                          disabled={busy || Boolean(busyId)}
                          aria-label="Mark as read"
                          title="Mark as read"
                        >
                          {busy ? (
                            <Spinner />
                          ) : (
                            <CheckCheck size={16} />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        className={`${styles.noteBtn} ${styles.noteBtnDanger}`}
                        onClick={() => remove(note)}
                        disabled={busy || Boolean(busyId)}
                        aria-label="Delete notification"
                        title="Delete notification"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>


            {hasMore && (
              <div className={styles.loadMoreRow}>
                <button
                  type="button"
                  className={styles.loadMoreButton}
                  onClick={() =>
                    setLimit((current) => current + PAGE_SIZE)
                  }
                  disabled={loading}
                >
                  {loading ? (
                    <Spinner />
                  ) : (
                    <span>Load more notifications</span>
                  )}

                  {!loading && <ArrowUpRight size={16} />}

                  <small>
                    {Math.max(0, total - notifications.length)} remaining
                  </small>
                </button>
              </div>
            )}

            <div className={styles.feedFooter}>
              <span>END OF CURRENT FEED</span>
              <span className={styles.footerDiamond}>✦</span>
              <span>YOUR LUXURYSTAY DASHBOARD</span>
            </div>
          </section>
        )}


      <ConfirmDialog
        open={confirmClear}
        title="Clear read notifications?"
        text="All notifications you have already read will be deleted. Unread ones are kept."
        confirmLabel="Clear read"
        busy={clearing}
        onConfirm={clearRead}
        onCancel={() => setConfirmClear(false)}
      />
    </main>
  );
}
