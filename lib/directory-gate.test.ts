import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DIRECTORY_GATE_COLUMNS, filterDirectoryEligible, isDirectoryEligible, type DirectoryGateFields } from './directory-gate';
import { normalizePlan } from './plans';

// trial_ends_at is intentionally not a gate column. The rule ignores it.
type Shop = DirectoryGateFields & { trial_ends_at?: string | null; company?: string };

const NOW = new Date('2026-12-07T12:00:00.000Z');
const future = new Date(NOW.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
const past = new Date(NOW.getTime() - 24 * 60 * 60 * 1000).toISOString();

const trial: Shop = {
  plan: 'free',
  subscription_status: null,
  subscription_source: null,
  free_trial_ends_at: future,
  company: 'Trial Shop',
};
const trialOnBusinessPlan = {
  ...trial,
  plan: 'business',
  subscription_status: 'trial',
};
const unpaidBusinessClock: Shop = {
  plan: 'business',
  subscription_status: null,
  free_trial_ends_at: future,
  company: 'Clock Shop',
};
const legacyFree: Shop = {
  plan: 'free',
  subscription_status: null,
  free_trial_ends_at: null,
  company: 'Legacy Free',
};
const lite: Shop = {
  plan: 'lite',
  subscription_status: 'active',
  subscription_source: 'shopify',
  company: 'Lite Shop',
};
const business: Shop = {
  plan: 'business',
  subscription_status: 'active',
  subscription_source: 'shopify',
  free_trial_ends_at: future,
  company: 'Paid Business',
};
const course: Shop = {
  plan: 'enterprise',
  subscription_status: 'comped',
  subscription_source: 'course_bundle',
  trial_ends_at: future,
  free_trial_ends_at: past,
  company: 'Course Shop',
};

describe('normalizePlan', () => {
  it('maps legacy aliases and leaves current plan ids alone', () => {
    expect(normalizePlan('enterprise')).toBe('business');
    expect(normalizePlan(' Enterprise ')).toBe('business');
    expect(normalizePlan('pro')).toBe('lite');
    expect(normalizePlan('starter')).toBe('free');
    expect(normalizePlan('business')).toBe('business');
    expect(normalizePlan('lite')).toBe('lite');
    expect(normalizePlan('free')).toBe('free');
    expect(normalizePlan('trial')).toBe('free');
    expect(normalizePlan(null)).toBe('free');
    expect(normalizePlan('')).toBe('free');
  });
});

describe('isDirectoryEligible', () => {
  it('hides unpaid trials and free accounts', () => {
    expect(isDirectoryEligible(trial, NOW)).toBe(false);
    expect(isDirectoryEligible(trialOnBusinessPlan, NOW)).toBe(false);
    expect(isDirectoryEligible({ ...trialOnBusinessPlan, subscription_status: 'TRIAL' }, NOW)).toBe(false);
    expect(isDirectoryEligible(unpaidBusinessClock, NOW)).toBe(false);
    expect(isDirectoryEligible(legacyFree, NOW)).toBe(false);
    expect(isDirectoryEligible({ ...legacyFree, plan: 'starter' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ ...legacyFree, plan: 'trial' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'free', subscription_status: 'active', subscription_source: 'shopify' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'free', subscription_status: 'expired', subscription_source: 'shopify' }, NOW)).toBe(false);
    expect(isDirectoryEligible(null, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'lite', subscription_status: 'comped', subscription_source: 'course_bundle' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'pro', subscription_status: 'comped', subscription_source: 'comp_invite' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'pro', subscription_status: 'complimentary', subscription_source: 'internal' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'pro', subscription_status: 'none' }, NOW)).toBe(false);
    expect(isDirectoryEligible({ plan: 'lite', subscription_status: 'trial', free_trial_ends_at: future }, NOW)).toBe(false);
  });

  it('shows a paying Lite or legacy pro shop', () => {
    expect(isDirectoryEligible(lite, NOW)).toBe(true);
    expect(isDirectoryEligible({ ...lite, plan: 'pro' }, NOW)).toBe(true);
    expect(isDirectoryEligible({ plan: 'Pro', subscription_status: 'Active', subscription_source: 'shopify' }, NOW)).toBe(true);
    expect(isDirectoryEligible({
      plan: 'lite',
      subscription_status: 'cancelled',
      plan_expires_at: future,
    }, NOW)).toBe(true);
    expect(isDirectoryEligible({
      plan: 'pro',
      subscription_status: 'cancelled',
      plan_expires_at: past,
    }, NOW)).toBe(false);
    expect(isDirectoryEligible({
      plan: 'lite',
      subscription_status: 'cancelled',
    }, NOW)).toBe(false);
  });

  it('shows paid Business, legacy enterprise, and comped course_bundle', () => {
    expect(isDirectoryEligible(business, NOW)).toBe(true);
    expect(isDirectoryEligible({ ...business, free_trial_ends_at: past }, NOW)).toBe(true);
    expect(isDirectoryEligible({ plan: 'enterprise', subscription_status: 'active' }, NOW)).toBe(true);
    expect(isDirectoryEligible({ plan: 'enterprise', subscription_status: 'complimentary', subscription_source: 'internal' }, NOW)).toBe(true);
    expect(isDirectoryEligible({ plan: 'business', subscription_status: 'comped', subscription_source: 'internal' }, NOW)).toBe(true);
    expect(isDirectoryEligible(course, NOW)).toBe(true);
    const courseYearOnTrialEndsAt: Shop = {
      plan: 'business',
      subscription_status: 'comped',
      subscription_source: 'course_bundle',
      trial_ends_at: future,
    };
    expect(isDirectoryEligible(courseYearOnTrialEndsAt, NOW)).toBe(true);
    expect(isDirectoryEligible({
      plan: 'business',
      subscription_status: 'comped',
      subscription_source: 'course_bundle',
      free_trial_ends_at: future,
    }, NOW)).toBe(true);
  });

  it('treats active, and cancelled with a future plan_expires_at, as paid', () => {
    expect(isDirectoryEligible({
      plan: 'business',
      subscription_status: 'cancelled',
      plan_expires_at: future,
      free_trial_ends_at: future,
    }, NOW)).toBe(true);
    expect(isDirectoryEligible({
      plan: 'business',
      subscription_status: 'cancelled',
      plan_expires_at: past,
      free_trial_ends_at: future,
    }, NOW)).toBe(false);
    expect(isDirectoryEligible({
      plan: 'business',
      subscription_status: 'cancelled',
    }, NOW)).toBe(true);
  });

  it('keeps paying Lite, paid Business, and course bundle rows', () => {
    const visible = filterDirectoryEligible([
      trial, trialOnBusinessPlan, legacyFree, lite, business, course, unpaidBusinessClock,
    ], NOW);
    expect(visible).toEqual([lite, business, course]);
  });
});

describe('public reads', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  it('loads the gate columns', () => {
    expect(DIRECTORY_GATE_COLUMNS).toBe(
      'plan, subscription_status, subscription_source, free_trial_ends_at, plan_expires_at',
    );
  });

  it('filters list, globe, and detail reads', () => {
    const listings = read('lib/listings.ts');
    const route = read('app/api/detailers/route.ts');
    const page = read('app/detailer/[slug]/page.tsx');

    expect(listings).toContain('DIRECTORY_GATE_COLUMNS');
    expect(listings).toContain('filterDirectoryEligible');
    expect(listings).toContain('isPublicDirectoryDetailer');
    expect(listings).not.toContain('listed_in_directory:');

    expect(route).toContain('DIRECTORY_GATE_COLUMNS');
    expect(route).toContain('filterDirectoryEligible');
    expect(route).toContain('subscription_status: undefined');
    expect(route).toContain('subscription_source: undefined');
    expect(route).toContain('free_trial_ends_at: undefined');
    expect(route).toContain('plan_expires_at: undefined');

    expect(page).toContain('isPublicDirectoryDetailer');
    expect(page).toContain('notFound()');
  });
});
