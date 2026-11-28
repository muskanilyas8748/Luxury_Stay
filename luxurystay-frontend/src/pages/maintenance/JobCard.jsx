
import {
  CalendarClock,
  CheckCheck,
  Clock3,
  Eye,
  LoaderCircle,
  Lock,
  MapPin,
  Play,
  UserRound,
  Wallet,
  Wrench,
} from "lucide-react";

import { PriorityBadge, StatusBadge } from "./JobBadges";
import {
  categoryLabel,
  durationBetween,
  getActions,
  idOf,
  money,
  reportedTime,
  roomLabel,
  stepOf,
  timeAgo,
} from "./maintenanceUtils";
import styles from "./JobCard.module.css";

export default function JobCard({
  request,
  userId,
  index = 0,
  busyId = null,
  busyKind = null,
  onDetails,
  onAccept,
  onStart,
  onComplete,
}) {
  const actions = getActions(request, userId);
  const step = stepOf(request.status);
  const busy = busyId !== null && busyId === idOf(request);
  const locked = busyId !== null;

  const assignee = actions.mine
    ? "You"
    : request.assignedTo?.name || "Not assigned yet";

  return (
    <article
      className={styles.card}
      data-priority={request.priority}
      data-status={request.status}
      style={{ "--delay": `${Math.min(index, 10) * 45}ms` }}
    >
      <span className={styles.spine} aria-hidden="true" />

      <header className={styles.head}>
        <span className={styles.number}>{request.requestNumber}</span>

        <div className={styles.badges}>
          <PriorityBadge priority={request.priority} />
          <StatusBadge status={request.status} />
        </div>
      </header>

      <div className={styles.titleRow}>
        <span className={styles.icon} aria-hidden="true">
          <Wrench size={20} strokeWidth={1.6} />
        </span>

        <div className={styles.titles}>
          <h3>{request.title}</h3>
          <p className={styles.category}>
            {categoryLabel(request.category)}
          </p>
        </div>
      </div>

      <p className={styles.desc}>{request.description}</p>

      <ul className={styles.facts}>
        <li>
          <MapPin size={14} aria-hidden="true" />
          <span>{roomLabel(request)}</span>
        </li>

        <li>
          <CalendarClock size={14} aria-hidden="true" />
          <span>Reported {timeAgo(reportedTime(request))}</span>
        </li>

        <li>
          <UserRound size={14} aria-hidden="true" />
          <span>{assignee}</span>
        </li>

        {request.status === "in_progress" && request.startedAt && (
          <li data-accent="true">
            <Clock3 size={14} aria-hidden="true" />
            <span>
              Working for {durationBetween(request.startedAt)}
            </span>
          </li>
        )}

        {request.status === "completed" && (
          <li data-accent="true">
            <Wallet size={14} aria-hidden="true" />
            <span>{money(request.actualCost)} spent</span>
          </li>
        )}

        {["pending", "assigned", "in_progress"].includes(
          request.status
        ) &&
          Number(request.estimatedCost) > 0 && (
            <li>
              <Wallet size={14} aria-hidden="true" />
              <span>Est. {money(request.estimatedCost)}</span>
            </li>
          )}
      </ul>

      {step >= 0 && (
        <div
          className={styles.track}
          data-step={step}
          role="img"
          aria-label={`Progress: step ${step + 1} of 4`}
        >
          <i />
          <i />
          <i />
          <i />
        </div>
      )}

      <footer className={styles.foot}>
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-pill"
          onClick={() => onDetails?.(request)}
        >
          <Eye size={15} />
          Details
        </button>

        <div className={styles.actions}>
          {actions.lockedTo && (
            <span
              className={styles.locked}
              title="Only the assigned technician can work on this request"
            >
              <Lock size={13} />
              {actions.lockedTo}
            </span>
          )}

          {actions.accept && !actions.mine && (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-pill"
              disabled={locked}
              onClick={() => onAccept?.(request)}
            >
              {busy && busyKind === "accept" ? (
                <LoaderCircle
                  size={15}
                  className={styles.spin}
                />
              ) : (
                <CheckCheck size={15} />
              )}
              Accept
            </button>
          )}

          {actions.start && (
            <button
              type="button"
              className="btn btn-primary btn-sm btn-pill"
              disabled={locked}
              onClick={() => onStart?.(request)}
            >
              {busy && busyKind === "start" ? (
                <LoaderCircle
                  size={15}
                  className={styles.spin}
                />
              ) : (
                <Play size={15} />
              )}
              Start work
            </button>
          )}

          {actions.complete && (
            <button
              type="button"
              className="btn btn-primary btn-sm btn-pill"
              disabled={locked}
              onClick={() => onComplete?.(request)}
            >
              {busy && busyKind === "complete" ? (
                <LoaderCircle
                  size={15}
                  className={styles.spin}
                />
              ) : (
                <CheckCheck size={15} />
              )}
              Mark resolved
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}
