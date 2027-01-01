import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  SERVICES_BOOTS_HEADING,
  SERVICES_BOOTS_ITEMS,
  SERVICES_CABIN_BODY,
  SERVICES_CABIN_HEADING,
  SERVICES_DESCRIPTION,
  SERVICES_EXTERIOR_HEADING,
  SERVICES_EXTERIOR_ITEMS,
  SERVICES_FAQS,
  SERVICES_FIND_HEADING,
  SERVICES_H1,
  SERVICES_INTRO,
  SERVICES_OWNER_CTA,
  SERVICES_OWNER_CTA_HREF,
  SERVICES_PAINT_HEADING,
  SERVICES_PAINT_ITEMS,
  SERVICES_PATH,
  SERVICES_PRICING_BODY,
  SERVICES_PRICING_HEADING,
  SERVICES_SHOP_CTA,
  SERVICES_SHOP_CTA_HREF,
  SERVICES_TITLE,
} from '@/lib/aircraft-detailing-services';
import { HOME_FAQS } from '@/lib/homepage';
import {
  CRM_URL,
  SITE_URL,
  buildAirportPages,
  buildStatePages,
  type Listing,
  type ResolvedAirport,
} from '@/lib/listings';

const { getDirectoryData } = vi.hoisted(() => ({
  getDirectoryData: vi.fn(),
}));

vi.mock('@/lib/listings', async () => {
  const actual = await vi.importActual<typeof import('@/lib/listings')>('@/lib/listings');
  return { ...actual, getDirectoryData };
});

import AircraftDetailingServicesPage, { metadata } from '@/app/aircraft-detailing-services/page';
import sitemap from '@/app/sitemap';

const AIRPORTS: Record<string, ResolvedAirport> = {
  kvny: { code: 'KVNY', name: 'Van Nuys Airport', city: 'Van Nuys', stateCode: 'CA', country: 'US' },
  kdal: { code: 'KDAL', name: 'Dallas Love Field', city: 'Dallas', stateCode: 'TX', country: 'US' },
  ksav: { code: 'KSAV', name: 'Savannah Hilton Head International Airport', city: 'Savannah', stateCode: 'GA', country: 'US' },
};

function listing(slug: string, company: string, airport: ResolvedAirport): Listing {
  return { slug, company, homeAirportRaw: airport.code, airport };
}

function directoryFrom(listings: Listing[]) {
  const airportPages = buildAirportPages(listings);
  const statePages = buildStatePages(listings, airportPages);
  return { listings, airportPages, statePages };
}

function jsonLdBlocks(html: string): Array<Record<string, any>> {
  return Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).map((match) =>
    JSON.parse(match[1]),
  );
}

function visibleHtml(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

const SAMPLE = [
  listing('aero-shine', 'AERO SHINE', AIRPORTS.kvny),
  listing('renew', 'Renew Aero Solutions', AIRPORTS.kdal),
  listing('soar', 'Soar Aviation', AIRPORTS.ksav),
];

describe('aircraft detailing services page', () => {
  beforeEach(() => {
    getDirectoryData.mockReset();
    getDirectoryData.mockResolvedValue(directoryFrom(SAMPLE));
  });

  it('exports the approved title and meta description', () => {
    expect(metadata.title).toEqual({ absolute: SERVICES_TITLE });
    expect(metadata.description).toBe(SERVICES_DESCRIPTION);
    expect(metadata.alternates).toEqual({ canonical: SERVICES_PATH });
    expect(SERVICES_TITLE).toBe('Aircraft Detailing Services Explained: What Owners Should Know');
    expect(SERVICES_DESCRIPTION).toBe(
      'Learn what washes, brightwork, paint protection, de-ice boot care and cabin detailing include, then request a custom quote from an aircraft detailer at your airport.',
    );
  });

  it('renders the approved copy, FAQ schema, state links, search box, and CTAs', async () => {
    const html = visibleHtml(renderToStaticMarkup(await AircraftDetailingServicesPage()));

    expect(html).toContain(SERVICES_H1);
    expect(html).toContain(SERVICES_INTRO);
    expect(html).toContain(SERVICES_EXTERIOR_HEADING);
    for (const item of SERVICES_EXTERIOR_ITEMS) {
      expect(html).toContain(item.label);
      expect(html).toContain(item.text);
    }
    expect(html).toContain(SERVICES_PAINT_HEADING);
    for (const item of SERVICES_PAINT_ITEMS) expect(html).toContain(item);
    expect(html).toContain(SERVICES_BOOTS_HEADING);
    for (const item of SERVICES_BOOTS_ITEMS) {
      if (item.label) expect(html).toContain(item.label);
      expect(html).toContain(item.text);
    }
    expect(html).toContain(SERVICES_CABIN_HEADING);
    expect(html).toContain(SERVICES_CABIN_BODY);
    expect(html).toContain(SERVICES_PRICING_HEADING);
    expect(html).toContain(SERVICES_PRICING_BODY);
    expect(html).toContain(SERVICES_FIND_HEADING);
    expect(html).toContain('placeholder="Airport code, name, or city (KTEB, Teterboro, Chino)"');
    expect(html).toContain('href="/aircraft-detailers/california"');
    expect(html).toContain('href="/aircraft-detailers/texas"');
    expect(html).toContain('href="/aircraft-detailers/georgia"');
    expect(html).toContain(SERVICES_OWNER_CTA);
    expect(html).toContain(`href="${SERVICES_OWNER_CTA_HREF}"`);
    expect(html).toContain(SERVICES_SHOP_CTA);
    expect(html).toContain(`href="${SERVICES_SHOP_CTA_HREF}"`);
    expect(SERVICES_SHOP_CTA_HREF).toBe(`${CRM_URL}/signup`);

    for (const faq of SERVICES_FAQS) {
      expect(html).toContain(faq.question);
      expect(html).toContain(faq.answer);
    }

    const blocks = jsonLdBlocks(html);
    expect(blocks).toHaveLength(1);
    const faq = blocks[0]['@graph'].find((node: { '@type': string }) => node['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(2);
    expect(faq.mainEntity.map((item: { name: string }) => item.name)).toEqual(SERVICES_FAQS.map((item) => item.question));
    expect(faq.mainEntity.map((item: { acceptedAnswer: { text: string } }) => item.acceptedAnswer.text)).toEqual(
      SERVICES_FAQS.map((item) => item.answer),
    );

    expect(html).not.toMatch(/\$\d/);
    expect(html.toLowerCase()).not.toContain('acetone');
    expect(html).not.toMatch(/Rupes|Sky Glide|UDetailers|Sparrowhawk|ADA/);
  });

  it('does not change the homepage listing FAQ copy', () => {
    expect(HOME_FAQS).toHaveLength(3);
    expect(HOME_FAQS[0].question).toBe('How do I get an aircraft detailing quote from a listed detailer?');
  });

  it('includes the services page in the sitemap', async () => {
    const entries = await sitemap();
    expect(entries.map((entry) => entry.url)).toContain(`${SITE_URL}${SERVICES_PATH}`);
  });
});
