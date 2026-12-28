import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ENRICHED_AIRPORT_SLUGS,
  PUBLISHED_PRICE_RANGES,
  UNPUBLISHED_PRICE_CLASSES,
  getAirportEnrichment,
} from '@/lib/airport-enrichment';
import {
  CRM_URL,
  SITE_URL,
  buildAirportPages,
  buildStatePages,
  type Listing,
  type ResolvedAirport,
} from '@/lib/listings';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

const { getDirectoryData } = vi.hoisted(() => ({
  getDirectoryData: vi.fn(),
}));

vi.mock('@/lib/listings', async () => {
  const actual = await vi.importActual<typeof import('@/lib/listings')>('@/lib/listings');
  return { ...actual, getDirectoryData };
});

import PlacePage, { generateMetadata } from '@/app/aircraft-detailers/[place]/page';

const ENRICHED = ['kteb', 'kvny', 'kdal', 'kslc', 'klas', 'kopf', 'ksdl'] as const;

const AIRPORTS: Record<string, ResolvedAirport> = {
  kteb: { code: 'KTEB', name: 'Teterboro Airport', city: 'Teterboro', stateCode: 'NJ', country: 'US' },
  kvny: { code: 'KVNY', name: 'Van Nuys Airport', city: 'Van Nuys', stateCode: 'CA', country: 'US' },
  kdal: { code: 'KDAL', name: 'Dallas Love Field', city: 'Dallas', stateCode: 'TX', country: 'US' },
  kslc: { code: 'KSLC', name: 'Salt Lake City International Airport', city: 'Salt Lake City', stateCode: 'UT', country: 'US' },
  klas: { code: 'KLAS', name: 'Harry Reid International Airport', city: 'Las Vegas', stateCode: 'NV', country: 'US' },
  kopf: { code: 'KOPF', name: 'Miami-Opa Locka Executive Airport', city: 'Miami', stateCode: 'FL', country: 'US' },
  ksdl: { code: 'KSDL', name: 'Scottsdale Airport', city: 'Scottsdale', stateCode: 'AZ', country: 'US' },
  kase: { code: 'KASE', name: 'Aspen-Pitkin County Airport (Sardy Field)', city: 'Aspen', stateCode: 'CO', country: 'US' },
};

function listing(slug: string, company: string, airport: ResolvedAirport): Listing {
  return { slug, company, homeAirportRaw: airport.code, airport };
}

const QUOTES: Record<(typeof ENRICHED)[number], { slug: string; company: string }[]> = {
  kteb: [{ slug: 'flyclean-aviation', company: 'FlyClean Aviation' }],
  kvny: [{ slug: 'aero-shine-aircraft-detailing-llc', company: 'AERO SHINE AIRCRAFT DETAILING, LLC' }],
  kdal: [{ slug: 'grant-moyer', company: 'Renew Aero Solutions' }],
  kslc: [
    { slug: 'brite-detailing-inc', company: 'Brite Detailing Inc.' },
    { slug: 'detailer-7ea661b8-7ea6', company: 'Skyshare' },
  ],
  klas: [
    { slug: 'majorxpress-5806', company: 'MajorXpress' },
    { slug: 'richard-zhao', company: 'Rampside Aircraft Detailing' },
  ],
  kopf: [{ slug: 'shefa-sky-detailing', company: 'Shefa Sky Detailing' }],
  ksdl: [{ slug: 'osman-khalil', company: 'MARS Aviation Phoenix' }],
};

const DISTINCT: Record<(typeof ENRICHED)[number], string[]> = {
  kteb: ['8.3 ft', 'Signature Aviation South', '2,177 business-aviation arrivals', 'Which FBO is the aircraft parked at'],
  kvny: ['802.1 ft', 'Clay Lacy Aviation', '906 business-aviation arrivals', 'wash-rack use'],
  kdal: ['486.9 ft', 'Million Air Dallas', '703 business-aviation arrivals', 'ramp rules for water or runoff'],
  kslc: ['4230.9 ft', '100LL, A++, A1+', '590 business-aviation arrivals', 'de-icing fluid residue'],
  klas: ['2183.1 ft', '08L/26R: 14835 x 150 ft, CONC', '583 business-aviation arrivals', 'staying overnight or turning quickly'],
  kopf: ['0700-2300', 'Fontainebleau Aviation', '553 business-aviation arrivals', 'salt air and sun'],
  ksdl: ['1510.1 ft', '03/21: 8249 x 100 ft, ASPH', '462 business-aviation arrivals', 'desert dust and UV'],
};

const baseListings: Listing[] = [
  ...ENRICHED.flatMap((slug) => QUOTES[slug].map((shop) => listing(shop.slug, shop.company, AIRPORTS[slug]))),
  listing('initial-contact-aircraft-detailing-94d8', 'Initial Contact Aircraft Detailing', AIRPORTS.kase),
];

function directoryFrom(listings: Listing[]) {
  const airportPages = buildAirportPages(listings);
  const statePages = buildStatePages(listings, airportPages);
  return { listings, airportPages, statePages };
}

async function renderPlace(place: string) {
  const element = await PlacePage({ params: Promise.resolve({ place }) });
  return renderToStaticMarkup(element);
}

function at(html: string, needle: string) {
  const index = html.indexOf(needle);
  expect(index, needle).toBeGreaterThan(-1);
  return index;
}

function jsonLdBlocks(html: string): Array<Record<string, any>> {
  const blocks: Array<Record<string, any>> = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) blocks.push(JSON.parse(match[1]));
  return blocks;
}

describe('airport enrichment data', () => {
  it('seeds only the seven upgraded airports', () => {
    expect(ENRICHED_AIRPORT_SLUGS).toEqual([...ENRICHED].sort());
    for (const slug of ENRICHED) expect(getAirportEnrichment(slug)?.airportFacts.icao).toBe(slug.toUpperCase());
    for (const slug of ['kase', 'kcno', 'kmyf', 'kboi', 'ksjc', 'cyyz', 'california', 'utah']) {
      expect(getAirportEnrichment(slug)).toBeNull();
    }
  });

  it('keeps published ranges and leaves midsize unpublished', () => {
    expect(PUBLISHED_PRICE_RANGES.map((row) => [row.aircraftClass, row.service, row.range])).toEqual([
      ['Light jet', 'Exterior wash and wax', '$1,500 to $3,500'],
      ['Large cabin jet', 'Full detail', '$3,000 to $8,000'],
      ['Gulfstream (large cabin)', 'Exterior wash and wax', 'about $3,500 (can take 2 days)'],
      ['Light jet', 'Paint correction', 'starts at $4,000'],
    ]);
    expect(UNPUBLISHED_PRICE_CLASSES.map((row) => row.range)).toEqual(['Request a quote', 'Request a quote']);
    const raw = fs.readFileSync(path.join(process.cwd(), 'data/airport-enrichment.json'), 'utf8');
    expect(raw).not.toContain('quoteUrl');
    expect(raw).not.toContain('flyclean');
    expect(raw).not.toContain('PLACEHOLDER');
    expect(raw).not.toContain('$2,200');
    expect(raw).not.toContain('$6,500');
  });

  it('does not pull enrichment into the listing query or the paid-plan gate', () => {
    const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    expect(read('lib/listings.ts')).not.toContain('airport-enrichment');
    expect(read('lib/directory-gate.ts')).not.toContain('airport-enrichment');
    expect(read('app/aircraft-detailers/[place]/page.tsx')).toContain('getAirportEnrichment');
  });
});

describe('enriched airport pages', () => {
  beforeEach(() => {
    getDirectoryData.mockReset();
    getDirectoryData.mockResolvedValue(directoryFrom(baseListings));
  });

  it.each(ENRICHED)('renders upgrade sections for %s and leaves the listing block in place', async (slug) => {
    const html = await renderPlace(slug);
    const airport = AIRPORTS[slug];
    const enrichment = getAirportEnrichment(slug)!;
    const where = `${airport.name} (${airport.code})`;

    expect(html).toContain(`<h1 class="text-3xl md:text-4xl font-light tracking-tight mb-3">Aircraft Detailers at ${where}</h1>`);
    expect(html).toContain(`with ${airport.code} as their home airport`);
    expect(html).toContain('Open a listing to request a quote.');
    expect(html).toContain('This page does not list their services.');
    expect(html).toContain('This is not a claim that a detailer above works at each one.');
    expect(html).not.toContain('Engineering Precision');
    expect(html).not.toContain('Enterprise Partner');
    expect(html).not.toContain('Pro Member');
    expect(html).not.toContain('$2,200');
    expect(html).not.toContain('$6,500');
    expect(html).not.toContain('PLACEHOLDER');

    for (const shop of QUOTES[slug]) {
      expect(html).toContain(`href="/detailer/${shop.slug}"`);
      expect(html).toContain(shop.company);
      expect(html.split(`${CRM_URL}/request/${shop.slug}`).length - 1).toBe(1);
    }
    expect(html.split(`${CRM_URL}/signup`).length - 1).toBe(1);
    expect(html).toContain(`Are you an aircraft detailer at ${where}? Get listed`);
    expect(html).toContain('href="https://acejet.com/airports/rankings/2026-9/"');

    for (const snippet of DISTINCT[slug]) expect(html).toContain(snippet);
    for (const row of PUBLISHED_PRICE_RANGES) expect(html).toContain(row.range);
    expect(html).toContain('Midsize jet');
    expect(html).toContain('Super-midsize jet');
    expect(html).toContain('Shiny Jets has not published a midsize or super-midsize range.');
    for (const question of enrichment.questionsToAsk.items) expect(html).toContain(question);
    expect(html).toContain(enrichment.questionsToAsk.heading);

    const card = at(html, `/detailer/${QUOTES[slug][0].slug}`);
    const quote = at(html, 'id="request-a-quote"');
    const facts = at(html, 'FAA Airport Facts');
    const bizjet = at(html, 'Business-Jet Context');
    const prices = at(html, 'Published Price Ranges');
    const questions = at(html, enrichment.questionsToAsk.heading);
    const listed = at(html, 'Get listed');
    const more = at(html, 'More in ');
    expect(card).toBeLessThan(quote);
    expect(quote).toBeLessThan(facts);
    expect(facts).toBeLessThan(bizjet);
    expect(bizjet).toBeLessThan(prices);
    expect(prices).toBeLessThan(questions);
    expect(questions).toBeLessThan(listed);
    expect(listed).toBeLessThan(more);

    const blocks = jsonLdBlocks(html);
    const graph = blocks.find((block) => Array.isArray(block['@graph']));
    expect(graph['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual(['Organization', 'ItemList', 'BreadcrumbList']);
    const faq = blocks.find((block) => block['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(enrichment.questionsToAsk.items.length);
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual(enrichment.questionsToAsk.items);

    const meta = await generateMetadata({ params: Promise.resolve({ place: slug }) });
    expect(meta.title).toEqual({ absolute: `Aircraft Detailers at ${where} | FAA Facts & Quotes | Shiny Jets Directory` });
    const noun = QUOTES[slug].length === 1 ? 'detailer' : 'detailers';
    expect(meta.description).toBe(
      `${QUOTES[slug].length} aircraft ${noun} listed at ${where}. See FAA airport facts, published price ranges, questions to ask, and request a quote.`,
    );
    expect(meta.alternates).toEqual({ canonical: `${SITE_URL}/aircraft-detailers/${slug}` });
  });

  it('accepts an uppercase airport slug and still enriches it', async () => {
    const html = await renderPlace('KVNY');
    expect(html).toContain('id="airport-enrichment"');
    expect(html).toContain('Clay Lacy Aviation');
    expect(html).toContain(`${CRM_URL}/request/aero-shine-aircraft-detailing-llc`);
  });

  it('builds quote buttons from the live listing set', async () => {
    const extra = listing('ramp-extra-vny', 'Ramp Extra VNY', AIRPORTS.kvny);
    getDirectoryData.mockResolvedValue(directoryFrom([...baseListings, extra]));
    const html = await renderPlace('kvny');
    expect(html).toContain(`${CRM_URL}/request/aero-shine-aircraft-detailing-llc`);
    expect(html).toContain(`${CRM_URL}/request/ramp-extra-vny`);
    expect(html).toContain('Ramp Extra VNY');
    expect(html).not.toContain('flyclean-aviation');
    expect(html).toContain('Clay Lacy Aviation');
    const meta = await generateMetadata({ params: Promise.resolve({ place: 'kvny' }) });
    expect(meta.description).toContain('2 aircraft detailers listed at Van Nuys Airport (KVNY).');
  });

  it('keeps the directory airport name when it differs from the FAA name', async () => {
    const renamed = { ...AIRPORTS.kvny, name: 'VNY Field' };
    const listings = baseListings.map((row) => row.airport?.code === 'KVNY' ? { ...row, airport: renamed } : row);
    getDirectoryData.mockResolvedValue(directoryFrom(listings));
    const html = await renderPlace('kvny');
    expect(html).toContain('Aircraft Detailers at VNY Field (KVNY)');
    expect(html).toContain('Are you an aircraft detailer at VNY Field (KVNY)? Get listed');
    expect(html).toContain('Van Nuys Airport');
    expect(html).toContain('Clay Lacy Aviation');
  });
});

describe('control pages stay unenriched', () => {
  beforeEach(() => {
    getDirectoryData.mockReset();
    getDirectoryData.mockResolvedValue(directoryFrom(baseListings));
  });

  it('renders KASE with the original airport layout', async () => {
    const html = await renderPlace('kase');
    const where = 'Aspen-Pitkin County Airport (Sardy Field) (KASE)';
    expect(html).toContain(`Aircraft Detailers at ${where}`);
    expect(html).toContain('with KASE as their home airport');
    expect(html).toContain('Open a listing to request a quote.');
    expect(html).toContain('href="/detailer/initial-contact-aircraft-detailing-94d8"');
    expect(html).toContain('Initial Contact Aircraft Detailing');
    expect(html).toContain('More in Colorado');
    expect(html).not.toContain('id="airport-enrichment"');
    expect(html).not.toContain('FAA Airport Facts');
    expect(html).not.toContain('Business-Jet Context');
    expect(html).not.toContain('Published Price Ranges');
    expect(html).not.toContain('FAQPage');
    expect(html).not.toContain(`${CRM_URL}/request/`);
    expect(html).not.toContain(`${CRM_URL}/signup`);
    expect(html).not.toContain('Clay Lacy');
    expect(html).not.toContain('$1,500');
    expect(html).not.toContain('Get listed');

    const meta = await generateMetadata({ params: Promise.resolve({ place: 'kase' }) });
    expect(meta.title).toEqual({ absolute: `Aircraft Detailers at ${where} | Shiny Jets Directory` });
    expect(meta.description).toBe(
      `1 aircraft detailer listed in the Shiny Jets directory at ${where}. View each listing and request a quote online.`,
    );
    expect(meta.alternates).toEqual({ canonical: `${SITE_URL}/aircraft-detailers/kase` });
    const blocks = jsonLdBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual(['Organization', 'ItemList', 'BreadcrumbList']);
  });

  it('renders a state page with no airport enrichment', async () => {
    const html = await renderPlace('california');
    expect(html).toContain('Aircraft Detailing &amp; Jet Detailers in California');
    expect(html).toContain('Browse 1 aircraft detailing shops across California');
    expect(html).toContain('href="/detailer/aero-shine-aircraft-detailing-llc"');
    expect(html).toContain('Airports in California');
    expect(html).toContain('href="/aircraft-detailers/kvny"');
    expect(html).toContain('id="state-faq"');
    expect(html).toContain('FAQPage');
    expect(html).toContain(`${CRM_URL}/signup`);
    expect(html).not.toContain('id="airport-enrichment"');
    expect(html).not.toContain('FAA Airport Facts');
    expect(html).not.toContain('Published Price Ranges');
    expect(html).not.toContain('Clay Lacy');
    expect(html).not.toContain('Are you an aircraft detailer');

    const meta = await generateMetadata({ params: Promise.resolve({ place: 'california' }) });
    expect(meta.title).toEqual({
      absolute: 'Aircraft Detailing in California — 1 Shops (LA, San Diego & Bay Area) | Shiny Jets',
    });
    expect(meta.description).toBe(
      'Compare 1 aircraft & jet detailers in California across Van Nuys (KVNY), Chino (KCNO), San Diego (KMYF), San Jose (KSJC) & more. Request a custom quote online.',
    );
    expect(meta.alternates).toEqual({ canonical: `${SITE_URL}/aircraft-detailers/california` });
  });
});
