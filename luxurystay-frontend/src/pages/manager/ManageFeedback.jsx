import { useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, MessageSquareReply, Star, ThumbsUp, XCircle } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, feedbackApi, managerApi } from "../../api/managerApi";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { filterOptions, formatDate, idOf, statusTone, titleCase, useListQuery, usePermissions } from "./managerHelpers";
import {
  Badge,
  Chips,
  DataTable,
  DetailList,
  Field,
  FormBanner,
  FormGrid,
  IconButton,
  Page,
  PageHeader,
  Panel,
  Person,
  SelectBox,
  StatCard,
  StatGrid,
  Stars,
  Toolbar,
} from "./managerUi";
import SentimentChip from "../../components/ai/SentimentChip";
import AiReplyButton from "../../components/ai/AiReplyButton";
import styles from "./ManageFeedback.module.css";

const LIMIT = 10;
const TABS = [
  { value: "all", label: "All feedback" },
  { value: "complaints", label: "Complaints" },
];
const STATUS_OPTIONS = filterOptions("All", FEEDBACK_STATUSES);
const CATEGORY_OPTIONS = filterOptions("All categories", FEEDBACK_CATEGORIES);
const RATING_OPTIONS = [{ value: "all", label: "Any rating" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? "s" : ""}` }))];
const REPLY_OPTIONS = [
  { value: "true", label: "Needs a reply" },
  { value: "all", label: "All complaints" },
];
const STAR_ROWS = [
  ["fiveStar", 5],
  ["fourStar", 4],
  ["threeStar", 3],
  ["twoStar", 2],
  ["oneStar", 1],
];

function ReplyModal({ item, canManage, onClose, onDone }) {
  const [reply, setReply] = useState(item.response ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    if (!reply.trim()) return setFormError("Please write a reply.");
    if (reply.trim().length > 1000) return setFormError("A reply cannot exceed 1000 characters.");
    setSaving(true);
    try {
      const result = await feedbackApi.respond(idOf(item), reply.trim());
      toast.success(result.message || "Reply saved.");
      onDone();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title="Guest feedback"
      subtitle={`${item.guest?.name ?? "Guest"} · ${formatDate(item.createdAt)}`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Close
          </Button>
          {canManage && (
            <Button type="submit" form="reply-form" loading={saving} leftIcon={<MessageSquareReply size={16} />}>
              {item.response ? "Update reply" : "Send reply"}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.quote}>
        <Stars value={item.rating} size={18} />
        {item.title && <h3>{item.title}</h3>}
        <p>{item.comment}</p>
        {item.ai?.sentiment && (
          <div style={{ marginTop: 10 }}>
            <SentimentChip ai={item.ai} />
          </div>
        )}
      </div>

      <DetailList
        rows={[
          ["Category", titleCase(item.category)],
          ["Status", <Badge key="s" tone={statusTone(item.status)}>{titleCase(item.status)}</Badge>],
          ["Guest email", item.guest?.email],
          ["Reservation", item.reservation?.reservationNumber],
          ["Replied by", item.respondedBy?.name],
          ["Replied on", item.respondedAt ? formatDate(item.respondedAt, true) : "–"],
        ]}
      />

      {canManage && (
        <FormGrid id="reply-form" onSubmit={submit}>
          <FormBanner>{formError}</FormBanner>
          <AiReplyButton feedbackId={idOf(item)} disabled={saving} onDraft={setReply} />
          <Field label="Your reply" type="textarea" span="full" rows={4} maxLength={1000} value={reply} onChange={setReply} placeholder="Thank the guest, apologise and explain what you are doing about it…" hint={`${reply.length}/1000`} />
        </FormGrid>
      )}
    </Modal>
  );
}

export default function ManageFeedback() {
  const { can } = usePermissions();
  const canManage = can("feedback.manage");
  const query = useListQuery({ tab: "all", status: "all", category: "all", rating: "all", reply: "true" });
  const { tab, status, category, rating, reply } = query.filters;
  const complaints = tab === "complaints";

  const stats = useFetch(() => feedbackApi.stats(), []);
  const { data, loading, error, refetch } = useFetch(
    () =>
      complaints
        ? managerApi.complaints({ page: query.page, limit: LIMIT, unanswered: reply === "true" ? "true" : "", status })
        : feedbackApi.list({ page: query.page, limit: LIMIT, status, category, rating }),
    [tab, query.page, status, category, rating, reply]
  );
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState("");

  const rows = (complaints ? data?.complaints : data?.feedbacks) ?? [];
  const total = complaints ? (data?.totalComplaints ?? 0) : (data?.totalFeedbacks ?? 0);
  const s = stats.data?.statistics;

  const setStatus = async (item, next) => {
    setBusy(`${idOf(item)}:${next}`);
    try {
      const result = await feedbackApi.setStatus(idOf(item), next);
      toast.success(result.message || `Feedback ${next}.`);
      refetch();
      stats.refetch();
    } catch (error_) {
      toast.error(getErrorMessage(error_));
    } finally {
      setBusy("");
    }
  };

  const done = () => {
    setTarget(null);
    refetch();
  };

  const columns = [
    { key: "guest", label: "Guest", render: (f) => <Person name={f.guest?.name ?? "Guest"} sub={formatDate(f.createdAt)} /> },
    { key: "rating", label: "Rating", render: (f) => <Stars value={f.rating} /> },
    {
      key: "comment",
      label: "Feedback",
      render: (f) => (
        <div className={styles.comment}>
          <strong>{f.title || titleCase(f.category)}</strong>
          <small>{f.comment}</small>
        </div>
      ),
    },
    { key: "category", label: "Category", render: (f) => titleCase(f.category) },
    { key: "ai", label: "AI mood", render: (f) => (f.ai?.sentiment ? <SentimentChip ai={f.ai} showTopics={false} compact /> : <span style={{ opacity: 0.5 }}>–</span>) },
    { key: "reply", label: "Reply", render: (f) => (f.response ? <Badge tone="ok">Replied</Badge> : <Badge tone="warn">No reply</Badge>) },
    { key: "status", label: "Status", render: (f) => <Badge tone={statusTone(f.status)}>{titleCase(f.status)}</Badge> },
  ];

  return (
    <Page>
      <PageHeader
        eyebrow="Guest voice"
        title="Guest"
        accent="feedback"
        subtitle="Approve reviews before they appear on the website, and answer unhappy guests quickly."
      />

      <StatGrid>
        <StatCard index={0} icon={Star} label="Average rating" value={s ? `${s.averageRating} / 5` : "–"} hint="Approved reviews" />
        <StatCard index={1} icon={ThumbsUp} label="Approved reviews" value={s ? s.totalReviews : "–"} tone="ok" />
        <article className={styles.dist} aria-label="Rating distribution">
          {STAR_ROWS.map(([key, stars]) => (
            <div key={key}>
              <span>{stars}★</span>
              <i>
                <b style={{ "--w": `${s?.totalReviews ? ((s[key] ?? 0) / s.totalReviews) * 100 : 0}%` }} />
              </i>
              <em>{s?.[key] ?? 0}</em>
            </div>
          ))}
        </article>
      </StatGrid>

      <Panel flush>
        <Toolbar>
          <Chips label="View" options={TABS} value={tab} onChange={query.setFilter("tab")} />
          {complaints ? (
            <Chips label="Reply" options={REPLY_OPTIONS} value={reply} onChange={query.setFilter("reply")} />
          ) : (
            <>
              <SelectBox label="Category" value={category} onChange={query.setFilter("category")} options={CATEGORY_OPTIONS} />
              <SelectBox label="Rating" value={rating} onChange={query.setFilter("rating")} options={RATING_OPTIONS} />
            </>
          )}
          <Chips label="Status" options={STATUS_OPTIONS} value={status} onChange={query.setFilter("status")} />
        </Toolbar>

        <DataTable
          key={tab}
          columns={columns}
          rows={rows}
          loading={loading}
          error={error}
          hasData={Boolean(complaints ? data?.complaints : data?.feedbacks)}
          onRetry={() => refetch()}
          page={query.page}
          pages={data?.totalPages ?? 1}
          total={total}
          limit={LIMIT}
          onPage={query.setPage}
          emptyTitle={complaints ? "No complaints" : "No feedback yet"}
          emptyText={complaints ? "Reviews of 2 stars or less show up here." : "Guest reviews will appear here after check-out."}
          actions={(f) => (
            <>
              <IconButton icon={MessageSquareReply} label={f.response ? "View / edit reply" : "Reply"} onClick={() => setTarget(f)} />
              {canManage && f.status !== "approved" && <IconButton icon={CheckCircle2} tone="ok" label="Approve" disabled={busy === `${idOf(f)}:approved`} onClick={() => setStatus(f, "approved")} />}
              {canManage && f.status !== "rejected" && <IconButton icon={XCircle} tone="danger" label="Reject" disabled={busy === `${idOf(f)}:rejected`} onClick={() => setStatus(f, "rejected")} />}
            </>
          )}
        />
      </Panel>

      {target && <ReplyModal key={idOf(target)} item={target} canManage={canManage} onClose={() => setTarget(null)} onDone={done} />}
    </Page>
  );
}
