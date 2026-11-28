import { useState } from "react";
import toast from "react-hot-toast";

import { aiApi } from "../../api/aiApi";
import { getErrorMessage } from "../../api/axiosInstance";
import styles from "./AiReplyButton.module.css";

/* "Draft with AI" – asks Groq for a polite reply and hands the text to the form. */
export default function AiReplyButton({ feedbackId, onDraft, disabled = false }) {
  const [loading, setLoading] = useState(false);

  const draft = async () => {
    if (loading || disabled) return;
    setLoading(true);
    try {
      const response = await aiApi.suggestReply(feedbackId);
      if (response?.reply) {
        onDraft(response.reply);
        toast.success("AI draft ready. Please review it before sending.");
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button type="button" className={styles.btn} onClick={draft} disabled={loading || disabled} data-loading={loading}>
      <span className={styles.icon} aria-hidden="true">✦</span>
      {loading ? "Lumi is writing…" : "Draft with AI"}
    </button>
  );
}
