import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DIRECTORY_INDEPENDENCE_NOTICE } from '@/lib/directory-notice';
import {
  CRM_URL,
  SITE_URL,
  buildAirportPages,
  buildStatePages,
  type Listing,
  type ResolvedAirport,
} from '@/lib/listings';
import {
  STATE_CTA_BODY,
  STATE_CTA_BUTTON,
  STATE_CTA_PRICING_LABEL,
  STATE_CTA_PRICING_URL,
  STATE_CTA_SIGNUP_URL,
  formatEnglishList,
  statePageCopy,
  statePageFaqs,
  topAirportsList,
} from '@/lib/state-page';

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

const AIRPORTS: Record<string, ResolvedAirport> = {
  kvny: { code: 'KVNY', name: 'Van Nuys Airport', city: 'Van Nuys', stateCode: 'CA', country: 'US' },
  kcno: { code: 'KCNO', name: 'Chino Airport', city: 'Chino', stateCode: 'CA', country: 'US' },
  kmyf: { code: 'KMYF', name: 'Montgomery-Gibbs Executive Airport', city: 'San Diego', stateCode: 'CA', country: 'US' },
  kpoc: { code: 'KPOC', name: 'Brackett Field', city: 'La Verne', stateCode: 'CA', country: 'US' },
  kajo: { code: 'KAJO', name: 'Corona Municipal Airport', city: 'Corona', stateCode: 'CA', country: 'US' },
  ksdm: { code: 'KSDM', name: 'Brown Field Municipal Airport', city: 'San Diego', stateCode: 'CA', country: 'US' },
  ksjc: { code: 'KSJC', name: 'Norman Y. Mineta San Jose International Airport', city: 'San Jose', stateCode: 'CA', country: 'US' },
  klvk: { code: 'KLVK', name: 'Livermore Municipal Airport', city: 'Livermore', stateCode: 'CA', country: 'US' },
  kopf: { code: 'KOPF', name: 'Miami-Opa Locka Executive Airport', city: 'Miami', stateCode: 'FL', country: 'US' },
  kvdf: { code: 'KVDF', name: 'Tampa Executive Airport', city: 'Tampa', stateCode: 'FL', country: 'US' },
  kdts: { code: 'KDTS', name: 'Destin Executive Airport', city: 'Destin', stateCode: 'FL', country: 'US' },
  kdal: { code: 'KDAL', name: 'Dallas Love Field', city: 'Dallas', stateCode: 'TX', country: 'US' },
  kelp: { code: 'KELP', name: 'El Paso International Airport', city: 'El Paso', stateCode: 'TX', country: 'US' },
  ksav: { code: 'KSAV', name: 'Savannah Hilton Head International Airport', city: 'Savannah', stateCode: 'GA', country: 'US' },
  ksbs: { code: 'KSBS', name: 'Steamboat Springs Bob Adams Field', city: 'Steamboat Springs', stateCode: 'CO', country: 'US' },
  kase: { code: 'KASE', name: 'Aspen-Pitkin County Airport (Sardy Field)', city: 'Aspen', stateCode: 'CO', country: 'US' },
};

function listing(slug: string, company: string, airport: ResolvedAirport): Listing {
  return { slug, company, homeAirportRaw: airport.code, airport };
}

function directoryFrom(listings: Listing[]) {
  const airportPages = buildAirportPages(listings);
  const statePages = buildStatePages(listings, airportPages);
  return { listings, airportPages, statePages };
}

async function renderPlace(place: string) {
  const element = await PlacePage({ params: Promise.resolve({ place }) });
  return renderToStaticMarkup(element).replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

function jsonLdBlocks(html: string): Array<Record<string, any>> {
  return Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).map((match) =>
    JSON.parse(match[1]),
  );
}

const CALIFORNIA = [
  listing('aero-shine', 'AERO SHINE', AIRPORTS.kvny),
  listing('fly-shiny', 'Fly Shiny', AIRPORTS.kcno),
  listing('shiny-jets', 'Shiny Jets', AIRPORTS.kcno),
  listing('amg', 'Aviation Maintenance Group', AIRPORTS.kcno),
  listing('sd-detail', 'Aircraft Detailing San Diego', AIRPORTS.kmyf),
  listing('leading-edge', 'Leading Edge', AIRPORTS.kmyf),
  listing('elite-jet', 'Elite Jet', AIRPORTS.kpoc),
  listing('riverside', 'Riverside Aircraft Detailing', AIRPORTS.kajo),
  listing('premier', 'Premier Aviation Ventures', AIRPORTS.ksdm),
  listing('precision', 'Precision Aero Detail', AIRPORTS.ksjc),
  listing('sitl', 'Sky is the Limit', AIRPORTS.klvk),
];

const FLORIDA = [
  listing('shefa', 'Shefa Sky Detailing', AIRPORTS.kopf),
  listing('avion', 'Avion JetCare', AIRPORTS.kvdf),
  listing('850', '850 Maintenance', AIRPORTS.kdts),
];

const TEXAS = [
  listing('renew', 'Renew Aero Solutions', AIRPORTS.kdal),
  listing('sparrow', 'SparrowHawk Mobile Detail', AIRPORTS.kelp),
];

describe('state page copy helpers', () => {
  it('formats airport lists with clean grammar', () => {
    expect(formatEnglishList([])).toBe('');
    expect(formatEnglishList(['Van Nuys (KVNY)'])).toBe('Van Nuys (KVNY)');
    expect(formatEnglishList(['Van Nuys (KVNY)', 'Chino (KCNO)'])).toBe('Van Nuys (KVNY) & Chino (KCNO)');
    expect(formatEnglishList(['Van Nuys (KVNY)', 'Chino (KCNO)', 'San Diego (KMYF)'])).toBe(
      'Van Nuys (KVNY), Chino (KCNO) & San Diego (KMYF)',
    );
  });

  it('ranks top airports by shop count, then code, and uses city plus code', () => {
    const { statePages } = directoryFrom(CALIFORNIA);
    const california = statePages.find((page) => page.slug === 'california')!;
    expect(topAirportsList(california.airports)).toBe('Chino (KCNO), San Diego (KMYF) & Corona (KAJO)');
  });

  it('uses the shared template, including singular shop grammar', () => {
    const georgia = directoryFrom([listing('soar', 'Soar Aviation', AIRPORTS.ksav)]).statePages[0];
    expect(statePageCopy(georgia)).toEqual({
      title: 'Aircraft Detailing in Georgia — 1 Local Shop & Quotes | Shiny Jets',
      description:
        'Find 1 aircraft detailing shop in Georgia serving Savannah (KSAV). Compare local jet & airplane detailers and request a custom quote online.',
      h1: 'Aircraft Detailing & Jet Detailers in Georgia',
      intro:
        'Browse 1 independent aircraft detailing shop based at airports across Georgia, including Savannah (KSAV). Open any listing to view services and send a quote request directly to the shop with your aircraft make, model, and home airport—no generic flat rates.',
    });

    const colorado = directoryFrom([
      listing('craft', 'Craft Detail', AIRPORTS.ksbs),
      listing('initial', 'Initial Contact', AIRPORTS.kase),
    ]).statePages[0];
    expect(statePageCopy(colorado).title).toBe('Aircraft Detailing in Colorado — 2 Local Shops & Quotes | Shiny Jets');
    expect(statePageCopy(colorado).description).toBe(
      'Find 2 aircraft detailing shops in Colorado serving Aspen (KASE) & Steamboat Springs (KSBS). Compare local jet & airplane detailers and request a custom quote online.',
    );
    expect(statePageCopy(colorado).intro).toContain('including Aspen (KASE) & Steamboat Springs (KSBS)');
  });

  it('omits airport clauses when a state page has no resolved airports', () => {
    const copy = statePageCopy({
      slug: 'nevada',
      stateName: 'Nevada',
      listings: [listing('solo', 'Solo Shop', AIRPORTS.ksav)],
      airports: [],
    });
    expect(copy.description).toBe(
      'Find 1 aircraft detailing shop in Nevada. Compare local jet & airplane detailers and request a custom quote online.',
    );
    expect(copy.intro).toBe(
      'Browse 1 independent aircraft detailing shop based at airports across Nevada. Open any listing to view services and send a quote request directly to the shop with your aircraft make, model, and home airport—no generic flat rates.',
    );
    expect(statePageFaqs('Nevada', '')[2].answer).toBe(
      'Most aircraft detailing businesses are mobile and travel directly to your hangar, ramp, or FBO at airports across Nevada. Include your airport code and hangar or FBO name in your quote request so the detailer can confirm ramp access and scheduling.',
    );
  });

  it('applies California, Florida, and Texas overrides with a live shop count', () => {
    const california = directoryFrom(CALIFORNIA).statePages.find((page) => page.slug === 'california')!;
    expect(statePageCopy(california).title).toBe(
      'Aircraft Detailing in California — 11 Shops (LA, San Diego & Bay Area) | Shiny Jets',
    );
    expect(statePageCopy(california).description).toContain('Compare 11 aircraft & jet detailers in California');
    expect(statePageCopy(california).intro).toContain('Browse 11 aircraft detailing shops across California');
    expect(statePageCopy(california).intro).toContain('Van Nuys (KVNY)');
    expect(statePageCopy(california).intro).toContain('Livermore (KLVK)');

    const florida = directoryFrom(FLORIDA).statePages.find((page) => page.slug === 'florida')!;
    expect(statePageCopy(florida).title).toBe('Aircraft Detailing in Florida — Jet & Airplane Detailers | Shiny Jets');
    expect(statePageCopy(florida).description).toContain('Miami-Opa Locka (KOPF), Tampa Executive (KVDF), and Destin (KDTS)');

    const texas = directoryFrom(TEXAS).statePages.find((page) => page.slug === 'texas')!;
    expect(statePageCopy(texas).title).toBe('Aircraft Detailing in Texas — Jet & Airplane Detailers | Shiny Jets');
    expect(statePageCopy(texas).intro).toContain('Dallas Love Field (KDAL) and El Paso International (KELP)');
  });

  it('does not claim Business top placement in the shop-owner CTA', () => {
    expect(STATE_CTA_BODY).not.toContain('top directory placement');
    expect(STATE_CTA_BODY).toContain('Lite ($39.95/mo) and Business ($89.95/mo or $899/yr)');
  });
});

describe('rendered state pages', () => {
  beforeEach(() => {
    getDirectoryData.mockReset();
    getDirectoryData.mockResolvedValue(directoryFrom([...CALIFORNIA, ...FLORIDA, ...TEXAS, listing('soar', 'Soar Aviation', AIRPORTS.ksav)]));
  });

  it.each([
    ['california', 'Aircraft Detailing in California — 11 Shops (LA, San Diego & Bay Area) | Shiny Jets'],
    ['florida', 'Aircraft Detailing in Florida — Jet & Airplane Detailers | Shiny Jets'],
    ['texas', 'Aircraft Detailing in Texas — Jet & Airplane Detailers | Shiny Jets'],
    ['georgia', 'Aircraft Detailing in Georgia — 1 Local Shop & Quotes | Shiny Jets'],
  ] as const)('renders SEO copy, FAQ schema, and the shop-owner CTA for %s', async (slug, title) => {
    const html = await renderPlace(slug);
    const { statePages } = directoryFrom([...CALIFORNIA, ...FLORIDA, ...TEXAS, listing('soar', 'Soar Aviation', AIRPORTS.ksav)]);
    const page = statePages.find((entry) => entry.slug === slug)!;
    const copy = statePageCopy(page);
    const faqs = statePageFaqs(page.stateName, topAirportsList(page.airports));

    expect(html).toContain(copy.h1);
    expect(html).toContain(copy.intro);
    expect(html).toContain(DIRECTORY_INDEPENDENCE_NOTICE);
    expect(html.indexOf(DIRECTORY_INDEPENDENCE_NOTICE)).toBeLessThan(html.indexOf('<h1'));
    expect(html).toContain('href="/aircraft-detailing-services"');
    expect(html).toContain('Aircraft Detailing Services, Explained for Owners and Operators');
    expect(html).toContain(`Airports in ${page.stateName}`);
    expect(html.indexOf(`Airports in ${page.stateName}`)).toBeLessThan(html.indexOf('id="state-faq"'));
    expect(html.indexOf('id="state-faq"')).toBeLessThan(html.indexOf('id="state-detailer-cta"'));

    for (const faq of faqs) {
      expect(html).toContain(faq.question);
      expect(html).toContain(faq.answer);
    }

    expect(html).toContain(`FOR AIRCRAFT DETAILERS IN ${page.stateName.toUpperCase()}`);
    expect(html).toContain(`Run an aircraft detailing shop in ${page.stateName}?`);
    expect(html).toContain(STATE_CTA_BODY);
    expect(html).toContain(STATE_CTA_BUTTON);
    expect(html).toContain(`href="${STATE_CTA_SIGNUP_URL}"`);
    expect(html).toContain(STATE_CTA_PRICING_LABEL);
    expect(html).toContain(`href="${STATE_CTA_PRICING_URL}"`);
    expect(html).not.toContain('top directory placement');

    const blocks = jsonLdBlocks(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual([
      'Organization',
      'ItemList',
      'BreadcrumbList',
      'FAQPage',
    ]);
    const faq = blocks[0]['@graph'].find((node: { '@type': string }) => node['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(3);
    expect(faq.mainEntity.map((item: { name: string }) => item.name)).toEqual(faqs.map((item) => item.question));
    expect(faq.mainEntity.map((item: { acceptedAnswer: { text: string } }) => item.acceptedAnswer.text)).toEqual(
      faqs.map((item) => item.answer),
    );

    const meta = await generateMetadata({ params: Promise.resolve({ place: slug }) });
    expect(meta.title).toEqual({ absolute: title });
    expect(meta.description).toBe(copy.description);
    expect(meta.alternates).toEqual({ canonical: `${SITE_URL}/aircraft-detailers/${slug}` });
    expect(meta.openGraph).toMatchObject({ title, description: copy.description });
  });

  it('leaves unenriched airport pages on the original layout', async () => {
    getDirectoryData.mockResolvedValue(directoryFrom([listing('soar', 'Soar Aviation', AIRPORTS.ksav)]));
    const html = await renderPlace('ksav');
    expect(html).toContain('Aircraft Detailers at Savannah Hilton Head International Airport (KSAV)');
    expect(html).toContain('with KSAV as their home airport');
    expect(html).not.toContain('id="state-faq"');
    expect(html).not.toContain('id="state-detailer-cta"');
    expect(html).not.toContain('FAQPage');
    expect(html).not.toContain(`${CRM_URL}/signup`);
    expect(html).not.toContain('href="/aircraft-detailing-services"');
    expect(html).not.toContain(DIRECTORY_INDEPENDENCE_NOTICE);

    const meta = await generateMetadata({ params: Promise.resolve({ place: 'ksav' }) });
    expect(meta.title).toEqual({
      absolute: 'Aircraft Detailers at Savannah Hilton Head International Airport (KSAV) | Shiny Jets Directory',
    });
  });
});
