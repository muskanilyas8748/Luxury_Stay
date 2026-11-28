import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BedDouble,
  CalendarCheck,
  Check,
  Coins,
  Copy,
  Crown,
  Gem,
  Gift,
  Medal,
  Sparkles,
  Ticket,
  Wallet,
} from "lucide-react";

import Masthead from "../../components/common/Masthead/Masthead";
import Button from "../../components/common/Button/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog/ConfirmDialog";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../api/axiosInstance";
import { perksApi } from "../../api/extrasApi";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { EmptyState, ErrorState, Page, Panel, Pill, SkeletonRows, Stat, StatGrid, useCountUp } from "./ExtrasKit";
import styles from "./Rewards.module.css";

const TIER_ICON = { silver: Medal, gold: Crown, platinum: Gem };

const HOW_IT_WORKS = [
  { icon: BedDouble, title: "Stay with us", text: "Book a room and pay for your stay as usual." },
  { icon: Coins, title: "Earn points", text: "Every PKR 100 you pay earns you 1 point, automatically." },
  { icon: Gift, title: "Get a voucher", text: "Swap your points for a voucher in the Redeem section below." },
  { icon: CalendarCheck, title: "Save on your next stay", text: "Paste the voucher code in the promo field when you book." },
];

function ProgressRing({ percent, children }) {
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={styles.ring}>
      <svg viewBox="0 0 150 150" aria-hidden="true">
        <defs>
          <linearGradient id="ringGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4e8de" />
            <stop offset="100%" stopColor="#8e6440" />
          </linearGradient>
        </defs>
        <circle cx="75" cy="75" r={radius} className={styles.track} />
        <circle
          cx="75" cy="75" r={radius}
          className={styles.arc}
          style={{ "--c": circumference, "--o": circumference * (1 - percent / 100) }}
          strokeDasharray={circumference}
        />
      </svg>
      <div>{children}</div>
    </div>
  );
}

function CopyCode({ code }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      toast.error("Could not copy. Please select the code manually.");
    }
  };
  return (
    <button
      type="button"
      className={styles.code}
      data-done={done}
      onClick={copy}
      aria-label={`Copy code ${code}`}
    >
      <code>{code}</code>
      {done ? <Check size={15} /> : <Copy size={15} />}
      <span className={styles.codeLabel}>{done ? "Copied" : "Copy"}</span>
    </button>
  );
}

export default function GuestRewards() {
  const { data, loading, error, refetch } = useFetch(() => perksApi.rewards(), []);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const summary = data?.summary;
  const redemptions = data?.redemptions ?? [];
  const balance = useCountUp(summary?.balance ?? 0, 1200);

  const redeem = async () => {
    setBusy(true);
    try {
      const res = await perksApi.redeem(pending.id);
      toast.success(`Voucher ${res.redemption.couponCode} created! Find it under My vouchers.`);
      setPending(null);
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  const TierIcon = TIER_ICON[summary?.tier?.key] || Medal;

  return (
    <Page>
      <Masthead
        title="Loyalty"
        accent="rewards"
        icon={Gift}
        subtitle="Every stay you pay for earns points. Collect them, climb the tiers and turn them into vouchers for your next booking."
      />

      {loading && !data ? (
        <SkeletonRows rows={5} />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <>
          <section className={styles.hero} data-tier={summary.tier.key}>
            <ProgressRing percent={summary.progress}>
              <TierIcon size={30} strokeWidth={1.3} />
              <strong>{summary.tier.label}</strong>
              <small>{summary.nextTier ? `${summary.progress}% to ${summary.nextTier.label}` : "Top tier"}</small>
            </ProgressRing>

            <div className={styles.heroCopy}>
              <p>Your balance</p>
              <h2>{balance.toLocaleString("en-US")} <span>points</span></h2>
              <span className={styles.balanceNote}>These are the points you can spend on vouchers below.</span>
              <span className={styles.next}>
                {summary.nextTier
                  ? `${summary.nextTier.pointsNeeded.toLocaleString("en-US")} more lifetime points to reach ${summary.nextTier.label}.`
                  : "You have reached our highest tier. Thank you for your loyalty!"}
              </span>
              <ul className={styles.perks} aria-label={`${summary.tier.label} tier perks`}>
                {summary.tier.perks.map((perk) => (
                  <li key={perk}><Sparkles size={14} /> {perk}</li>
                ))}
              </ul>
            </div>
          </section>

          <Panel title="How it works" subtitle="Four simple steps from your stay to your savings">
            <ol className={styles.steps}>
              {HOW_IT_WORKS.map((step, index) => {
                const StepIcon = step.icon;
                return (
                  <li key={step.title}>
                    <span className={styles.stepNo} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <div className={styles.stepIcon}><StepIcon size={24} strokeWidth={1.4} /></div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </li>
                );
              })}
            </ol>
          </Panel>

          <StatGrid>
            <Stat icon={Wallet} label="Lifetime points" value={summary.lifetime} index={0} hint="Decides your tier. Never goes down" />
            <Stat icon={Ticket} label="Points spent" value={summary.spent} tone="info" index={1} hint="Used to get vouchers" />
            <Stat icon={Check} label="Paid stays" value={summary.paidStays} tone="ok" index={2} hint="Stays that earned points" />
            <Stat icon={Gem} label="Total paid" value={formatCurrency(summary.totalPaid)} tone="warn" index={3} hint="1 point per PKR 100" />
          </StatGrid>

          <Panel
            title="Redeem points"
            subtitle={`Pick a voucher and tap Redeem. Your code appears in My vouchers. Valid for 60 days, and your ${summary.tier.label} tier sets the value shown.`}
          >
            <div className={styles.rewards}>
              {summary.rewards.map((reward, index) => (
                <article key={reward.id} className={styles.reward} data-ok={reward.affordable} style={{ "--i": index }}>
                  <Gift size={26} strokeWidth={1.3} />
                  <h3>{formatCurrency(reward.value)}</h3>
                  <p>off your next stay</p>
                  <b>{reward.cost.toLocaleString("en-US")} pts</b>
                  <Button size="sm" disabled={!reward.affordable} onClick={() => setPending(reward)}>
                    {reward.affordable ? "Redeem" : `${(reward.cost - summary.balance).toLocaleString("en-US")} pts to go`}
                  </Button>
                </article>
              ))}
            </div>
          </Panel>

          <div className={styles.cols}>
            <Panel title="Membership tiers" subtitle="Your tier rises with lifetime points. Higher tiers make vouchers worth more.">
              <ol className={styles.tiers}>
                {summary.tiers.map((tier) => {
                  const Icon = TIER_ICON[tier.key] || Medal;
                  const reached = summary.lifetime >= tier.minPoints;
                  return (
                    <li key={tier.key} data-reached={reached} data-current={tier.key === summary.tier.key}>
                      <span><Icon size={20} strokeWidth={1.4} /></span>
                      <div>
                        <strong>{tier.label}</strong>
                        <small>{tier.minPoints === 0 ? "Starting tier" : `${tier.minPoints.toLocaleString("en-US")} points`}{tier.voucherBonus ? ` · +${Math.round(tier.voucherBonus * 100)}% vouchers` : ""}</small>
                      </div>
                      {tier.key === summary.tier.key && <Pill tone="ok">You are here</Pill>}
                    </li>
                  );
                })}
              </ol>
            </Panel>

            <Panel title="My vouchers" subtitle="Copy a code, then paste it in the promo field when you book">
              {redemptions.length === 0 ? (
                <EmptyState
                  icon={Ticket}
                  title="No vouchers yet"
                  text="Redeem points above and your voucher code appears here, ready to copy."
                  action={<Link to="/guest/book"><Button size="sm" variant="secondary">Book a room</Button></Link>}
                />
              ) : (
                <ul className={styles.history}>
                  {redemptions.map((r) => (
                    <li key={r._id} data-expired={r.expired}>
                      <div>
                        <strong>{formatCurrency(r.voucherValue)} voucher</strong>
                        <small>{r.points} pts · {r.expired ? "Expired" : "Valid until"} {formatDate(r.expiresAt)}</small>
                      </div>
                      {r.expired ? <Pill tone="muted">Expired</Pill> : <CopyCode code={r.couponCode} />}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        variant="info"
        title="Redeem this reward?"
        message={pending ? `${pending.cost.toLocaleString("en-US")} points will be exchanged for a ${formatCurrency(pending.value)} voucher.` : ""}
        confirmText="Redeem"
        loading={busy}
        onConfirm={redeem}
        onCancel={() => setPending(null)}
      />
    </Page>
  );
}