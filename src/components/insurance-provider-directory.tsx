"use client";

import { useState } from "react";
import { insuranceSources, type InsuranceModuleId } from "@/config/insurance";
import { filterProviders, type InsuranceProvider } from "@/domain/insurance/directory";
import type { InsuranceKnowledgeMessages } from "@/i18n/insurance-knowledge-en";

type DirectoryLabels = {
  labels: InsuranceKnowledgeMessages["providers"];
  categories: Record<InsuranceModuleId, string>;
};

function ProviderRow({ provider, labels, categories }: DirectoryLabels & { provider: InsuranceProvider }) {
  const [expanded, setExpanded] = useState(false);
  const nameId = `provider-${provider.id}`;
  const detailsId = `${nameId}-details`;
  const types = [...new Set(provider.offerings.flatMap((offering) => offering.categories))];

  return (
    <li className="py-2 md:py-1">
      <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] md:items-center">
        <h3 id={nameId} className="font-semibold" lang="en-NZ">{provider.brand}</h3>
        <p className="text-sm leading-6 text-muted">{types.map((id) => categories[id]).join(" · ")}</p>
        <div className="flex flex-wrap gap-x-4 text-sm">
          <a className="text-action" aria-describedby={nameId} href={provider.website} rel="noreferrer">{labels.website}</a>
          <button type="button" className="text-action cursor-pointer" aria-expanded={expanded} aria-controls={detailsId}
            onClick={() => setExpanded(!expanded)}>
            {labels.details}<span className="sr-only" lang="en-NZ"> {provider.brand}</span>
          </button>
        </div>
      </div>
      <div id={detailsId} hidden={!expanded} className="mt-2 rounded-lg bg-[#f0f3ec] px-4 py-3 text-sm leading-6">
        <ul role="list" className="divide-y divide-line">
          {provider.offerings.map(({ categories: types, insurer, relationship, sources, distribution }) => (
            <li key={`${types.join("-")}:${insurer}:${sources.products}`} className="py-2 first:pt-0">
              <h4 className="font-semibold">{types.map((id) => categories[id]).join(" · ")}</h4>
              <dl>
                <div>
                  <dt className="inline font-medium">{labels.insurer} · </dt>
                  <dd className="inline"><span lang="en-NZ">{insurer}</span> · {labels[relationship]}</dd>
                </div>
                {distribution && (
                  <div>
                    <dt className="inline font-medium">{labels.distributionLabel} · </dt>
                    <dd className="inline">
                      {labels.distribution[distribution.kind]}
                      {"name" in distribution && <> · <span lang="en-NZ">{distribution.name}</span></>}
                    </dd>
                  </div>
                )}
              </dl>
              <div className="flex flex-wrap gap-x-4">
                <a className="text-action" href={sources.products} rel="noreferrer">
                  {sources.products === sources.insurer ? labels.productAndInsurer : labels.products}
                </a>
                {sources.insurer !== sources.products && (
                  <a className="text-action" href={sources.insurer} rel="noreferrer">{labels.relationship}</a>
                )}
                {distribution && !Object.values(sources).includes(distribution.source) && (
                  <a className="text-action" href={distribution.source} rel="noreferrer">{labels.distributionSource}</a>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-muted">
          {labels.checked} · <time dateTime={provider.checkedOn}>{provider.checkedOn}</time>
          {" · "}<a className="text-action" href={insuranceSources.rbnz} rel="noreferrer">{labels.register}</a>
        </p>
      </div>
    </li>
  );
}

export function InsuranceProviderDirectory({ providers, labels, categories }: DirectoryLabels & {
  providers: readonly InsuranceProvider[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<InsuranceModuleId | "">("");
  const shown = filterProviders(providers, query, category);

  return (
    <>
      <div className="my-4 grid max-w-2xl gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-medium">
          {labels.name}
          <input className="min-w-0 rounded-lg border border-line bg-white px-3 py-2" type="search"
            autoComplete="off" spellCheck={false} value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="grid gap-1 font-medium">
          {labels.category}
          <select className="min-w-0 rounded-lg border border-line bg-white px-3 py-2" value={category}
            onChange={(event) => setCategory(event.target.value as InsuranceModuleId | "")}>
            <option value="">{labels.all}</option>
            {Object.entries(categories).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-muted">{shown.length === 0 ? labels.empty : ""}</p>
      <ul role="list" className="divide-y divide-line">
        {shown.map((provider) => <ProviderRow key={provider.id} provider={provider} labels={labels} categories={categories} />)}
      </ul>
    </>
  );
}
