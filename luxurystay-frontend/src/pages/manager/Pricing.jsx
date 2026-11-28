import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Send, TrendingUp } from "lucide-react";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { analyticsApi } from "../../api/managerApi";
import AreaChart from "../../components/charts/AreaChart";
import Button from "../../components/common/Button/Button";
import Modal from "../../components/common/Modal/Modal";
import { errorText, formatDate, idOf, money, statusTone, titleCase, usePermissions } from "./managerHelpers";
import { Badge, EmptyState, ErrorState, Field, FormBanner, FormGrid, Page, PageHeader, Panel, SelectBox, StatCard, StatGrid } from "./managerUi";
import styles from "./Pricing.module.css";

const HORIZONS = [
  { value: "7", label: "Next 7 days" },
  { value: "14", label: "Next 14 days" },
  { value: "30", label: "Next 30 days" },
];

function SuggestModal({ insight, onClose, onSaved }) {
  const [price, setPrice] = useState(String(insight.recommendation?.suggestedPrice ?? insight.currentBasePrice));
  const [reason, setReason] = useState(insight.recommendation?.reason ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0) return setFormError("Suggested price must be greater than zero.");
    if (reason.trim().length < 5 || reason.length > 500) return setFormError("Please give a reason of 5 to 500 characters.");

    setSaving(true);
    try {
      const result = await analyticsApi.suggest({ roomType: insight.roomType, suggestedPrice: value, reason: reason.trim() });
      toast.success(result.message || "Rate suggestion sent to the admin.");
      onSaved();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      size="md"
      title={`Suggest a rate · ${insight.name}`}
      subtitle={`Current base price ${money(insight.currentBasePrice)} per night`}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="rate-form" loading={saving} leftIcon={<Send size={16} />}>
            Send to admin
          </Button>
        </>
      }
    >
      <FormGrid id="rate-form" onSubmit={submit}>
        <FormBanner>{formError}</FormBanner>
        <Field label="Suggested price per night (PKR)" type="number" required min={1} span="full" value={price} onChange={setPrice} />
        <Field label="Reason" type="textarea" required span="full" rows={4} maxLength={500} value={reason} onChange={setReason} hint="Explain why the rate should change (5–500 characters). The admin approves or rejects it." />
      </FormGrid>
    </Modal>
  );
}

export default function Pricing() {
  const { can } = usePermissions();
  const [days, setDays] = useState("14");
  const forecast = useFetch(() => analyticsApi.forecast({ days }), [days]);
  const insights = useFetch(() => analyticsApi.pricingInsights({ days }), [days]);
  const suggestions = useFetch(() => analyticsApi.suggestions(), []);
  const [target, setTarget] = useState(null);

  const list = insights.data?.insights ?? [];
  const history = suggestions.data?.suggestions ?? [];
  const pendingCount = history.filter((item) => item.status === "pending").length;

  return (
    <Page>
      <PageHeader
        eyebrow="Revenue"
        title="Rate"
        accent="suggestions"
        subtitle="Use the demand forecast to see where rates could move, then send a suggestion to the administrator, who makes the final decision."
        actions={<SelectBox label="Horizon" value={days} onChange={setDays} options={HORIZONS} />}
      />

      <StatGrid>
        <StatCard index={0} icon={TrendingUp} label="Expected occupancy" value={forecast.data ? `${forecast.data.averageExpectedOccupancy}%` : "–"} hint={`Average, next ${days} days`} />
        <StatCard index={1} icon={TrendingUp} label="Demand trend" value={forecast.data ? `×${forecast.data.trendFactor}` : "–"} tone="info" hint="Compared with recent weeks" />
        <StatCard index={2} icon={Send} label="Suggestions pending" value={suggestions.data ? pendingCount : "–"} tone={pendingCount ? "warn" : "ok"} hint="Waiting for the admin" />
      </StatGrid>

      {forecast.error && !forecast.data ? (
        <ErrorState message={errorText(forecast.error)} onRetry={() => forecast.refetch()} />
      ) : (
        forecast.data?.forecast?.length > 0 && (
          <AreaChart
            title="Expected occupancy"
            subtitle={`Forecast for the next ${days} days`}
            data={forecast.data.forecast.map((day) => ({ label: String(day.date).slice(5, 10), value: Number.parseFloat(day.expectedOccupancy) || 0 }))}
            formatValue={(n) => `${n}%`}
            formatTick={(n) => `${n}%`}
          />
        )
      )}

      <Panel title="Recommendation by room type" subtitle="Based on expected occupancy">
        {insights.error && !insights.data ? (
          <ErrorState message={errorText(insights.error)} onRetry={() => insights.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title={insights.loading ? "Calculating…" : "No room types yet"} text="Insights appear once room types and rooms exist." icon={TrendingUp} />
        ) : (
          <div className={styles.cards}>
            {list.map((item, index) => {
              const change = item.recommendation?.changePercent ?? 0;
              const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : ArrowRight;
              return (
                <article key={item.roomType} className={styles.card} data-dir={change > 0 ? "up" : change < 0 ? "down" : "same"} style={{ "--i": index }}>
                  <header>
                    <h3>{item.name}</h3>
                    <span className={styles.change}>
                      <Icon size={15} /> {change > 0 ? "+" : ""}
                      {change}%
                    </span>
                  </header>
                  <dl>
                    <div>
                      <dt>Rooms</dt>
                      <dd>{item.totalRooms}</dd>
                    </div>
                    <div>
                      <dt>Expected occupancy</dt>
                      <dd>{item.expectedOccupancy}%</dd>
                    </div>
                    <div>
                      <dt>Current price</dt>
                      <dd>{money(item.currentBasePrice)}</dd>
                    </div>
                    <div>
                      <dt>Suggested price</dt>
                      <dd className={styles.suggested}>{money(item.recommendation?.suggestedPrice)}</dd>
                    </div>
                  </dl>
                  <p>{item.recommendation?.reason}</p>
                  {can("rates.suggest") && (
                    <Button size="sm" variant="secondary" leftIcon={<Send size={15} />} onClick={() => setTarget(item)}>
                      Suggest this rate
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel title="Suggestion history" subtitle="Latest 200 suggestions">
        {suggestions.error && !suggestions.data ? (
          <ErrorState message={errorText(suggestions.error)} onRetry={() => suggestions.refetch()} />
        ) : history.length === 0 ? (
          <EmptyState title={suggestions.loading ? "Loading…" : "No suggestions yet"} text="Rate suggestions you send will be tracked here." />
        ) : (
          <ul className={styles.history}>
            {history.map((item) => (
              <li key={idOf(item)}>
                <div>
                  <strong>{item.roomType?.name ?? "Room type"}</strong>
                  <small>
                    {money(item.currentPrice)} → {money(item.suggestedPrice)} · {item.suggestedBy?.name ?? "Staff"} · {formatDate(item.createdAt)}
                  </small>
                  <p>{item.reason}</p>
                  {item.reviewNote && <p className={styles.note}>Admin: {item.reviewNote}</p>}
                </div>
                <Badge tone={statusTone(item.status)}>{titleCase(item.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {target && (
        <SuggestModal
          insight={target}
          onClose={() => setTarget(null)}
          onSaved={() => {
            setTarget(null);
            suggestions.refetch();
          }}
        />
      )}
    </Page>
  );
}
