import { priorityLabel, statusLabel } from "./maintenanceUtils";
import styles from "./JobBadges.module.css";

const STATUS_TONE = {
  pending: "warn",
  assigned: "info",
  in_progress: "gold",
  completed: "ok",
  cancelled: "bad",
};

const PRIORITY_TONE = {
  low: "muted",
  medium: "info",
  high: "warn",
  urgent: "bad",
};

export function StatusBadge({ status }) {
  return (
    <span className={styles.badge} data-tone={STATUS_TONE[status] ?? "muted"} data-live={status === "in_progress"}>
      <i aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span
      className={`${styles.badge} ${styles.priority}`}
      data-tone={PRIORITY_TONE[priority] ?? "muted"}
      data-alarm={priority === "urgent"}
    >
      {priorityLabel(priority)}
    </span>
  );
}
