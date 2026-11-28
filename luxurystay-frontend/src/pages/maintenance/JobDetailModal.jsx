
import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCheck,
  LoaderCircle,
  Lock,
  Play,
} from "lucide-react";

import Modal from "../../components/common/Modal/Modal";
import { useFetch } from "../../hooks/useFetch";
import { getMaintenanceRequestById } from "../../api/maintenanceApi";

import { PriorityBadge, StatusBadge } from "./JobBadges";
import {
  buildTimeline,
  categoryLabel,
  dateTime,
  durationBetween,
  getActions,
  idOf,
  money,
  reportedTime,
  roomLabel,
} from "./maintenanceUtils";
import styles from "./JobDetailModal.module.css";

const RENDER_TIMESTAMP = Date.now();

export default function JobDetailModal({
  request,
  userId,
  busyId = null,
  onClose,
  onAccept,
  onStart,
  onComplete,
}) {
  const [last, setLast] = useState(request);

  if (request && request !== last) setLast(request);

  const shown = request ?? last;
  const id = idOf(shown);

  const { data, loading, error } = useFetch(
    () => (id ? getMaintenanceRequestById(id) : Promise.resolve(null)),
    [id]
  );

  const fresh =
    data?.request && idOf(data.request) === id
      ? data.request
      : null;

  const full = fresh ?? shown;
  const actions = full ? getActions(full, userId) : null;
  const locked = busyId !== null;

  const act = (handler) => () => {
    onClose?.();
    handler?.(full);
  };

  const footer = full ? (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-pill"
        onClick={onClose}
      >
        Close
      </button>

      {actions.lockedTo && (
        <span className={styles.locked}>
          <Lock size={14} />
          Assigned to {actions.lockedTo}
        </span>
      )}

      {actions.accept && !actions.mine && (
        <button
          type="button"
          className="btn btn-secondary btn-pill"
          disabled={locked}
          onClick={act(onAccept)}
        >
          {locked ? (
            <LoaderCircle size={16} className={styles.spin} />
          ) : (
            <Check size={16} />
          )}
          Accept
        </button>
      )}

      {actions.start && (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          disabled={locked}
          onClick={act(onStart)}
        >
          <Play size={16} />
          Start work
        </button>
      )}

      {actions.complete && (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          disabled={locked}
          onClick={act(onComplete)}
        >
          <CheckCheck size={16} />
          Mark resolved
        </button>
      )}
    </>
  ) : null;

  return (
    <Modal
      open={Boolean(request)}
      size="lg"
      title={full?.title ?? "Request details"}
      subtitle={full?.requestNumber}
      onClose={onClose}
      footer={footer}
    >
      {full && (
        <div className={styles.detail}>
          {error && (
            <p className={styles.alert} role="alert">
              <AlertTriangle size={16} />
              {error}
            </p>
          )}

          <div className={styles.badges}>
            <StatusBadge status={full.status} />
            <PriorityBadge priority={full.priority} />

            {loading && !fresh && (
              <LoaderCircle
                size={16}
                className={styles.spin}
                aria-label="Loading"
              />
            )}
          </div>

          {full.status === "cancelled" ? (
            <p className={styles.cancelled}>
              <Ban size={16} />
              This request was cancelled by a manager.
            </p>
          ) : (
            <ol className={styles.timeline}>
              {buildTimeline(full).map((step) => (
                <li key={step.key} data-done={step.done}>
                  <span
                    className={styles.dot}
                    aria-hidden="true"
                  />
                  <strong>{step.label}</strong>
                  <small>
                    {step.at
                      ? dateTime(step.at)
                      : step.done
                        ? "Done"
                        : "Waiting"}
                  </small>
                </li>
              ))}
            </ol>
          )}

          <dl className={styles.grid}>
            <div>
              <dt>Location</dt>
              <dd>
                {roomLabel(full)}
                {full.room?.floor !== undefined &&
                full.room?.floor !== null
                  ? `, floor ${full.room.floor}`
                  : ""}
              </dd>
            </div>

            <div>
              <dt>Room status</dt>
              <dd>
                {full.room?.status
                  ? String(full.room.status).replace(/_/g, " ")
                  : "–"}
              </dd>
            </div>

            <div>
              <dt>Category</dt>
              <dd>{categoryLabel(full.category)}</dd>
            </div>

            <div>
              <dt>Reported by</dt>
              <dd>
                {full.reportedBy?.name ?? "–"}
                {full.reportedByRole
                  ? ` (${full.reportedByRole})`
                  : ""}
              </dd>
            </div>

            <div>
              <dt>Reported on</dt>
              <dd>{dateTime(reportedTime(full))}</dd>
            </div>

            <div>
              <dt>Assigned to</dt>
              <dd>
                {actions?.mine
                  ? "You"
                  : full.assignedTo?.name ?? "Not assigned yet"}
              </dd>
            </div>

            <div>
              <dt>Estimated cost</dt>
              <dd>{money(full.estimatedCost)}</dd>
            </div>

            <div>
              <dt>Actual cost</dt>
              <dd>
                {full.status === "completed"
                  ? money(full.actualCost)
                  : "–"}
              </dd>
            </div>

            {full.startedAt && (
              <div>
                <dt>Time on site</dt>
                <dd>
                  {durationBetween(
                    full.startedAt,
                    full.completedAt ?? RENDER_TIMESTAMP
                  )}
                  {full.status === "in_progress" ? " so far" : ""}
                </dd>
              </div>
            )}
          </dl>

          <section className={styles.block}>
            <h3>What is wrong</h3>
            <p>{full.description}</p>
          </section>

          {full.notes && (
            <section className={styles.block}>
              <h3>Notes</h3>
              <p>{full.notes}</p>
            </section>
          )}

          {full.resolutionNotes && (
            <section className={styles.block} data-resolved="true">
              <h3>How it was fixed</h3>
              <p>{full.resolutionNotes}</p>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
