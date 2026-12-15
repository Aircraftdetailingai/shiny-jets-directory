// Plan alias mapping copied from shiny-jets-crm lib/plans.js.
// Backward compatibility (code-level aliasing, no data migration):
//   detailers.plan = 'pro'        → lite
//   detailers.plan = 'enterprise' → business
//   detailers.plan = 'starter'    → free
// Any other value, including 'trial', normalizes to free.

export const PLAN_IDS = ['free', 'lite', 'business'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const LEGACY_PLAN_ALIASES: Record<string, PlanId> = {
  pro: 'lite',
  enterprise: 'business',
  starter: 'free',
};

const RANK: Record<string, number> = { free: 0, lite: 1, business: 2 };

export function normalizePlan(raw: unknown): PlanId {
  const p = String(raw || '').toLowerCase().trim();
  if (RANK[p] !== undefined) return p as PlanId;
  if (LEGACY_PLAN_ALIASES[p]) return LEGACY_PLAN_ALIASES[p];
  return 'free';
}
