// Approved homepage SEO, FAQ, and detailer signup copy for directory.shinyjets.com.
// Visible FAQ text and FAQPage JSON-LD both read from HOME_FAQS so they stay identical.

export const HOME_TITLE = 'Find an Aircraft Detailer Near You by Airport | Shiny Jets';

export const HOME_DESCRIPTION =
  'Find aircraft and jet detailers near you by airport or state. Request a custom detailing quote online, built by Shiny Jets in Chino, CA.';

export const HOME_H1 = 'Find an Aircraft Detailer Near You';

export const HOME_INTRO =
  'Browse aircraft and jet detailing shops by home airport or state and request a custom quote directly online. Every listed shop quotes your exact aircraft, from pistons and turboprops to business jets, based on its actual condition, services needed, and ramp or hangar location.';

export const HOME_FAQS = [
  {
    question: 'How do I get an aircraft detailing quote from a listed detailer?',
    answer:
      'Open any detailer\'s listing by airport or state and click Request a Quote. Because no two aircraft are the same (paint condition, brightwork, interior wear, and hangar or ramp access all change the scope), listed shops do not post flat public prices or instant-book rates. Instead, your request goes straight to the detailer so they can send a custom quote tailored to your aircraft, built in man-hours at that shop\'s own hourly rate.',
  },
  {
    question: 'What types of aircraft and detailing services do shops in the directory cover?',
    answer:
      'Shops in the Shiny Jets Directory service single-engine and twin pistons, turboprops, helicopters, and private business jets. Common services include exterior dry washes, spot-free salt flushes, paint polishing and ceramic coatings, brightwork polishing, de-ice boot care, and full cabin interior detailing. Submit a quote request on a shop\'s page to confirm coverage for your tail number and home airport.',
  },
  {
    question: 'How can an aircraft detailing business get listed in the Shiny Jets Directory?',
    answer:
      'A public directory listing is included with every Shiny Jets CRM plan, including the 30-day free trial, and the Business plan ($89.95/month or $899/year) adds top directory placement. Shiny Jets CRM is the first CRM built for aircraft detailers, software built by an aircraft detailer, for aircraft detailers, by Shiny Jets in Chino, CA. Shops can start with a 30-day free trial (no credit card required), choose Lite at $39.95/month for core quoting and job tracking, or choose Business at $89.95/month ($899/year) for top directory placement, Detailing AI, the Pricing Tool, and a custom sending domain.',
  },
] as const;

export const HOME_CTA_HEADING = 'Own an Aircraft Detailing Business? Get Listed by Airport.';

export const HOME_CTA_BODY =
  'Shiny Jets CRM is the first CRM built for aircraft detailers, software built by an aircraft detailer, for aircraft detailers. Quote in man-hours using your own hourly rate, manage jobs and crews, and get discovered by aircraft owners searching your airport with a public directory listing on every plan. Business ($89.95/mo or $899/yr) adds top directory placement, and every new account starts with a 30-day free trial.';

export const HOME_CTA_BUTTON = 'Start Your 30-Day Free Trial';

export function homepageFaqJsonLd() {
  return {
    '@type': 'FAQPage',
    mainEntity: HOME_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}
