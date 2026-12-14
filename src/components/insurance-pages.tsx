import { insuranceModules, insuranceRoutes, insuranceSources, type InsuranceModule, type InsuranceSource } from "@/config/insurance";
import { guideTerms, insuranceGlossary, type InsuranceTermId } from "@/config/insurance-glossary";
import { insuranceFollowUps } from "@/config/roadmap";
import { insuranceProviders } from "@/data/insurance/providers";
import { messages, type Locale } from "@/i18n";
import { Icon } from "./icon";
import { CarCertificateReader } from "./car-certificate-reader";
import { ContentsPolicyReader } from "./contents-policy-reader";
import { InsuranceProviderDirectory } from "./insurance-provider-directory";
import { TravelPolicyReader } from "./travel-policy-reader";

function InsuranceReferences({ locale, sources }: { locale: Locale; sources: readonly InsuranceSource[] }) {
  return (
    <ul role="list" className="mt-2">
      {sources.map((source) => (
        <li key={source}><a className="text-action" href={insuranceSources[source]} rel="noreferrer">{messages[locale].insurance.sources[source]}</a></li>
      ))}
    </ul>
  );
}

function GlossaryTerms({ locale, ids, full = false }: { locale: Locale; ids: readonly InsuranceTermId[]; full?: boolean }) {
  const { glossary } = messages[locale].insurance.knowledge;
  const titles = messages[locale].insurance.modules;
  return (
    <dl className="mt-3 divide-y divide-line">
      {ids.map((id) => {
        const [name, definition, example] = glossary.terms[id];
        const { categories, source } = insuranceGlossary[id];
        return (
          <div key={id} className="py-3">
            <dt className="font-semibold">
              {name}{locale === "zh" && <> · <span lang="en-NZ">{messages.en.insurance.knowledge.glossary.terms[id][0]}</span></>}
            </dt>
            <dd className="leading-7">
              {definition}
              {full && example && <p className="text-sm text-muted">{glossary.example} · {example}</p>}
              {full && (
                <>
                  <p className="text-sm text-muted">{glossary.categories} · {categories === "all" ? glossary.all : categories.map((category) => titles[category].title).join(" · ")}</p>
                  <a className="text-action text-sm" href={insuranceSources[source]} rel="noreferrer">{messages[locale].insurance.sources[source]}</a>
                </>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function InsuranceDirectory({ locale }: { locale: Locale }) {
  const t = messages[locale].insurance;
  const { explore, reader, providers, glossary, rights } = t.knowledge;
  const categories = Object.fromEntries(insuranceModules.map(({ id }) => [id, t.modules[id].title])) as Record<InsuranceModule["id"], string>;
  return (
    <main id="main" tabIndex={-1}>
      <div className="page-width home-hero">
        <h1 className="hero-title">{t.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted">{t.intro}</p>
        <p className="mt-3 text-sm leading-6 text-muted">{t.directoryNote}</p>
        <nav className="mt-3 flex flex-wrap gap-x-6" aria-label={t.title}>
          <a className="text-action" href="#insurance-types">{explore}</a>
          <a className="text-action" href="#policy-reader-heading">{reader.title}</a>
          <a className="text-action" href="#insurance-providers-heading">{providers.title}</a>
          <a className="text-action" href="#insurance-glossary-heading">{glossary.title}</a>
        </nav>
      </div>
      <section className="page-width pb-8" aria-labelledby="insurance-types">
        <h2 id="insurance-types" className="section-anchor section-title mb-4">{explore}</h2>
        <ul role="list" className="category-grid">
          {insuranceModules.map(({ id, route, icon, status }) => (
            <li key={id} className="category-card category-available" data-status={status}>
              <div className="flex items-center gap-3">
                <span className="category-icon"><Icon name={icon} className="size-5" /></span>
                <h3 className="text-lg font-semibold">
                  <a href={route[locale]} className="category-link" aria-describedby={`insurance-${id}-summary`}>
                    {t.modules[id].title}<Icon name="arrow" className="size-4 shrink-0" />
                  </a>
                </h3>
              </div>
              <p id={`insurance-${id}-summary`} className="mt-3 text-sm leading-6 text-muted">{t.modules[id].summary}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="page-width space-y-10 pb-12">
        <section className="analysis-card" aria-labelledby="policy-reader-heading">
          <h2 id="policy-reader-heading" className="section-anchor section-title">{reader.title}</h2>
          <p className="mt-2 max-w-2xl leading-7 text-muted">{reader.description}</p>
          <a className="text-action" href={insuranceModules[0].route[locale] + "#house-policy-reader"}>{reader.open}</a>
        </section>
        <section aria-labelledby="insurance-help-heading">
          <h2 id="insurance-help-heading" className="section-title">{rights.title}</h2>
          <div className="mt-4 max-w-3xl space-y-5">
            {rights.topics.map(({ title, body, sources }) => (
              <div key={title}>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 leading-7">{body}</p>
                <InsuranceReferences locale={locale} sources={sources} />
              </div>
            ))}
          </div>
        </section>
        <section aria-labelledby="insurance-providers-heading">
          <h2 id="insurance-providers-heading" className="section-anchor section-title">{providers.title}</h2>
          <p className="mt-2 max-w-2xl leading-7 text-muted">{providers.intro}</p>
          <InsuranceProviderDirectory providers={insuranceProviders} labels={providers} categories={categories} />
          <p className="mt-3 max-w-2xl leading-7 text-muted">{providers.registerNote}</p>
          <InsuranceReferences locale={locale} sources={["rbnz", "icnzMembers", "fsc"]} />
        </section>
        <section aria-labelledby="insurance-glossary-heading">
          <h2 id="insurance-glossary-heading" className="section-anchor section-title">{glossary.title}</h2>
          <p className="mt-2 leading-7 text-muted">{glossary.intro}</p>
          <GlossaryTerms locale={locale} ids={Object.keys(insuranceGlossary) as InsuranceTermId[]} full />
        </section>
      </div>
    </main>
  );
}

export function InsuranceGuide({ locale, guide }: { locale: Locale; guide: InsuranceModule }) {
  const { insurance: t, product } = messages[locale];
  const { title, summary, planned } = t.modules[guide.id];
  const followUp = insuranceFollowUps[guide.id];

  return (
    <main id="main" tabIndex={-1} className="page-width pb-12">
      <div className="home-hero">
        <a href={insuranceRoutes[locale]} className="text-action mb-3">
          <Icon name="arrow" className="size-4 rotate-180" />{t.back}
        </a>
        <h1 className="hero-title">{title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-7 text-muted">{summary}</p>
        {guide.id !== "travel" && guide.id !== "contents" && guide.id !== "car" && <p className="mt-3 text-sm leading-6 text-muted">{t.guideOnly}</p>}
      </div>
      {guide.id === "travel" && <TravelPolicyReader locale={locale} />}
      {guide.id === "contents" && <ContentsPolicyReader locale={locale} />}
      {guide.id === "car" && <CarCertificateReader locale={locale} />}
      <InsuranceGuideContent locale={locale} guide={guide} />
      <section aria-labelledby="planned-heading" className="mt-8 rounded-xl border border-line bg-[#f0f3ec] p-5">
        <h2 id="planned-heading" className="text-xl font-semibold">{t.plannedHeading}</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          <strong>{product.milestoneStatus[followUp.status]}</strong> · {planned}
        </p>
      </section>
    </main>
  );
}

export function InsuranceGuideContent({ locale, guide }: { locale: Locale; guide: InsuranceModule }) {
  const t = messages[locale].insurance;
  const { cover, terms, review } = t.modules[guide.id];
  const { exclusions, cost, guides, glossary } = t.knowledge;
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="cover-heading" className="analysis-card">
          <h2 id="cover-heading" className="text-xl font-semibold">{t.coverHeading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
            {cover.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
        <section aria-labelledby="exclusions-heading" className="analysis-card">
          <h2 id="exclusions-heading" className="text-xl font-semibold">{exclusions}</h2>
          <p className="mt-3 leading-7">{guides[guide.id].exclusions}</p>
        </section>
        <section aria-labelledby="premium-heading" className="analysis-card">
          <h2 id="premium-heading" className="text-xl font-semibold">{cost}</h2>
          <p className="mt-3 leading-7">{guides[guide.id].cost}</p>
        </section>
        <section aria-labelledby="terms-heading" className="analysis-card">
          <h2 id="terms-heading" className="text-xl font-semibold">{t.termsHeading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
            {terms.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
      </div>
      <section aria-labelledby="review-heading" className="mt-8">
        <h2 id="review-heading" className="section-title">{t.reviewHeading}</h2>
        <ol className="mt-3 max-w-3xl list-decimal space-y-2 pl-5 leading-7">
          {review.map((item) => <li key={item}>{item}</li>)}
        </ol>
      </section>
      <section aria-labelledby="guide-glossary-heading" className="mt-8">
        <h2 id="guide-glossary-heading" className="section-title">{glossary.title}</h2>
        <GlossaryTerms locale={locale} ids={guideTerms[guide.id]} />
      </section>
      <section aria-labelledby="sources-heading" className="mt-8">
        <h2 id="sources-heading" className="text-xl font-semibold">{t.sourcesHeading}</h2>
        <InsuranceReferences locale={locale} sources={guide.sources} />
      </section>
    </>
  );
}
