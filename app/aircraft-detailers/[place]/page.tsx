import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AirportEnrichment from '@/components/AirportEnrichment';
import DirectoryIndependenceNotice from '@/components/DirectoryIndependenceNotice';
import ListingLinks from '@/components/ListingLinks';
import {
  enrichedPlaceDescription,
  enrichedPlaceTitle,
  getAirportEnrichment,
  standardPlaceDescription,
  standardPlaceTitle,
} from '@/lib/airport-enrichment';
import { getDirectoryData, SITE_URL, ORG_JSONLD, US_STATE_NAMES, stateSlug, type AirportPage, type StatePage } from '@/lib/listings';
import { SERVICES_PATH, SERVICES_STATE_LINK_LABEL } from '@/lib/aircraft-detailing-services';
import {
  STATE_CTA_BODY,
  STATE_CTA_BUTTON,
  STATE_CTA_PRICING_LABEL,
  STATE_CTA_PRICING_URL,
  STATE_CTA_SIGNUP_URL,
  stateCtaEyebrow,
  stateCtaHeadline,
  stateFaqJsonLd,
  statePageCopy,
  statePageFaqs,
  topAirportsList,
} from '@/lib/state-page';

export const revalidate = 300;
export const dynamicParams = true;

async function resolvePlace(place: string): Promise<
  { kind: 'state'; page: StatePage } | { kind: 'airport'; page: AirportPage; state: StatePage | null } | null
> {
  const slug = place.toLowerCase();
  const { statePages, airportPages } = await getDirectoryData();
  const st = statePages.find((s) => s.slug === slug);
  if (st && st.listings.length > 0) return { kind: 'state', page: st };
  const ap = airportPages.find((a) => a.slug === slug);
  if (ap && ap.listings.length > 0) {
    const sc = ap.airport.stateCode;
    const state = sc ? statePages.find((s) => s.slug === stateSlug(US_STATE_NAMES[sc])) || null : null;
    return { kind: 'airport', page: ap, state };
  }
  return null;
}

function airportLabel(a: AirportPage) {
  return `${a.airport.name} (${a.airport.code})`;
}

export async function generateStaticParams() {
  const { statePages, airportPages } = await getDirectoryData();
  return [...statePages.map((s) => ({ place: s.slug })), ...airportPages.map((a) => ({ place: a.slug }))];
}

export async function generateMetadata({ params }: { params: Promise<{ place: string }> }): Promise<Metadata> {
  const { place } = await params;
  const r = await resolvePlace(place);
  if (!r) return { title: 'Not Found | Shiny Jets Directory', robots: { index: false } };
  const url = `${SITE_URL}/aircraft-detailers/${r.page.slug}`;
  const n = r.page.listings.length;
  const where = r.kind === 'state' ? r.page.stateName : airportLabel(r.page);
  const enriched = r.kind === 'airport' && getAirportEnrichment(r.page.slug);
  const stateCopy = r.kind === 'state' ? statePageCopy(r.page) : null;
  const title = stateCopy ? stateCopy.title : enriched ? enrichedPlaceTitle(where) : standardPlaceTitle(r.kind, where);
  const description = stateCopy
    ? stateCopy.description
    : enriched
      ? enrichedPlaceDescription(n, where)
      : standardPlaceDescription(r.kind, n, where);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'Shiny Jets Directory', type: 'website' },
  };
}

export default async function PlacePage({ params }: { params: Promise<{ place: string }> }) {
  const { place } = await params;
  const r = await resolvePlace(place);
  if (!r) notFound();

  const url = `${SITE_URL}/aircraft-detailers/${r.page.slug}`;
  const listings = r.page.listings;
  const stateCopy = r.kind === 'state' ? statePageCopy(r.page) : null;
  const h1 = r.kind === 'state'
    ? statePageCopy(r.page).h1
    : `Aircraft Detailers at ${r.page.airport.name} (${r.page.airport.code})`;

  const crumbs: { name: string; item: string }[] = [{ name: 'Shiny Jets Directory', item: SITE_URL }];
  if (r.kind === 'state') crumbs.push({ name: r.page.stateName, item: url });
  else {
    if (r.state) crumbs.push({ name: r.state.stateName, item: `${SITE_URL}/aircraft-detailers/${r.state.slug}` });
    crumbs.push({ name: `${r.page.airport.code}`, item: url });
  }

  // Links to other pages in the same state.
  const siblings: { href: string; label: string }[] = [];
  if (r.kind === 'state') {
    for (const a of r.page.airports) siblings.push({ href: `/aircraft-detailers/${a.slug}`, label: airportLabel(a) });
  } else if (r.state) {
    siblings.push({ href: `/aircraft-detailers/${r.state.slug}`, label: `All of ${r.state.stateName}` });
    for (const a of r.state.airports) if (a.slug !== r.page.slug) siblings.push({ href: `/aircraft-detailers/${a.slug}`, label: airportLabel(a) });
  }

  const enrichment = r.kind === 'airport' ? getAirportEnrichment(r.page.slug) : null;
  const faqs = r.kind === 'state' ? statePageFaqs(r.page.stateName, topAirportsList(r.page.airports)) : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_JSONLD,
      {
        '@type': 'ItemList',
        name: h1,
        url,
        numberOfItems: listings.length,
        itemListElement: listings.map((l, i) => ({
          '@type': 'ListItem', position: i + 1, name: l.company, url: `${SITE_URL}/detailer/${l.slug}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })),
      },
      ...(faqs.length > 0 ? [stateFaqJsonLd(faqs)] : []),
    ],
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="border-b border-white/10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2.5">
            <img src="/logos/shiny-jets-dark.png" alt="Shiny Jets" className="h-8 object-contain" />
          </a>
          <a href="/" className="text-xs text-white/60 hover:text-white">&larr; Back to directory</a>
        </div>
        {r.kind === 'state' && (
          <DirectoryIndependenceNotice className="max-w-5xl mx-auto px-6 pb-3 text-xs text-white/60" />
        )}
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8 md:py-12">
        <nav aria-label="Breadcrumb" className="text-xs text-white/40 mb-4">
          {crumbs.map((c, i) => (
            <span key={c.item}>
              {i > 0 && ' / '}
              {i < crumbs.length - 1 ? <a href={c.item.replace(SITE_URL, '') || '/'} className="hover:text-white/70">{c.name}</a> : <span>{c.name}</span>}
            </span>
          ))}
        </nav>
        <h1 className="text-3xl md:text-4xl font-light tracking-tight mb-3">{h1}</h1>
        <p className="text-white/60 mb-8">
          {r.kind === 'state' && stateCopy
            ? stateCopy.intro
            : r.kind === 'airport'
              ? `${listings.length} aircraft detailer${listings.length === 1 ? '' : 's'} listed in the Shiny Jets directory with ${r.page.airport.code} as their home airport. Open a listing to request a quote.`
              : null}
        </p>
        {r.kind === 'state' && (
          <p className="text-sm text-white/60 mb-8">
            <a href={SERVICES_PATH} className="text-blue-400 hover:text-blue-300">{SERVICES_STATE_LINK_LABEL}</a>
          </p>
        )}
        <ListingLinks listings={listings} />
        {enrichment && r.kind === 'airport' && (
          <AirportEnrichment
            enrichment={enrichment}
            listings={listings}
            airportName={r.page.airport.name || enrichment.airportFacts.name}
            airportCode={r.page.airport.code}
          />
        )}
        {siblings.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-light mb-3">{r.kind === 'state' ? `Airports in ${r.page.stateName}` : `More in ${r.state?.stateName}`}</h2>
            <ul className="flex flex-wrap gap-2">
              {siblings.map((s) => (
                <li key={s.href}><a href={s.href} className="inline-block px-3 py-1.5 text-xs rounded-full border border-white/10 text-white/80 hover:bg-white/5">{s.label}</a></li>
              ))}
            </ul>
          </section>
        )}
        {r.kind === 'state' && faqs.length > 0 && (
          <section id="state-faq" aria-labelledby="state-faq-heading" className="mt-10">
            <h2 id="state-faq-heading" className="text-lg font-light mb-6">Frequently asked questions</h2>
            <div className="space-y-6">
              {faqs.map((faq) => (
                <article key={faq.question}>
                  <h3 className="text-base font-medium text-white mb-2">{faq.question}</h3>
                  <p className="text-sm leading-relaxed text-white/60">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>
        )}
        {r.kind === 'state' && (
          <section id="state-detailer-cta" aria-labelledby="state-detailer-cta-heading" className="mt-10">
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
              <p className="text-[11px] uppercase tracking-wider text-white/40 mb-3">{stateCtaEyebrow(r.page.stateName)}</p>
              <h2 id="state-detailer-cta-heading" className="text-lg font-light tracking-tight mb-3">{stateCtaHeadline(r.page.stateName)}</h2>
              <p className="text-sm leading-relaxed text-white/60 max-w-3xl mb-6">{STATE_CTA_BODY}</p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href={STATE_CTA_SIGNUP_URL}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-600 transition-colors"
                >
                  {STATE_CTA_BUTTON}
                </a>
                <a
                  href={STATE_CTA_PRICING_URL}
                  className="inline-flex items-center justify-center text-sm text-white/70 underline decoration-white/30 hover:text-white hover:decoration-white"
                >
                  {STATE_CTA_PRICING_LABEL}
                </a>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
