/*
|--------------------------------------------------------------------------
| LOYALTY RULES
|--------------------------------------------------------------------------
| Pure helpers (no database) so the maths is easy to test.
|
|   * 1 point for every PKR 100 the guest has fully paid on invoices.
|   * Tier is decided by LIFETIME points earned (spending points on rewards
|     never lowers a guest's tier).
|   * Higher tiers get a bigger voucher for the same number of points.
*/

const PKR_PER_POINT = 100;

const TIERS = [
  {
    key: "silver",
    label: "Silver",
    minPoints: 0,
    voucherBonus: 0,
    perks: ["Earn 1 point per PKR 100 paid", "Redeem points for vouchers"]
  },
  {
    key: "gold",
    label: "Gold",
    minPoints: 1500,
    voucherBonus: 0.1,
    perks: ["Everything in Silver", "+10% value on every voucher", "Priority service requests"]
  },
  {
    key: "platinum",
    label: "Platinum",
    minPoints: 5000,
    voucherBonus: 0.25,
    perks: ["Everything in Gold", "+25% value on every voucher", "Complimentary late check-out on request"]
  }
];

const REWARDS = [
  { id: "voucher-500", cost: 500, baseValue: 500, title: "PKR 500 stay voucher" },
  { id: "voucher-1000", cost: 1000, baseValue: 1000, title: "PKR 1,000 stay voucher" },
  { id: "voucher-2500", cost: 2500, baseValue: 2500, title: "PKR 2,500 stay voucher" }
];

const pointsFromAmount = (amount) =>
  Math.max(0, Math.floor((Number(amount) || 0) / PKR_PER_POINT));

const tierForPoints = (lifetimePoints) => {
  let current = TIERS[0];
  TIERS.forEach((tier) => {
    if (lifetimePoints >= tier.minPoints) current = tier;
  });
  return current;
};

const nextTierFor = (lifetimePoints) =>
  TIERS.find((tier) => tier.minPoints > lifetimePoints) || null;

const voucherValue = (reward, tier) =>
  Math.round(reward.baseValue * (1 + tier.voucherBonus));

const findReward = (id) => REWARDS.find((reward) => reward.id === id) || null;

const buildSummary = ({ earned, spent }) => {
  const lifetime = Math.max(0, earned);
  const balance = Math.max(0, earned - spent);
  const tier = tierForPoints(lifetime);
  const next = nextTierFor(lifetime);

  const span = next ? next.minPoints - tier.minPoints : 1;
  const progress = next
    ? Math.min(100, Math.round(((lifetime - tier.minPoints) / span) * 100))
    : 100;

  return {
    lifetime,
    spent,
    balance,
    tier: { key: tier.key, label: tier.label, perks: tier.perks },
    nextTier: next
      ? {
          key: next.key,
          label: next.label,
          pointsNeeded: next.minPoints - lifetime
        }
      : null,
    progress,
    rewards: REWARDS.map((reward) => ({
      id: reward.id,
      title: reward.title,
      cost: reward.cost,
      value: voucherValue(reward, tier),
      affordable: balance >= reward.cost
    })),
    tiers: TIERS.map((t) => ({
      key: t.key,
      label: t.label,
      minPoints: t.minPoints,
      voucherBonus: t.voucherBonus,
      perks: t.perks
    }))
  };
};

module.exports = {
  PKR_PER_POINT,
  TIERS,
  REWARDS,
  pointsFromAmount,
  tierForPoints,
  nextTierFor,
  voucherValue,
  findReward,
  buildSummary
};
