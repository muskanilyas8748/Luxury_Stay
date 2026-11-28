import { useState } from "react";
import { AlertTriangle, CheckCheck, DoorOpen, LoaderCircle, Sparkles } from "lucide-react";

import Modal from "../../components/common/Modal/Modal";

import { money, roomLabel } from "./maintenanceUtils";
import styles from "./CompleteJobModal.module.css";

const NOTES_MIN = 3;
const NOTES_MAX = 1000;

const ROOM_OPTIONS = [
  {
    value: "cleaning",
    title: "Send for cleaning",
    text: "Housekeeping gets a cleaning task before the room is sold again.",
    icon: Sparkles,
  },
  {
    value: "available",
    title: "Ready to use",
    text: "Nothing to clean. The room becomes available straight away.",
    icon: DoorOpen,
  },
];

export default function CompleteJobModal(props) {
  const [last, setLast] = useState(null);
  const [session, setSession] = useState(0);

  if (props.request && props.request !== last) {
    setLast(props.request);
    setSession((value) => value + 1);
  }

  return <CompleteForm key={session} {...props} request={last} open={Boolean(props.request)} />;
}

function CompleteForm({ request, open, saving, error, onClose, onSubmit }) {
  const [notes, setNotes] = useState("");
  const [cost, setCost] = useState(Number(request?.estimatedCost) > 0 ? String(request.estimatedCost) : "");
  const [roomAfter, setRoomAfter] = useState("cleaning");
  const [errors, setErrors] = useState({});

  const hasRoom = Boolean(request?.room);
  const trimmed = notes.trim();

  const submit = (event) => {
    event.preventDefault();
    if (saving || !request) return;

    const found = {};

    if (trimmed.length < NOTES_MIN) {
      found.notes = "Please describe what was wrong and what you fixed (at least 3 characters).";
    } else if (trimmed.length > NOTES_MAX) {
      found.notes = `Notes can be at most ${NOTES_MAX} characters.`;
    }

    if (cost !== "" && !(Number.isFinite(Number(cost)) && Number(cost) >= 0)) {
      found.cost = "Enter a valid amount, zero or more.";
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    onSubmit({
      resolutionNotes: trimmed,
      ...(cost !== "" ? { actualCost: Number(cost) } : {}),
      ...(hasRoom ? { roomStatusAfter: roomAfter } : {}),
    });
  };

  return (
    <Modal
      open={open}
      size="md"
      title="Mark as resolved"
      subtitle={request ? `${request.requestNumber} · ${roomLabel(request)}` : undefined}
      onClose={() => !saving && onClose?.()}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-pill" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="maintenance-complete-form" className="btn btn-primary btn-pill" disabled={saving || !request}>
            {saving ? <LoaderCircle size={16} className={styles.spin} /> : <CheckCheck size={16} />}
            Mark resolved
          </button>
        </>
      }
    >
      {request && (
        <form id="maintenance-complete-form" className={styles.form} onSubmit={submit} noValidate>
          {error && (
            <p className={styles.alert} role="alert">
              <AlertTriangle size={16} /> {error}
            </p>
          )}

          <p className={styles.job}>
            <strong>{request.title}</strong>
          </p>

          <label className={styles.field}>
            <span className={styles.label}>
              What was wrong and what did you fix?
              <em>required</em>
            </span>
            <textarea
              rows={5}
              value={notes}
              maxLength={NOTES_MAX + 200}
              placeholder="e.g. Compressor capacitor had failed. Replaced it and tested cooling for 10 minutes."
              aria-invalid={Boolean(errors.notes)}
              onChange={(event) => {
                setNotes(event.target.value);
                setErrors((prev) => ({ ...prev, notes: undefined }));
              }}
            />
            <span className={styles.meta}>
              {errors.notes ? <b role="alert">{errors.notes}</b> : <i>These notes are shared with the manager and reception.</i>}
              <small data-over={trimmed.length > NOTES_MAX}>{trimmed.length}/{NOTES_MAX}</small>
            </span>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Actual cost (PKR)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={cost}
              placeholder="0"
              aria-invalid={Boolean(errors.cost)}
              onChange={(event) => {
                setCost(event.target.value);
                setErrors((prev) => ({ ...prev, cost: undefined }));
              }}
            />
            <span className={styles.meta}>
              {errors.cost ? (
                <b role="alert">{errors.cost}</b>
              ) : (
                <i>
                  Parts and labour.{" "}
                  {Number(request.estimatedCost) > 0
                    ? `Leave empty to keep the estimate (${money(request.estimatedCost)}).`
                    : "Leave empty if there was no cost."}
                </i>
              )}
            </span>
          </label>

          {hasRoom ? (
            <fieldset className={styles.rooms}>
              <legend className={styles.label}>Room after the repair</legend>
              <div className={styles.options}>
                {ROOM_OPTIONS.map(({ value, title, text, icon: Icon }) => (
                  <label key={value} className={styles.option} data-checked={roomAfter === value}>
                    <input
                      type="radio"
                      name="roomStatusAfter"
                      value={value}
                      checked={roomAfter === value}
                      onChange={() => setRoomAfter(value)}
                    />
                    <span className={styles.optionIcon} aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </label>
                ))}
              </div>
              <p className={styles.hint}>If the room is occupied by a guest, its status is not changed.</p>
            </fieldset>
          ) : (
            <p className={styles.hint}>This request is for a public area, so no room status changes.</p>
          )}
        </form>
      )}
    </Modal>
  );
}
