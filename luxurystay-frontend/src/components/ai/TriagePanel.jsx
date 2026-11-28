import { useState } from "react";

import { aiApi } from "../../api/aiApi";
import { getErrorMessage } from "../../api/axiosInstance";
import styles from "./TriagePanel.module.css";

const CATEGORY_LABELS = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  air_conditioning: "Air conditioning",
  furniture: "Furniture",
  appliance: "Appliance",
  internet: "Internet",
  other: "Other",
};

const PRIORITY_LABELS = { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" };

/*
  "Smart triage" helper for maintenance forms.
  Reads the description, asks the Groq dispatcher and calls onApply with
  { title, category, priority, estimatedCost } so the form fills itself in.
*/
export default function TriagePanel({
  description,
  room,
  onApply,
  onResult,
  showAutoAssign = false,
  autoAssign = false,
  onAutoAssignChange,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [analysedText, setAnalysedText] = useState("");

  const text = String(description || "").trim();
  const canRun = text.length >= 3 && !loading;

  // A changed description makes the previous analysis stale.
  const stale = Boolean(result) && analysedText !== text;

  const run = async () => {
    if (!canRun) return;
    setLoading(true);
    setError("");

    try {
      const response = await aiApi.triage({ description: text, room });
      const triage = response?.triage;
      setAnalysedText(text);
      setResult(triage || null);

      if (triage) {
        onApply?.({
          title: triage.title,
          category: triage.category,
          priority: triage.priority,
          estimatedCost: triage.estimatedCost ? String(triage.estimatedCost) : "",
        });
        onResult?.(triage);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const confidence = Math.round((result?.confidence || 0) * 100);

  return (
    <div className={styles.panel} data-loading={loading} data-risk={Boolean(result?.safetyRisk)}>
      <div className={styles.head}>
        <span className={styles.badge} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2zM19 15l.9 2.6L22.5 18.5l-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z" />
          </svg>
        </span>
        <div>
          <strong>Smart triage</strong>
          <small>AI reads the problem and fills in title, category and priority.</small>
        </div>
        <button type="button" className={styles.run} onClick={run} disabled={!canRun}>
          {loading ? <span className={styles.spinner} /> : null}
          {loading ? "Analysing…" : result ? "Re-analyse" : "Analyse with AI"}
        </button>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {!result && !error && text.length < 3 && (
        <p className={styles.hint}>Describe the problem below, then tap “Analyse with AI”.</p>
      )}

      {result && (
        <div className={styles.result} data-stale={stale}>
          {result.safetyRisk && (
            <p className={styles.risk} role="alert">
              ⚠ Safety risk detected. This request is marked urgent and the team is alerted immediately.
            </p>
          )}

          <div className={styles.tags}>
            <span className={styles.tag} data-priority={result.priority}>
              {PRIORITY_LABELS[result.priority] || result.priority}
            </span>
            <span className={styles.tag}>{CATEGORY_LABELS[result.category] || result.category}</span>
            <span className={styles.tag}>~{result.estimatedHours}h repair</span>
            {result.estimatedCost > 0 && (
              <span className={styles.tag}>≈ PKR {Number(result.estimatedCost).toLocaleString()}</span>
            )}
            {result.source === "rules" && <span className={styles.tag} data-muted="true">Rule-based</span>}
          </div>

          {result.reasoning && <p className={styles.reason}>{result.reasoning}</p>}

          {result.skills?.length > 0 && (
            <p className={styles.skills}>
              Needs: <b>{result.skills.join(", ")}</b>
            </p>
          )}

          <div className={styles.meter} aria-label={`Confidence ${confidence}%`}>
            <span>Confidence</span>
            <div>
              <i style={{ width: `${confidence}%` }} />
            </div>
            <b>{confidence}%</b>
          </div>

          {stale && <p className={styles.stale}>The description changed. Re-analyse to refresh.</p>}
        </div>
      )}

      {showAutoAssign && (
        <label className={styles.auto}>
          <input type="checkbox" checked={autoAssign} onChange={(e) => onAutoAssignChange?.(e.target.checked)} />
          <span>Auto-assign to the least busy technician</span>
        </label>
      )}
    </div>
  );
}
