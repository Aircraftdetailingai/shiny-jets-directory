import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DIRECTORY_INDEPENDENCE_NOTICE } from '@/lib/directory-notice';
import {
  HOME_CTA_BODY,
  HOME_CTA_BUTTON,
  HOME_CTA_HEADING,
  HOME_DESCRIPTION,
  HOME_FAQS,
  HOME_H1,
  HOME_INTRO,
  HOME_TITLE,
} from '@/lib/homepage';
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

vi.mock('@/components/Globe', () => ({
  default: () => null,
}));

import HomePage, { metadata } from '@/app/page';

const AIRPORT: ResolvedAirport = {
  code: 'KCNO',
  name: 'Chino Airport',
  city: 'Chino',
  stateCode: 'CA',
  country: 'US',
};

const LISTING: Listing = {
  slug: 'shiny-jets',
  company: 'Shiny Jets',
  homeAirportRaw: 'KCNO',
  airport: AIRPORT,
};

function jsonLdBlocks(html: string): Array<Record<string, any>> {
  return Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)).map((match) =>
    JSON.parse(match[1]),
  );
}

function visibleHtml(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
}

describe('homepage SEO, FAQ, and detailer CTA', () => {
  beforeEach(() => {
    const listings = [LISTING];
    const airportPages = buildAirportPages(listings);
    const statePages = buildStatePages(listings, airportPages);
    getDirectoryData.mockReset();
    getDirectoryData.mockResolvedValue({ listings, airportPages, statePages });
  });

  it('exports the approved title and meta description for Open Graph and Twitter', () => {
    expect(metadata.title).toEqual({ absolute: HOME_TITLE });
    expect(metadata.description).toBe(HOME_DESCRIPTION);
    expect(metadata.openGraph).toMatchObject({ title: HOME_TITLE, description: HOME_DESCRIPTION });
    expect(metadata.twitter).toMatchObject({ title: HOME_TITLE, description: HOME_DESCRIPTION });
    expect(HOME_TITLE).toBe('Find an Aircraft Detailer Near You by Airport | Shiny Jets');
    expect(HOME_DESCRIPTION).toBe(
      'Find aircraft and jet detailers near you by airport or state. Request a custom detailing quote online, built by Shiny Jets in Chino, CA.',
    );
  });

  it('server-renders the H1, intro, FAQ, FAQPage JSON-LD, and signup CTA in the initial HTML', async () => {
    const html = visibleHtml(renderToStaticMarkup(await HomePage()));

    expect(html).toContain(`<h1`);
    expect(html).toContain(HOME_H1);
    expect(html).toContain(HOME_INTRO);
    expect(html).toContain(DIRECTORY_INDEPENDENCE_NOTICE);
    expect(html.indexOf(DIRECTORY_INDEPENDENCE_NOTICE)).toBeLessThan(html.indexOf('<h1'));
    expect(html).not.toContain('vetted');

    const faqStart = html.indexOf('id="homepage-faq"');
    const ctaStart = html.indexOf('id="homepage-detailer-cta"');
    expect(faqStart).toBeGreaterThan(-1);
    expect(ctaStart).toBeGreaterThan(faqStart);

    for (const faq of HOME_FAQS) {
      expect(html).toContain(faq.question);
      expect(html).toContain(faq.answer);
    }

    expect(html).toContain(HOME_CTA_HEADING);
    expect(html).toContain(HOME_CTA_BODY);
    expect(html).toContain(HOME_CTA_BUTTON);
    expect(html).toContain(`href="${CRM_URL}/signup"`);

    const blocks = jsonLdBlocks(html);
    expect(blocks).toHaveLength(1);
    const graph = blocks[0]['@graph'] as Array<Record<string, any>>;
    expect(graph.map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'WebPage', 'ItemList', 'FAQPage']);

    const website = graph.find((node) => node['@type'] === 'WebSite');
    const webpage = graph.find((node) => node['@type'] === 'WebPage');
    expect(website?.description).toBe(HOME_DESCRIPTION);
    expect(webpage?.name).toBe(HOME_TITLE);
    expect(webpage?.description).toBe(HOME_DESCRIPTION);
    expect(webpage?.url).toBe(SITE_URL);

    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    expect(faq?.mainEntity).toHaveLength(3);
    expect(faq?.mainEntity.map((item: { name: string }) => item.name)).toEqual(HOME_FAQS.map((item) => item.question));
    expect(faq?.mainEntity.map((item: { acceptedAnswer: { text: string } }) => item.acceptedAnswer.text)).toEqual(
      HOME_FAQS.map((item) => item.answer),
    );
  });
});
