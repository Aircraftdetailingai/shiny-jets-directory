// Approved SEO, FAQ, and shop-owner CTA copy for /aircraft-detailers/{state}.
// Visible FAQ text and FAQPage JSON-LD both read from statePageFaqs() so they stay identical.
import { CRM_URL, type AirportPage, type StatePage } from '@/lib/listings';

export const STATE_CTA_BUTTON = 'Start 30-Day Free Trial';
export const STATE_CTA_PRICING_LABEL = 'See Plans & Pricing';
export const STATE_CTA_SIGNUP_URL = `${CRM_URL}/signup`;
export const STATE_CTA_PRICING_URL = `${CRM_URL}/upgrade`;

// State landing pages load listings through buildListings(), which sorts by
// company name. Plan is not part of that query or sort, so this CTA does not
// claim Business shops receive top directory placement.
export const STATE_CTA_BODY =
  'Get listed on the Shiny Jets Directory and manage quotes, jobs, and invoices with Shiny Jets CRM—the first CRM built for aircraft detailers. Software built by an aircraft detailer, for aircraft detailers, headquartered in Chino, CA. Public directory listings are included on Lite ($39.95/mo) and Business ($89.95/mo or $899/yr). Start with a 30-day free trial.';

export interface StateFaq {
  question: string;
  answer: string;
}

export interface StatePageCopy {
  title: string;
  description: string;
  h1: string;
  intro: string;
}

function shopWord(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

export function formatEnglishList(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} & ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} & ${items[items.length - 1]}`;
}

export function airportCityCodeLabel(airport: AirportPage['airport']): string {
  const city = (airport.city || '').trim() || (airport.name || '').trim() || airport.code;
  return `${city} (${airport.code})`;
}

/** Top 2–3 airports on the state page, ranked by listed shops then airport code. */
export function topAirportsList(airports: readonly AirportPage[], limit = 3): string {
  const ranked = [...airports].sort(
    (a, b) => b.listings.length - a.listings.length || a.slug.localeCompare(b.slug),
  );
  return formatEnglishList(ranked.slice(0, Math.min(limit, ranked.length)).map((a) => airportCityCodeLabel(a.airport)));
}

function sharedTitle(stateName: string, count: number): string {
  const shops = count === 1 ? '1 Local Shop & Quotes' : `${count} Local Shops & Quotes`;
  return `Aircraft Detailing in ${stateName} — ${shops} | Shiny Jets`;
}

function sharedDescription(stateName: string, count: number, airports: string): string {
  const shops = shopWord(count, 'shop', 'shops');
  const serving = airports ? ` serving ${airports}` : '';
  return `Find ${count} aircraft detailing ${shops} in ${stateName}${serving}. Compare local jet & airplane detailers and request a custom quote online.`;
}

function sharedH1(stateName: string): string {
  return `Aircraft Detailing & Jet Detailers in ${stateName}`;
}

function sharedIntro(stateName: string, count: number, airports: string): string {
  const shops = shopWord(count, 'shop', 'shops');
  const including = airports ? `, including ${airports}` : '';
  return `Browse ${count} independent aircraft detailing ${shops} based at airports across ${stateName}${including}. Open any listing to view services and send a quote request directly to the shop with your aircraft make, model, and home airport—no generic flat rates.`;
}

const STATE_OVERRIDES: Record<string, (count: number) => StatePageCopy> = {
  california: (count) => ({
    title: `Aircraft Detailing in California — ${count} Shops (LA, San Diego & Bay Area) | Shiny Jets`,
    description: `Compare ${count} aircraft & jet detailers in California across Van Nuys (KVNY), Chino (KCNO), San Diego (KMYF), San Jose (KSJC) & more. Request a custom quote online.`,
    h1: 'Aircraft Detailing & Jet Detailers in California',
    intro: `Browse ${count} aircraft detailing shops across California, serving Southern California hubs like Van Nuys (KVNY), Chino (KCNO), Corona (KAJO), Brackett Field (KPOC), and San Diego (KMYF, KSDM), plus Northern California ramps at San Jose (KSJC) and Livermore (KLVK). Open any shop to request a custom quote tailored to your aircraft.`,
  }),
  florida: () => ({
    title: 'Aircraft Detailing in Florida — Jet & Airplane Detailers | Shiny Jets',
    description:
      'Find aircraft detailing shops in Florida serving Miami-Opa Locka (KOPF), Tampa Executive (KVDF), and Destin (KDTS). View local shops and request a quote online.',
    h1: 'Aircraft Detailing & Jet Detailers in Florida',
    intro:
      'Connect with aircraft and jet detailing shops based in Florida, covering South Florida at Miami-Opa Locka Executive (KOPF), the Gulf Coast at Tampa Executive (KVDF), and the Panhandle at Destin Executive (KDTS). Open a listing to send your aircraft details and request a custom quote directly from the shop.',
  }),
  texas: () => ({
    title: 'Aircraft Detailing in Texas — Jet & Airplane Detailers | Shiny Jets',
    description:
      'Find aircraft & jet detailing shops in Texas serving Dallas Love Field (KDAL), El Paso (KELP), and surrounding FBOs. Open a listing to request a quote online.',
    h1: 'Aircraft Detailing & Jet Detailers in Texas',
    intro:
      'Find independent aircraft detailing shops in Texas serving busy general aviation and business jet ramps including Dallas Love Field (KDAL) and El Paso International (KELP). Select a shop below to request a custom exterior wash, interior cabin cleaning, or brightwork quote for your aircraft.',
  }),
};

export function statePageCopy(page: Pick<StatePage, 'slug' | 'stateName' | 'listings' | 'airports'>): StatePageCopy {
  const count = page.listings.length;
  const override = STATE_OVERRIDES[page.slug];
  if (override) return override(count);
  const airports = topAirportsList(page.airports);
  return {
    title: sharedTitle(page.stateName, count),
    description: sharedDescription(page.stateName, count, airports),
    h1: sharedH1(page.stateName),
    intro: sharedIntro(page.stateName, count, airports),
  };
}

export function statePageFaqs(stateName: string, airports: string): StateFaq[] {
  const suchAs = airports ? ` (such as ${airports})` : '';
  return [
    {
      question: `How do I get an aircraft detailing quote in ${stateName}?`,
      answer: `Open any ${stateName} shop listing on this page and submit a quote request with your aircraft make and model, tail number (if available), home airport or FBO, and the services you need. Because aircraft condition, paint, brightwork, and cabin layout vary widely, shops quote by estimated man-hours at their own hourly rate rather than posting generic flat prices online.`,
    },
    {
      question: `What services do aircraft detailers in ${stateName} typically offer?`,
      answer: `Listed shops handle aircraft-specific exterior and interior care, including dry or wet exterior washes, belly degreasing, de-ice boot treatment, brightwork polishing, ceramic or paint protection, and full cabin cleaning (carpet, leather conditioning, lavatory, and galley). Check each shop's profile or mention what you need in your quote request.`,
    },
    {
      question: `Do ${stateName} aircraft detailers come to my hangar or FBO?`,
      answer: `Most aircraft detailing businesses are mobile and travel directly to your hangar, ramp, or FBO at airports across ${stateName}${suchAs}. Include your airport code and hangar or FBO name in your quote request so the detailer can confirm ramp access and scheduling.`,
    },
  ];
}

export function stateFaqJsonLd(faqs: readonly StateFaq[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function stateCtaEyebrow(stateName: string): string {
  return `FOR AIRCRAFT DETAILERS IN ${stateName.toUpperCase()}`;
}

export function stateCtaHeadline(stateName: string): string {
  return `Run an aircraft detailing shop in ${stateName}?`;
}
