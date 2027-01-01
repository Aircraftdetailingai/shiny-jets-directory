// Approved copy, FAQ, and CTAs for /aircraft-detailing-services.
// Visible FAQ text and FAQPage JSON-LD both read from SERVICES_FAQS so they stay identical.
import { CRM_URL } from '@/lib/listings';

export const SERVICES_PATH = '/aircraft-detailing-services';

export const SERVICES_TITLE = 'Aircraft Detailing Services Explained: What Owners Should Know';

export const SERVICES_DESCRIPTION =
  'Learn what washes, brightwork, paint protection, de-ice boot care and cabin detailing include, then request a custom quote from an aircraft detailer at your airport.';

export const SERVICES_H1 = 'Aircraft Detailing Services, Explained for Owners and Operators';

export const SERVICES_INTRO =
  'Paint, brightwork, de-ice boots, acrylic windows and cabin materials each need their own products and methods. Use this guide to work out what your aircraft needs, then send your make, model and home airport to a detailer listed near you for a custom quote.';

export const SERVICES_EXTERIOR_HEADING = 'Exterior services';

export const SERVICES_EXTERIOR_ITEMS = [
  {
    label: 'Dry wash vs. wet wash',
    text: 'A dry wash uses a waterless wash product and is the usual choice. A wet wash is done when the owner wants one, using spot-free water, since hard water leaves spots on paint.',
  },
  {
    label: 'Salt flush',
    text: 'A separate rinse with spot-free water that removes salt from aircraft based near the coast or flown through salty air. It comes before the wash.',
  },
  {
    label: 'Belly and landing gear degreasing',
    text: 'Removes exhaust and oil buildup from the belly, gear and wheel wells.',
  },
  {
    label: 'Decontamination',
    text: "Fallout lands mostly on top and flat surfaces, so those are where claying is usually needed. Sides and undersides rarely need it unless there's overspray or bonded contamination.",
  },
] as const;

export const SERVICES_PAINT_HEADING = 'Paint and brightwork';

export const SERVICES_PAINT_ITEMS = [
  'Paint polishing and correction restore gloss and remove oxidation.',
  'Ceramic coating and paint protection make later washes faster and help protect the finish.',
  "Brightwork polishing brings polished aluminum back to a mirror shine. It's detailing work, not maintenance, and only needs an A&P sign-off when a warranty requires one.",
] as const;

export const SERVICES_BOOTS_HEADING = 'De-ice boots and windows';

export const SERVICES_BOOTS_ITEMS = [
  {
    label: null,
    text: "De-ice boot treatment, conditioning and sealing is detailing and doesn't need an A&P mechanic. Cracked, torn or lifting boots go to a mechanic.",
  },
  {
    label: 'Window care',
    text: "Trained detailers polish and restore acrylic windows on unpressurized aircraft. We don't advise window polishing on any jet or pressurized aircraft. That goes to an A&P mechanic or a repair station.",
  },
] as const;

export const SERVICES_CABIN_HEADING = 'Cabin and interior';

export const SERVICES_CABIN_BODY =
  'Carpet, leather cleaning and conditioning, lavatory and galley cleaning, cabinetry and veneer care, and odor treatment. Steam cleaning or overheating leather seats can shrink the leather and make it crack early. Cracked leather needs a professional leather repair specialist or a panel replacement.';

export const SERVICES_PRICING_HEADING = "Why you won't find a price list";

export const SERVICES_PRICING_BODY =
  'Paint condition, brightwork, cabin layout and hangar or ramp access all change the job. Shiny Jets CRM quotes in man-hours, and each shop applies its own hourly rate. To get a quote, send your make and model, home airport and the services you need.';

export const SERVICES_FIND_HEADING = 'Find a detailer by state';

export const SERVICES_FAQ_HEADING = 'Frequently asked questions';

export const SERVICES_FAQS = [
  {
    question: 'Does aircraft detailing require an A&P mechanic?',
    answer:
      "Most detailing doesn't, including washes, paint protection, brightwork polishing, cabin work, and de-ice boot treatment and sealing. Damaged boots, window work on jets and pressurized aircraft, and any work a warranty says must be signed off go to an A&P.",
  },
  {
    question: 'How often should my aircraft be detailed?',
    answer:
      "It depends on where it's based and how it's stored. Under FAA guidance (AC 43-4B), aircraft based in mild corrosion zones (based on salt exposure) are washed every 90 days, every 45 days in moderate zones and every 15 days in severe zones. Check your aircraft manufacturer's schedule as well.",
  },
] as const;

export const SERVICES_OWNER_CTA =
  'Tell a local detailer what your aircraft needs. Find your airport.';

export const SERVICES_OWNER_CTA_HREF = '/#directory-search';

export const SERVICES_SHOP_CTA =
  'Detail aircraft for a living? Shiny Jets CRM is the first CRM built for aircraft detailers. Software built by an aircraft detailer, for aircraft detailers. Try it free for 30 days.';

export const SERVICES_SHOP_CTA_HREF = `${CRM_URL}/signup`;

export const SERVICES_SHOP_CTA_BUTTON = 'Start 30-Day Free Trial';

export const SERVICES_STATE_LINK_LABEL = SERVICES_H1;

export function servicesFaqJsonLd() {
  return {
    '@type': 'FAQPage',
    mainEntity: SERVICES_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
