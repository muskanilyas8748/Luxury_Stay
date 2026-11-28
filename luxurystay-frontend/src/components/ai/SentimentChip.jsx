import styles from "./SentimentChip.module.css";

const META = {
  positive: { label: "Positive", face: "M8 14s1.5 2 4 2 4-2 4-2" },
  neutral: { label: "Neutral", face: "M8 15h8" },
  negative: { label: "Negative", face: "M8 16s1.5-2 4-2 4 2 4 2" },
  mixed: { label: "Mixed", face: "M8 15c1.5-1.5 2.5 1.5 4 0s2.5 1.5 4 0" },
};

export const topicLabel = (topic) =>
  String(topic || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

/* Small AI badge for a feedback card: sentiment + topics (+ urgent flag). */
export default function SentimentChip({ ai, showTopics = true, compact = false }) {
  if (!ai?.sentiment) return null;
  const meta = META[ai.sentiment] || META.neutral;

  return (
    <span className={styles.wrap} data-compact={compact}>
      <span className={styles.chip} data-sentiment={ai.sentiment} title={ai.summary || meta.label}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M9 9.5v.01M15 9.5v.01" />
          <path d={meta.face} />
        </svg>
        AI · {meta.label}
      </span>

      {ai.urgent && <span className={styles.urgent}>Urgent</span>}

      {showTopics &&
        (ai.topics || []).map((topic) => (
          <span key={topic} className={styles.topic}>
            {topicLabel(topic)}
          </span>
        ))}
    </span>
  );
}
