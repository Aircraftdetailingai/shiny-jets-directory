import type { Metadata } from 'next';
import DirectorySearchForm from '@/components/DirectorySearchForm';
import {
  SERVICES_BOOTS_HEADING,
  SERVICES_BOOTS_ITEMS,
  SERVICES_CABIN_BODY,
  SERVICES_CABIN_HEADING,
  SERVICES_DESCRIPTION,
  SERVICES_EXTERIOR_HEADING,
  SERVICES_EXTERIOR_ITEMS,
  SERVICES_FAQ_HEADING,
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
  SERVICES_SHOP_CTA_BUTTON,
  SERVICES_SHOP_CTA_HREF,
  SERVICES_TITLE,
  servicesFaqJsonLd,
} from '@/lib/aircraft-detailing-services';
import { getDirectoryData, ORG_JSONLD, SITE_URL } from '@/lib/listings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: SERVICES_TITLE },
  description: SERVICES_DESCRIPTION,
  alternates: { canonical: SERVICES_PATH },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}${SERVICES_PATH}`,
    siteName: 'Shiny Jets Directory',
    title: SERVICES_TITLE,
    description: SERVICES_DESCRIPTION,
  },
  twitter: { card: 'summary', title: SERVICES_TITLE, description: SERVICES_DESCRIPTION },
};

export default async function AircraftDetailingServicesPage() {
  const { statePages } = await getDirectoryData();
  const url = `${SITE_URL}${SERVICES_PATH}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_JSONLD,
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: SERVICES_TITLE,
        description: SERVICES_DESCRIPTION,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': ORG_JSONLD['@id'] },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Shiny Jets Directory', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: SERVICES_H1, item: url },
        ],
      },
      servicesFaqJsonLd(),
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
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8 md:py-12">
        <nav aria-label="Breadcrumb" className="text-xs text-white/40 mb-4">
          <a href="/" className="hover:text-white/70">Shiny Jets Directory</a>
          {' / '}
          <span>{SERVICES_H1}</span>
        </nav>
        <h1 className="text-3xl md:text-4xl font-light tracking-tight mb-3">{SERVICES_H1}</h1>
        <p className="text-white/60 mb-10">{SERVICES_INTRO}</p>

        <section className="mb-10">
          <h2 className="text-lg font-light mb-4">{SERVICES_EXTERIOR_HEADING}</h2>
          <ul className="space-y-4">
            {SERVICES_EXTERIOR_ITEMS.map((item) => (
              <li key={item.label}>
                <p className="text-sm leading-relaxed text-white/60">
                  <span className="font-medium text-white">{item.label}:</span> {item.text}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-light mb-4">{SERVICES_PAINT_HEADING}</h2>
          <ul className="space-y-4">
            {SERVICES_PAINT_ITEMS.map((item) => (
              <li key={item}>
                <p className="text-sm leading-relaxed text-white/60">{item}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-light mb-4">{SERVICES_BOOTS_HEADING}</h2>
          <ul className="space-y-4">
            {SERVICES_BOOTS_ITEMS.map((item) => (
              <li key={item.text}>
                <p className="text-sm leading-relaxed text-white/60">
                  {item.label ? (
                    <>
                      <span className="font-medium text-white">{item.label}:</span> {item.text}
                    </>
                  ) : (
                    item.text
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-light mb-4">{SERVICES_CABIN_HEADING}</h2>
          <p className="text-sm leading-relaxed text-white/60">{SERVICES_CABIN_BODY}</p>
        </section>

        <section className="mb-10">
          <h2 className="text-lg font-light mb-4">{SERVICES_PRICING_HEADING}</h2>
          <p className="text-sm leading-relaxed text-white/60">{SERVICES_PRICING_BODY}</p>
        </section>

        <section id="find-detailer" aria-labelledby="find-detailer-heading" className="mb-10">
          <h2 id="find-detailer-heading" className="text-lg font-light mb-4">{SERVICES_FIND_HEADING}</h2>
          <div className="mb-6">
            <DirectorySearchForm />
          </div>
          {statePages.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {statePages.map((s) => (
                <li key={s.slug}>
                  <a
                    href={`/aircraft-detailers/${s.slug}`}
                    className="inline-block px-3 py-1.5 text-xs rounded-full border border-white/10 text-white/80 hover:bg-white/5"
                  >
                    {s.stateName}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="services-faq" aria-labelledby="services-faq-heading" className="mb-10">
          <h2 id="services-faq-heading" className="text-lg font-light mb-6">{SERVICES_FAQ_HEADING}</h2>
          <div className="space-y-6">
            {SERVICES_FAQS.map((faq) => (
              <article key={faq.question}>
                <h3 className="text-base font-medium text-white mb-2">{faq.question}</h3>
                <p className="text-sm leading-relaxed text-white/60">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="services-owner-cta" aria-labelledby="services-owner-cta-heading" className="mb-10">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
            <h2 id="services-owner-cta-heading" className="text-lg font-light tracking-tight mb-6">{SERVICES_OWNER_CTA}</h2>
            <a
              href={SERVICES_OWNER_CTA_HREF}
              className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-600 transition-colors"
            >
              Find your airport
            </a>
          </div>
        </section>

        <section id="services-shop-cta" aria-labelledby="services-shop-cta-heading">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
            <h2 id="services-shop-cta-heading" className="text-lg font-light tracking-tight mb-6">{SERVICES_SHOP_CTA}</h2>
            <a
              href={SERVICES_SHOP_CTA_HREF}
              className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-600 transition-colors"
            >
              {SERVICES_SHOP_CTA_BUTTON}
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
