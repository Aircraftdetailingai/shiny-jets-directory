// Public directory lists a paying shop on any paid plan, or a comped Business
// account. Free accounts and unpaid trials stay hidden.
// The Business branch is the PR #10 gate; Lite/pro is the widening.
// Hide at read time. Do not write listed_in_directory.
import { normalizePlan } from './plans';

// Columns every public directory read must load before isDirectoryEligible.
// Do not add these (other than plan, which listings already show) to the JSON
// sent to browsers.
export const DIRECTORY_GATE_COLUMNS =
  'plan, subscription_status, subscription_source, free_trial_ends_at, plan_expires_at';

export interface DirectoryGateFields {
  plan?: string | null;
  subscription_status?: string | null;
  subscription_source?: string | null;
  free_trial_ends_at?: string | null;
  plan_expires_at?: string | null;
}

// Eligible when either of these holds:
//   • Lite or legacy pro, and the shop is paying: subscription_status is
//     'active', or 'cancelled' with plan_expires_at still in the future.
//     Comped, complimentary, and unpaid Lite stay hidden.
//   • Business (legacy enterprise counts), using the original gate:
//     subscription_status is not 'trial', and it is not an in-progress
//     signup trial that has not been paid for.
//
// Comped course_bundle on Business counts (they bought training that includes
// the CRM). That grant stores the year end on trial_ends_at, not
// free_trial_ends_at, and sets subscription_source to course_bundle.
// A paid upgrade sets subscription_status to 'active' and leaves
// free_trial_ends_at in place, so a future signup-trial clock alone is not
// enough to hide a paid account.
// Free, starter, and a plan value of "trial" do not match either branch.
function subscriptionStatus(detailer: DirectoryGateFields | null | undefined): string {
  return String(detailer?.subscription_status || '').toLowerCase();
}

function signupTrialClockRunning(detailer: DirectoryGateFields, now: Date): boolean {
  if (!detailer?.free_trial_ends_at) return false;
  const t = new Date(detailer.free_trial_ends_at).getTime();
  return Number.isFinite(t) && t > now.getTime();
}

function payingLiteSubscription(detailer: DirectoryGateFields, now: Date): boolean {
  const status = subscriptionStatus(detailer);
  if (status === 'active') return true;
  if (status !== 'cancelled' || !detailer?.plan_expires_at) return false;
  const exp = new Date(detailer.plan_expires_at).getTime();
  return Number.isFinite(exp) && exp > now.getTime();
}

function paidBusinessSubscription(detailer: DirectoryGateFields, now: Date): boolean {
  const status = subscriptionStatus(detailer);
  if (status === 'active') return true;
  if (status !== 'cancelled' || !detailer?.plan_expires_at) return false;
  const exp = new Date(detailer.plan_expires_at).getTime();
  return Number.isFinite(exp) && exp > now.getTime();
}

export function isDirectoryEligible(
  detailer: DirectoryGateFields | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!detailer || typeof detailer !== 'object') return false;
  const plan = normalizePlan(detailer.plan);
  if (plan === 'lite') return payingLiteSubscription(detailer, now);
  if (plan !== 'business') return false;
  if (subscriptionStatus(detailer) === 'trial') return false;
  if (detailer.subscription_source === 'course_bundle') return true;
  if (signupTrialClockRunning(detailer, now) && !paidBusinessSubscription(detailer, now)) return false;
  return true;
}

export function filterDirectoryEligible<T extends DirectoryGateFields>(
  rows: readonly T[] | null | undefined,
  now: Date = new Date(),
): T[] {
  return (rows || []).filter((row) => isDirectoryEligible(row, now));
}
