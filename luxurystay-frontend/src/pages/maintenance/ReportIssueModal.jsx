import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, LoaderCircle, Plus } from "lucide-react";

import Modal from "../../components/common/Modal/Modal";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { createMaintenanceRequest, getRoomsForReport } from "../../api/maintenanceApi";
import { useAuth } from "../../hooks/useAuth";
import TriagePanel from "../../components/ai/TriagePanel";

import {
  CATEGORIES,
  PRIORITIES,
  categoryLabel,
  idOf,
  priorityLabel,
} from "./maintenanceUtils";
import styles from "./ReportIssueModal.module.css";

const EMPTY = {
  room: "",
  title: "",
  category: "other",
  priority: "medium",
  estimatedCost: "",
  description: "",
  notes: "",
};

export default function ReportIssueModal(props) {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(Boolean(props.open));

  if (Boolean(props.open) !== wasOpen) {
    setWasOpen(Boolean(props.open));
    if (props.open) setSession((value) => value + 1);
  }

  return <ReportForm key={session} {...props} />;
}

function ReportForm({ open, onClose, onCreated }) {
  const rooms = useFetch(() => (open ? getRoomsForReport() : Promise.resolve(null)), [open]);

  const { user } = useAuth();
  const canAssign = ["admin", "manager", "receptionist"].includes(user?.role);

  const [form, setForm] = useState(EMPTY);
  const [triaged, setTriaged] = useState(false);
  const [autoAssign, setAutoAssign] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const roomOptions = useMemo(
    () =>
      (rooms.data ?? [])
        .filter((room) => room?.isActive !== false)
        .sort((a, b) => String(a.roomNumber).localeCompare(String(b.roomNumber), undefined, { numeric: true }))
        .map((room) => ({
          value: idOf(room),
          label: `Room ${room.roomNumber}${room.floor !== undefined && room.floor !== null ? ` · Floor ${room.floor}` : ""}`,
        })),
    [rooms.data]
  );

  const setField = (name) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
    setFormError("");
  };

  const close = () => {
    if (!saving) onClose?.();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const title = form.title.trim();
    const description = form.description.trim();
    const found = {};

    if (title.length < 2 || title.length > 100) found.title = "Title must contain 2 to 100 characters.";
    if (!description) found.description = "Please describe the problem.";
    if (form.estimatedCost !== "" && !(Number.isFinite(Number(form.estimatedCost)) && Number(form.estimatedCost) >= 0)) {
      found.estimatedCost = "Enter a valid amount, zero or more.";
    }

    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setFormError("");

    try {
      const response = await createMaintenanceRequest({
        ...(form.room ? { room: form.room } : {}),
        title,
        description,
        category: form.category,
        priority: form.priority,
        ...(form.estimatedCost !== "" ? { estimatedCost: Number(form.estimatedCost) } : {}),
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        ...(triaged ? { autoTriage: true } : {}),
        ...(canAssign && autoAssign ? { autoAssign: true } : {}),
      });

      toast.success(response?.message || "Maintenance request created.");
      await onCreated?.();
      onClose?.();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(open)}
      size="lg"
      title="Report an issue"
      subtitle="Managers, reception and the maintenance team are notified. Urgent issues alert everyone."
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-pill" onClick={close} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="maintenance-report-form" className="btn btn-primary btn-pill" disabled={saving}>
            {saving ? <LoaderCircle size={16} className={styles.spin} /> : <Plus size={16} />}
            Submit request
          </button>
        </>
      }
    >
      <form id="maintenance-report-form" className={styles.form} onSubmit={submit} noValidate>
        {formError && (
          <p className={styles.alert} role="alert">
            <AlertTriangle size={16} /> {formError}
          </p>
        )}

        <label className={styles.field} data-span="full">
          <span className={styles.label}>Where is it?</span>
          <select value={form.room} onChange={setField("room")}>
            <option value="">{rooms.loading ? "Loading rooms…" : "Public area (not a specific room)"}</option>
            {roomOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          {rooms.error && <span className={styles.hint}>Rooms could not be loaded. You can still report a public-area issue.</span>}
        </label>

        <label className={styles.field} data-span="full">
          <span className={styles.label}>Issue title <em>required</em></span>
          <input
            type="text"
            value={form.title}
            maxLength={100}
            placeholder="e.g. Air conditioner not cooling"
            aria-invalid={Boolean(errors.title)}
            onChange={setField("title")}
          />
          {errors.title && <span className={styles.error} role="alert">{errors.title}</span>}
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Category</span>
          <select value={form.category} onChange={setField("category")}>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>{categoryLabel(value)}</option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Estimated cost (PKR)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={form.estimatedCost}
            placeholder="0"
            aria-invalid={Boolean(errors.estimatedCost)}
            onChange={setField("estimatedCost")}
          />
          {errors.estimatedCost && <span className={styles.error} role="alert">{errors.estimatedCost}</span>}
        </label>

        <fieldset className={styles.field} data-span="full">
          <legend className={styles.label}>How urgent is it?</legend>
          <div className={styles.priorities}>
            {PRIORITIES.map((value) => (
              <label key={value} className={styles.priority} data-priority={value} data-checked={form.priority === value}>
                <input
                  type="radio"
                  name="priority"
                  value={value}
                  checked={form.priority === value}
                  onChange={setField("priority")}
                />
                {priorityLabel(value)}
              </label>
            ))}
          </div>
        </fieldset>

        <label className={styles.field} data-span="full">
          <span className={styles.label}>What is wrong? <em>required</em></span>
          <textarea
            rows={4}
            value={form.description}
            placeholder="Describe the problem and anything the team should bring."
            aria-invalid={Boolean(errors.description)}
            onChange={setField("description")}
          />
          {errors.description && <span className={styles.error} role="alert">{errors.description}</span>}
        </label>

        <TriagePanel
          description={form.description}
          room={form.room}
          showAutoAssign={canAssign}
          autoAssign={autoAssign}
          onAutoAssignChange={setAutoAssign}
          onApply={(fields) => {
            setTriaged(true);
            setErrors({});
            setForm((prev) => ({
              ...prev,
              title: prev.title.trim() ? prev.title : fields.title,
              category: fields.category,
              priority: fields.priority,
              estimatedCost: prev.estimatedCost === "" ? fields.estimatedCost : prev.estimatedCost,
            }));
          }}
        />

        <label className={styles.field} data-span="full">
          <span className={styles.label}>Extra notes</span>
          <textarea
            rows={2}
            value={form.notes}
            placeholder="Optional: access instructions, guest in room, spare parts needed…"
            onChange={setField("notes")}
          />
        </label>
      </form>
    </Modal>
  );
}
