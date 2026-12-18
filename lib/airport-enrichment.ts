// Static copy for the seven upgraded airport pages. Listings still come from
// Supabase through the paid-plan gate. This module never adds a detailer,
// a service, or a price that Shiny Jets has not already published.
import enrichmentData from '@/data/airport-enrichment.json';
import { CRM_URL } from '@/lib/listings';

export interface AirportFacts {
  source: string;
  icao: string;
  iata: string;
  faaId: string;
  name: string;
  city: string;
  elevation: string;
  coordinates: string;
  controlTower: string;
  fuel: string;
  owner: string;
  runways: string[];
  fbos: string[];
  fboSource: string;
}

export interface AirportEnrichment {
  airportFacts: AirportFacts;
  bizjetContext: string[];
  questionsToAsk: {
    heading: string;
    items: string[];
  };
}

export interface PublishedPrice {
  aircraftClass: string;
  service: string;
  range: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const PUBLISHED_PRICE_NOTE =
  'Ranges Shiny Jets has published. They are guides, not quotes. Each detailer sets its own prices, and condition, location and ramp access change the final number.';

/** Verified ranges only. Midsize and super-midsize stay "Request a quote". */
export const PUBLISHED_PRICE_RANGES: readonly PublishedPrice[] = [
  {
    aircraftClass: 'Light jet',
    service: 'Exterior wash and wax',
    range: '$1,500 to $3,500',
    sourceLabel: 'Aircraft Detailing 101',
    sourceUrl: 'https://shinyjets.com/blogs/aircraft-detailing-102/aircraft-detailing-101-the-community-behind-the-craft',
  },
  {
    aircraftClass: 'Large cabin jet',
    service: 'Full detail',
    range: '$3,000 to $8,000',
    sourceLabel: 'How much do aircraft detailers make (2026)',
    sourceUrl: 'https://shinyjets.com/blogs/tips-and-tricks/how-much-do-aircraft-detailers-make-real-income-numbers-for-2026',
  },
  {
    aircraftClass: 'Gulfstream (large cabin)',
    service: 'Exterior wash and wax',
    range: 'about $3,500 (can take 2 days)',
    sourceLabel: 'Shiny Jets homepage',
    sourceUrl: 'https://shinyjets.com',
  },
  {
    aircraftClass: 'Light jet',
    service: 'Paint correction',
    range: 'starts at $4,000',
    sourceLabel: 'Shiny Jets homepage',
    sourceUrl: 'https://shinyjets.com',
  },
];

export const UNPUBLISHED_PRICE_CLASSES: readonly { aircraftClass: string; service: string; range: string }[] = [
  { aircraftClass: 'Midsize jet', service: 'Any', range: 'Request a quote' },
  { aircraftClass: 'Super-midsize jet', service: 'Any', range: 'Request a quote' },
];

/** Shown on the page and reused as the FAQ answer. It does not speak for a shop. */
export const FAQ_ANSWER =
  'Confirm this with the aircraft detailer when you request a quote. Shiny Jets does not publish that detailer\'s services, insurance, or prices on this page.';

const enrichmentBySlug = enrichmentData as Record<string, AirportEnrichment>;

export const ENRICHED_AIRPORT_SLUGS = Object.keys(enrichmentBySlug).sort();

function isEnrichment(value: unknown): value is AirportEnrichment {
  if (!value || typeof value !== 'object') return false;
  const entry = value as AirportEnrichment;
  const facts = entry.airportFacts;
  return Boolean(
    facts &&
    facts.icao &&
    facts.elevation &&
    facts.controlTower &&
    facts.fuel &&
    facts.owner &&
    Array.isArray(facts.runways) && facts.runways.length > 0 &&
    Array.isArray(facts.fbos) && facts.fbos.length > 0 &&
    Array.isArray(entry.bizjetContext) && entry.bizjetContext.length > 0 &&
    entry.questionsToAsk?.heading &&
    Array.isArray(entry.questionsToAsk.items) && entry.questionsToAsk.items.length > 0,
  );
}

export function getAirportEnrichment(slug: string): AirportEnrichment | null {
  const entry = enrichmentBySlug[slug.toLowerCase()];
  return isEnrichment(entry) ? entry : null;
}

export function standardPlaceTitle(kind: 'state' | 'airport', where: string): string {
  return `Aircraft Detailers ${kind === 'state' ? 'in' : 'at'} ${where} | Shiny Jets Directory`;
}

export function standardPlaceDescription(kind: 'state' | 'airport', count: number, where: string): string {
  const noun = `aircraft detailer${count === 1 ? '' : 's'}`;
  const place = kind === 'state' ? 'in' : 'at';
  return `${count} ${noun} listed in the Shiny Jets directory ${place} ${where}. View each listing and request a quote online.`;
}

export function enrichedPlaceTitle(where: string): string {
  return `Aircraft Detailers at ${where} | FAA Facts & Quotes | Shiny Jets Directory`;
}

export function enrichedPlaceDescription(count: number, where: string): string {
  const noun = `aircraft detailer${count === 1 ? '' : 's'}`;
  return `${count} ${noun} listed at ${where}. See FAA airport facts, published price ranges, questions to ask, and request a quote.`;
}

export function quoteRequestUrl(detailerSlug: string): string {
  return `${CRM_URL}/request/${detailerSlug}`;
}

export function signupUrl(): string {
  return `${CRM_URL}/signup`;
}

export function getListedCta(airportName: string, code: string): string {
  return `Are you an aircraft detailer at ${airportName} (${code})? Get listed`;
}

export function faqPageJsonLd(enrichment: AirportEnrichment) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: enrichment.questionsToAsk.items.map((question) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: FAQ_ANSWER,
      },
    })),
  };
}
