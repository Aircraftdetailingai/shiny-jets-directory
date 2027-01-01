import type { Metadata } from 'next';
import DirectoryClient from '@/components/DirectoryClient';
import DirectoryIndependenceNotice from '@/components/DirectoryIndependenceNotice';
import ListingLinks from '@/components/ListingLinks';
import {
  HOME_CTA_BODY,
  HOME_CTA_BUTTON,
  HOME_CTA_HEADING,
  HOME_DESCRIPTION,
  HOME_FAQS,
  HOME_TITLE,
  homepageFaqJsonLd,
} from '@/lib/homepage';
import { CRM_URL, getDirectoryData, SITE_URL, ORG_JSONLD } from '@/lib/listings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: SITE_URL, siteName: 'Shiny Jets Directory', title: HOME_TITLE, description: HOME_DESCRIPTION },
  twitter: { card: 'summary', title: HOME_TITLE, description: HOME_DESCRIPTION },
};

export default async function HomePage() {
  const { listings, statePages, airportPages } = await getDirectoryData();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_JSONLD,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Shiny Jets Directory',
        description: HOME_DESCRIPTION,
        publisher: { '@id': ORG_JSONLD['@id'] },
      },
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: HOME_TITLE,
        description: HOME_DESCRIPTION,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': ORG_JSONLD['@id'] },
      },
      {
        '@type': 'ItemList',
        name: 'Aircraft detailers listed in the Shiny Jets directory',
        numberOfItems: listings.length,
        itemListElement: listings.map((l, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: l.company,
          url: `${SITE_URL}/detailer/${l.slug}`,
        })),
      },
      homepageFaqJsonLd(),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <DirectoryIndependenceNotice className="bg-[#0a0e1a] text-white/60 text-xs text-center px-6 py-2 border-b border-white/5" />
      <DirectoryClient />
      <section className="bg-[#0a0e1a] text-white border-t border-white/5">
        <div className="max-w-5xl mx-auto px-6 py-10">
          {statePages.length > 0 && (
            <>
              <h2 className="text-lg font-light mb-3">Browse by state</h2>
              <ul className="flex flex-wrap gap-2 mb-6">
                {statePages.map((s) => (
                  <li key={s.slug}><a href={`/aircraft-detailers/${s.slug}`} className="inline-block px-3 py-1.5 text-xs rounded-full border border-white/10 text-white/80 hover:bg-white/5">{s.stateName}</a></li>
                ))}
              </ul>
            </>
          )}
          {airportPages.length > 0 && (
            <>
              <h2 className="text-lg font-light mb-3">Browse by airport</h2>
              <ul className="flex flex-wrap gap-2 mb-8">
                {airportPages.map((a) => (
                  <li key={a.slug}><a href={`/aircraft-detailers/${a.slug}`} className="inline-block px-3 py-1.5 text-xs rounded-full border border-white/10 text-white/80 hover:bg-white/5">{a.airport.code}</a></li>
                ))}
              </ul>
            </>
          )}
          <h2 className="text-lg font-light mb-3">All listed aircraft detailers</h2>
          <ListingLinks listings={listings} />
        </div>
      </section>

      <section id="homepage-faq" aria-labelledby="homepage-faq-heading" className="bg-[#0a0e1a] text-white border-t border-white/5">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <h2 id="homepage-faq-heading" className="text-lg font-light mb-6">Frequently asked questions</h2>
          <div className="space-y-6">
            {HOME_FAQS.map((faq) => (
              <article key={faq.question}>
                <h3 className="text-base font-medium text-white mb-2">{faq.question}</h3>
                <p className="text-sm leading-relaxed text-white/60">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="homepage-detailer-cta" aria-labelledby="homepage-detailer-cta-heading" className="bg-[#0a0e1a] text-white border-t border-white/5">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
            <h2 id="homepage-detailer-cta-heading" className="text-lg font-light tracking-tight mb-3">{HOME_CTA_HEADING}</h2>
            <p className="text-sm leading-relaxed text-white/60 max-w-3xl mb-6">{HOME_CTA_BODY}</p>
            <a
              href={`${CRM_URL}/signup`}
              className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-600 transition-colors"
            >
              {HOME_CTA_BUTTON}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
