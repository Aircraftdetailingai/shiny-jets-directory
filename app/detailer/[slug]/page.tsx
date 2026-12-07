import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { lookupAirport, realText, ORG_JSONLD, isPublicDirectoryDetailer } from '@/lib/listings';

const CRM_URL = process.env.NEXT_PUBLIC_CRM_URL || 'https://crm.shinyjets.com';
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://directory.shinyjets.com';

interface Detailer {
  id: string;
  company: string;
  name: string;
  logo_url?: string;
  plan: string;
  home_airport?: string;
  country?: string;
  description?: string;
  certifications?: string[];
  verified_finish?: boolean;
  insured?: boolean;
  insurer?: string;
  online_booking?: boolean;
  website_url?: string;
  phone?: string;
  theme_primary?: string;
  services?: { name: string; description?: string }[];
  review_count?: number;
  avg_rating?: number | null;
  slug: string;
  redirect_to?: string | null;
}

async function fetchDetailer(slug: string): Promise<Detailer | null> {
  try {
    const res = await fetch(`${CRM_URL}/api/detailers/profile/${slug}`, {
      cache: 'no-store', // hidden listings must disappear immediately
    });
    if (!res.ok) return null;
    const data = await res.json();
    const detailer: Detailer | null = data.detailer || null;
    if (!detailer) return null;
    // The profile payload omits gate columns. Confirm Business eligibility
    // from the row; an ineligible shop is a 404.
    if (!(await isPublicDirectoryDetailer(detailer.id))) return null;
    return detailer;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const detailer = await fetchDetailer(slug);
  if (!detailer) {
    return { title: 'Detailer Not Found | Shiny Jets Directory' };
  }

  const company = realText(detailer.company);
  const airport = await lookupAirport(detailer.home_airport);
  const airportLabel = airport?.name ? `${airport.name} (${airport.code})` : null;
  const locationLabel = airport?.city ? [airport.city, airport.stateCode].filter(Boolean).join(', ') : null;

  // Blank business name: never print "null"/"undefined"; keep it out of the index.
  if (!company) {
    return {
      title: { absolute: 'Aircraft Detailer | Shiny Jets Directory' },
      robots: { index: false, follow: true },
    };
  }

  const title = `${company} — Aircraft Detailing${airport?.name ? ` at ${airport.name}` : ''} | Shiny Jets Directory`;
  const description = `${company} is listed in the Shiny Jets aircraft detailer directory${airportLabel ? ` with a home airport of ${airportLabel}${locationLabel ? `, ${locationLabel}` : ''}` : ''}. ${detailer.online_booking ? 'Book online or request' : 'Request'} a quote.`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `${SITE_URL}/detailer/${slug}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/detailer/${slug}`,
      siteName: 'Shiny Jets Directory',
      type: 'website',
      images: detailer.logo_url ? [{ url: detailer.logo_url }] : undefined,
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default async function DetailerProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detailer = await fetchDetailer(slug);

  if (!detailer) {
    notFound();
  }

  // Renamed slug (e.g. /detailer/rick -> /detailer/premier-aviation-ventures)
  if (detailer.redirect_to && detailer.redirect_to !== slug) {
    permanentRedirect(`/detailer/${detailer.redirect_to}`);
  }

  const company = realText(detailer.company);
  const displayName = company || 'Aircraft Detailer';
  const airport = await lookupAirport(detailer.home_airport);
  const planLabel = detailer.plan === 'enterprise' ? 'Enterprise Partner'
    : detailer.plan === 'business' ? 'Business'
    : detailer.plan === 'pro' ? 'Pro Member'
    : 'Member';

  const profileUrl = `${SITE_URL}/detailer/${slug}`;
  const requestUrl = `${CRM_URL}/request/${slug}`;
  const placeLabel = airport?.city ? [airport.city, airport.stateCode].filter(Boolean).join(', ') : null;

  // Only real values; no hard-coded price range, no empty offers.
  const jsonLd = company ? {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': profileUrl,
    name: company,
    description: realText(detailer.description) || `${company} is an aircraft detailer listed in the Shiny Jets directory${airport?.name ? `, based at ${airport.name}` : ''}.`,
    url: profileUrl,
    image: realText(detailer.logo_url) || undefined,
    telephone: realText(detailer.phone) || undefined,
    address: airport?.city ? {
      '@type': 'PostalAddress',
      addressLocality: airport.city,
      addressRegion: airport.stateCode || undefined,
      addressCountry: airport.country || realText(detailer.country) || undefined,
    } : undefined,
    areaServed: airport?.name ? {
      '@type': 'Airport',
      name: airport.name,
      identifier: airport.code,
      ...(airport.code.length === 4 ? { icaoCode: airport.code } : {}),
    } : undefined,
    serviceType: 'Aircraft Detailing',
    parentOrganization: ORG_JSONLD,
    aggregateRating: detailer.avg_rating && detailer.review_count ? {
      '@type': 'AggregateRating',
      ratingValue: detailer.avg_rating,
      reviewCount: detailer.review_count,
    } : undefined,
  } : null;

  const themeColor = detailer.theme_primary || '#0081b8';

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      {/* Header */}
      <header className="border-b border-white/10 bg-[#0a0e1a]/90 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <a href="https://shinyjets.com" className="flex items-center gap-2.5">
            <img src="/logos/shiny-jets-dark.png" alt="Shiny Jets" className="h-8 object-contain" />
            <span className="text-white font-semibold tracking-tight">Shiny Jets</span>
          </a>
          <a href="/" className="text-xs text-white/60 hover:text-white">&larr; Back to directory</a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 md:py-12">
        {/* Hero */}
        <section className="flex flex-col md:flex-row items-start gap-6 mb-10">
          <div className="shrink-0">
            {detailer.logo_url ? (
              <img
                src={detailer.logo_url}
                alt={`${displayName} logo`}
                className="w-24 h-24 md:w-32 md:h-32 rounded-2xl object-contain border border-white/10 bg-[#0d1520]"
              />
            ) : (
              <div
                className="w-24 h-24 md:w-32 md:h-32 rounded-2xl flex items-center justify-center text-4xl font-bold text-white"
                style={{ background: `${themeColor}33`, color: themeColor }}
              >
                {displayName.charAt(0)}
              </div>
            )}
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl md:text-4xl font-light tracking-tight">{displayName}</h1>
              <span className="px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-full border border-white/20 text-white/70">
                {planLabel}
              </span>
            </div>

            {airport?.name && (
              <p className="text-white/60 mb-3">
                <span className="text-white/80 font-medium">{airport.name}</span>
                <span className="text-white/40"> ({airport.code})</span>
                {placeLabel && <span className="text-white/40"> &middot; {placeLabel}</span>}
              </p>
            )}

            {detailer.avg_rating && detailer.review_count ? (
              <div className="flex items-center gap-2 mb-4">
                <span className="text-yellow-400 text-sm">{'★'.repeat(Math.round(detailer.avg_rating))}{'☆'.repeat(5 - Math.round(detailer.avg_rating))}</span>
                <span className="text-white/60 text-sm">{detailer.avg_rating.toFixed(1)} ({detailer.review_count} review{detailer.review_count !== 1 ? 's' : ''})</span>
              </div>
            ) : null}

            {/* Badges */}
            <div className="flex flex-wrap gap-2 mb-4">
              {detailer.online_booking && (
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-green-500/10 border border-green-500/30 text-green-400">
                  Online Booking
                </span>
              )}
              {detailer.insured && (
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400">
                  Insured
                </span>
              )}
              {detailer.verified_finish && (
                <span className="px-3 py-1 text-xs font-medium rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-400">
                  Verified Finish
                </span>
              )}
            </div>

            <a
              href={requestUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-white text-sm transition-opacity hover:opacity-90"
              style={{ background: themeColor }}
            >
              Request a Quote &rarr;
            </a>
          </div>
        </section>

        {/* Description */}
        {detailer.description && (
          <section className="mb-10">
            <h2 className="text-xs uppercase tracking-widest text-white/40 mb-3">About</h2>
            <p className="text-white/80 text-base leading-relaxed max-w-3xl">{detailer.description}</p>
          </section>
        )}

        {/* Services */}
        <section className="mb-10">
          <h2 className="text-xs uppercase tracking-widest text-white/40 mb-3">Services</h2>
          {detailer.services && detailer.services.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {detailer.services.map((s, i) => (
                <div key={i} className="bg-white/[0.03] border border-white/10 rounded-lg p-4">
                  <p className="text-white font-medium text-sm">{s.name}</p>
                  {s.description && <p className="text-white/50 text-xs mt-1">{s.description}</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/40 text-sm">Contact {displayName} for service options.</p>
          )}
        </section>

        {/* Credentials (detailer-entered) */}
        {detailer.certifications && detailer.certifications.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xs uppercase tracking-widest text-white/40 mb-3">Credentials</h2>
            <div className="flex flex-wrap gap-2">
              {detailer.certifications.map((c, i) => (
                <span key={i} className="px-3 py-1.5 text-xs font-medium rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">
                  {c}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* CTA Section */}
        <section className="mt-12 p-8 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
          <h2 className="text-2xl font-light mb-3">Ready to book {displayName}?</h2>
          <p className="text-white/60 text-sm mb-6">Get a quote in under 2 minutes &middot; No obligation</p>
          <a
            href={requestUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg font-semibold text-white text-sm transition-opacity hover:opacity-90"
            style={{ background: themeColor }}
          >
            Request a Quote &rarr;
          </a>
        </section>
      </main>

      <footer className="border-t border-white/5 mt-16 py-6">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <p className="text-white/30 text-xs">
            <a href="/" className="hover:text-white/60 transition-colors">Shiny Jets Directory</a>
            {' '}&middot; The Professional Aircraft Detailing Network
          </p>
        </div>
      </footer>
    </div>
  );
}
