import type { ReactNode } from 'react';
import type { Listing } from '@/lib/listings';
import {
  FAQ_ANSWER,
  PUBLISHED_PRICE_NOTE,
  PUBLISHED_PRICE_RANGES,
  UNPUBLISHED_PRICE_CLASSES,
  faqPageJsonLd,
  getListedCta,
  quoteRequestUrl,
  signupUrl,
  type AirportEnrichment as AirportEnrichmentData,
} from '@/lib/airport-enrichment';

function linkify(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /https?:\/\/[^\s)]+/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const url = match[0];
    const index = match.index;
    if (index > last) nodes.push(text.slice(last, index));
    nodes.push(
      <a key={`${url}-${index}`} href={url} className="underline decoration-white/30 hover:decoration-white" target="_blank" rel="noopener noreferrer">
        {url.replace(/^https?:\/\//, '')}
      </a>,
    );
    last = index + url.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-wider text-white/40">{label}</dt>
      <dd className="mt-1 text-sm text-white/80">{children}</dd>
    </div>
  );
}

export default function AirportEnrichment({
  enrichment,
  listings,
  airportName,
  airportCode,
}: {
  enrichment: AirportEnrichmentData;
  listings: Listing[];
  airportName: string;
  airportCode: string;
}) {
  const facts = enrichment.airportFacts;
  const faq = faqPageJsonLd(enrichment);
  const listedCta = getListedCta(airportName, airportCode);

  return (
    <div id="airport-enrichment" className="mt-10 space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />

      <section id="request-a-quote" aria-labelledby="request-a-quote-heading" className="scroll-mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="request-a-quote-heading" className="text-lg font-light tracking-tight">Request a Quote</h2>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          One button for each detailer listed above. It opens that shop&apos;s existing quote form. This page does not list their services.
        </p>
        <ul className="mt-5 flex flex-col gap-3">
          {listings.map((listing) => (
            <li key={listing.slug} className="flex flex-col gap-3 rounded-xl border border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-white">{listing.company}</p>
              <a
                href={quoteRequestUrl(listing.slug)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Request a Quote from ${listing.company}`}
                className="inline-flex items-center justify-center rounded-lg bg-[#0081b8] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
              >
                Request a Quote
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faa-facts-heading" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="faa-facts-heading" className="text-lg font-light tracking-tight">FAA Airport Facts &amp; FBOs</h2>
        <p className="mt-2 text-xs text-white/40">{facts.source}</p>
        <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
          <Fact label="Identifiers">{facts.icao} / IATA {facts.iata} / FAA ID {facts.faaId}</Fact>
          <Fact label="FAA name">{facts.name}</Fact>
          <Fact label="Location">{facts.city}</Fact>
          <Fact label="Coordinates">{facts.coordinates}</Fact>
          <Fact label="Elevation">{facts.elevation}</Fact>
          <Fact label="Tower">{facts.controlTower}</Fact>
          <Fact label="Fuel">{facts.fuel}</Fact>
          <Fact label="Owner">{facts.owner}</Fact>
          <div className="sm:col-span-2">
            <dt className="text-[11px] uppercase tracking-wider text-white/40">Runways</dt>
            <dd className="mt-2">
              <ul className="space-y-1 text-sm text-white/80">
                {facts.runways.map((runway) => <li key={runway}>{runway}</li>)}
              </ul>
            </dd>
          </div>
        </dl>
        <h3 className="mt-6 text-sm font-medium text-white">FBOs</h3>
        <ul className="mt-3 flex flex-wrap gap-2">
          {facts.fbos.map((fbo) => (
            <li key={fbo} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/80">{fbo}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-white/40">{facts.fboSource}</p>
        <p className="mt-2 text-xs text-white/40">Listed as field FBOs. This is not a claim that a detailer above works at each one.</p>
      </section>

      <section aria-labelledby="bizjet-heading" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="bizjet-heading" className="text-lg font-light tracking-tight">Business-Jet Context</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-white/70">
          {enrichment.bizjetContext.map((line) => <li key={line}>{linkify(line)}</li>)}
        </ul>
      </section>

      <section aria-labelledby="prices-heading" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="prices-heading" className="text-lg font-light tracking-tight">Published Price Ranges</h2>
        <p className="mt-2 max-w-3xl text-sm text-white/60">{PUBLISHED_PRICE_NOTE}</p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <caption className="sr-only">Aircraft detailing ranges published by Shiny Jets</caption>
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/40">
                <th scope="col" className="py-2 pr-4 font-medium">Aircraft class</th>
                <th scope="col" className="py-2 pr-4 font-medium">Service</th>
                <th scope="col" className="py-2 font-medium">Published range</th>
              </tr>
            </thead>
            <tbody>
              {PUBLISHED_PRICE_RANGES.map((row) => (
                <tr key={`${row.aircraftClass}-${row.service}`} className="border-b border-white/5">
                  <th scope="row" className="py-3 pr-4 font-normal text-white/80">{row.aircraftClass}</th>
                  <td className="py-3 pr-4 text-white/70">{row.service}</td>
                  <td className="py-3 text-white">{row.range}</td>
                </tr>
              ))}
              {UNPUBLISHED_PRICE_CLASSES.map((row) => (
                <tr key={row.aircraftClass} className="border-b border-white/5">
                  <th scope="row" className="py-3 pr-4 font-normal text-white/80">{row.aircraftClass}</th>
                  <td className="py-3 pr-4 text-white/70">{row.service}</td>
                  <td className="py-3">
                    <a href="#request-a-quote" className="text-white underline decoration-white/30 hover:decoration-white">Request a quote</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-white/45">Shiny Jets has not published a midsize or super-midsize range.</p>
        <ul className="mt-3 space-y-1 text-xs text-white/45">
          {PUBLISHED_PRICE_RANGES.map((row) => (
            <li key={`${row.sourceUrl}-${row.aircraftClass}-${row.service}`}>
              {row.aircraftClass}, {row.service}:{' '}
              <a href={row.sourceUrl} className="underline decoration-white/30 hover:decoration-white" target="_blank" rel="noopener noreferrer">
                {row.sourceLabel}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="questions-heading" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="questions-heading" className="text-lg font-light tracking-tight">{enrichment.questionsToAsk.heading}</h2>
        <p className="mt-2 max-w-3xl text-sm text-white/60">{FAQ_ANSWER}</p>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-white/80">
          {enrichment.questionsToAsk.items.map((question) => <li key={question}>{question}</li>)}
        </ol>
      </section>

      <section aria-labelledby="get-listed-heading" className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
        <h2 id="get-listed-heading" className="text-lg font-light tracking-tight">
          <a href={signupUrl()} className="hover:text-white/80">
            {listedCta}
          </a>
        </h2>
        <p className="mt-2 text-sm text-white/50">Signup opens the Shiny Jets CRM. Listing still depends on an active paid plan.</p>
      </section>
    </div>
  );
}
