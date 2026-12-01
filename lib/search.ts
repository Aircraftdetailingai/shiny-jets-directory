// Typo-tolerant directory search (krisk/fuse).
// Fields: airport code, airport name, and city/state. Shop name (company and
// contact name) is included only for the list filter, which already searched it.
// A query that is itself an airport code still ranks those listings first,
// including the K-prefix form (TEB ↔ KTEB).

import Fuse, { type FuseOptionKey } from 'fuse.js';
import { getAirportInfo } from './airport-cities';

export interface DirectoryRecord {
  id: string;
  company?: string | null;
  name?: string | null;
  home_airport?: string | null;
  city?: string | null;
  region?: string | null;
  airport_name?: string | null;
}

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
  TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia',
  WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', PR: 'Puerto Rico',
};

export interface SearchOptions {
  /** List filter searches shop name. The main airport/city search does not. */
  includeShopName?: boolean;
}

interface Doc {
  index: number;
  code: string;
  airportName: string;
  city: string;
  state: string;
  region: string;
  company: string;
  person: string;
}

export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/[,/]+/g, ' ').replace(/\s+/g, ' ');
}

export function isAirportCodeQuery(raw: string): boolean {
  return /^[A-Z0-9-]{2,7}$/.test(raw.trim().toUpperCase());
}

/** True when `query` is the detailer's airport code, tolerating a leading K. */
export function airportCodesMatch(homeAirport: string, query: string): boolean {
  const ha = (homeAirport || '').trim().toUpperCase();
  const q = query.trim().toUpperCase();
  if (!ha || !isAirportCodeQuery(q)) return false;
  if (ha === q) return true;
  if (ha.length === 4 && ha.startsWith('K') && ha.slice(1) === q) return true;
  if (q.length === 4 && q.startsWith('K') && q.slice(1) === ha) return true;
  return false;
}

function codeField(homeAirport: string | null | undefined): string {
  const code = (homeAirport || '').trim().toUpperCase();
  if (!code) return '';
  if (code.length === 4 && code.startsWith('K')) return `${code} ${code.slice(1)}`;
  if (code.length === 3) return `${code} K${code}`;
  return code;
}

function stateFields(region: string | null | undefined): { code: string; name: string } {
  const raw = (region || '').trim();
  if (!raw) return { code: '', name: '' };
  const upper = raw.toUpperCase();
  if (STATE_NAMES[upper]) return { code: upper, name: STATE_NAMES[upper] };
  const fromName = Object.entries(STATE_NAMES).find(([, name]) => name.toLowerCase() === raw.toLowerCase());
  if (fromName) return { code: fromName[0], name: fromName[1] };
  return { code: upper.length <= 3 ? upper : '', name: raw };
}

function toDoc(item: DirectoryRecord, index: number): Doc {
  const info = getAirportInfo(item.home_airport);
  const state = stateFields(item.region || info?.state || null);
  return {
    index,
    code: codeField(item.home_airport),
    airportName: (item.airport_name || info?.name || '').trim(),
    city: (item.city || info?.city || '').trim(),
    state: state.name,
    region: state.code,
    company: (item.company || '').trim(),
    person: (item.name || '').trim(),
  };
}

export function searchDirectory<T extends DirectoryRecord>(
  items: readonly T[],
  rawQuery: string,
  options?: SearchOptions,
): T[] {
  const query = normalizeQuery(rawQuery);
  if (query.length < 2 || items.length === 0) return [];

  const docs = items.map((item, index) => toDoc(item, index));
  const keys: FuseOptionKey<Doc>[] = [
    { name: 'code', weight: 5 },
    { name: 'airportName', weight: 3 },
    { name: 'city', weight: 3 },
    { name: 'state', weight: 2 },
    { name: 'region', weight: 2 },
  ];
  if (options?.includeShopName) {
    keys.push({ name: 'company', weight: 2.5 }, { name: 'person', weight: 1.5 });
  }

  const fuse = new Fuse(docs, {
    keys,
    threshold: 0.4,
    ignoreLocation: true,
    includeScore: true,
    minMatchCharLength: 2,
    distance: 120,
    shouldSort: true,
  });

  const ranked: T[] = [];
  const seen = new Set<number>();

  // Exact airport-code hits outrank a shop name or a fuzzier city that happens
  // to score better. K-prefix equivalents count as exact (TEB and KTEB).
  if (isAirportCodeQuery(query)) {
    items.forEach((item, index) => {
      if (!airportCodesMatch(item.home_airport || '', query)) return;
      ranked.push(item);
      seen.add(index);
    });
  }

  for (const hit of fuse.search(query)) {
    const index = hit.item.index;
    if (seen.has(index)) continue;
    seen.add(index);
    ranked.push(items[index]);
  }

  return ranked;
}
