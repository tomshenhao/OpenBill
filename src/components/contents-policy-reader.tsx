"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import {
  checkContentsPremium, contentsChoices, contentsDateFields, contentsLegalInsurer, contentsMoneyFields, contentsSumInsuredUrl,
  contentsWordingUrl, resolveContentsField, type ContentsPolicy, type ContentsField, type EditableContentsField,
} from "@/domain/insurance/contents-policy";
import type { PageReference } from "@/domain/insurance/policy-reader";
import { languageTags, type Locale } from "@/i18n";
import { contentsPolicyCopy, type ContentsPolicyCopy } from "@/i18n/contents-policy";
import { readContentsPolicyPdf, type ContentsPdfIssue } from "@/lib/contents-policy-pdf";
import { contentsLoopbackHosts, emptyContentsDiagnostic, type ContentsPdfDiagnostic } from "@/lib/contents-pdf-diagnostics";

const mainFields = ["product", "startDate", "endDate", "sumInsured"] as const;
const premiumSummary = ["totalPremium", "basePremium", "fireLevy", "gst", "amountDue"] as const;
const premiumDetails = ["dueDate", "frequency", "instalmentOptions", "instalmentAmount"] as const;
const coverageFields = ["standardExcess", "coverLevel", "additionalExcess", "naturalHazardExcess", "methExcess", "unoccupiedExcess"] as const;
const benefitFields = ["lifestyle", "aids"] as const;
const propertyFields = ["propertyReference", "occupancy", "propertyType", "storeys", "security", "awayContents", "awayAmount"] as const;
const policyEdits = ["startDate", "endDate", "issueDate", "sumInsured"] as const;
const otherEdits = [...coverageFields, ...benefitFields, ...propertyFields, "insurer", "wordingEdition"] as const;
const money = new Set<ContentsField>(contentsMoneyFields);
const dates = new Set<ContentsField>(contentsDateFields);
type Status = ContentsPdfIssue | "loading" | "cancelled";
type Drafts = Partial<Record<EditableContentsField, string>>;
const DiagnosticPanel = process.env.NODE_ENV === "development" ? lazy(() => import("./contents-pdf-diagnostic-panel")) : null;
const subscribeHost = () => () => {};
const localHost = () => process.env.NODE_ENV === "development" && contentsLoopbackHosts.includes(window.location.hostname);
const serverHost = () => false;

function Evidence({ entries, name, copy }: { entries: readonly PageReference[]; name: string; copy: ContentsPolicyCopy }) {
  if (!entries.length) return null;
  return <details className="mt-1 text-xs text-muted">
    <summary className="w-fit cursor-pointer py-1">{name}</summary>
    <ul className="space-y-1">
      {entries.map(({ page, excerpt, document }, index) => <li key={`${page}-${excerpt}-${index}`}>
        {copy.kind[document.kind === "certificate" ? "currency-certificate" : "renewal-schedule"]} · {copy.page} {page} · <span lang="en-NZ">{excerpt}</span>
      </li>)}
    </ul>
  </details>;
}

function currentDay() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function ContentsPolicyReader({ locale }: { locale: Locale }) {
  const t: ContentsPolicyCopy = contentsPolicyCopy[locale];
  const [policy, setPolicy] = useState<ContentsPolicy | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [checked, setChecked] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnostic, setDiagnostic] = useState<ContentsPdfDiagnostic | null>(null);
  const diagnosticConsent = useRef(false);
  const isLocalDevelopment = useSyncExternalStore(subscribeHost, localHost, serverHost);
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const currency = new Intl.NumberFormat(languageTags[locale], { style: "currency", currency: "NZD", currencyDisplay: "code" });
  const displayDate = new Intl.DateTimeFormat(languageTags[locale], { dateStyle: "medium", timeZone: "UTC" });

  const clear = useCallback(() => {
    active.current?.abort();
    active.current = null;
    if (input.current) input.current.value = "";
    setPolicy(null);
    setStatus(null);
    setDrafts({});
    setChecked(false);
    setConfirmed(false);
    if (process.env.NODE_ENV === "development") setDiagnostic(null);
  }, []);

  useEffect(() => {
    const erase = () => flushSync(clear);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) erase(); };
    window.addEventListener("pagehide", erase);
    window.addEventListener("pageshow", restore);
    return () => {
      active.current?.abort();
      window.removeEventListener("pagehide", erase);
      window.removeEventListener("pageshow", restore);
    };
  }, [clear]);
  useEffect(() => { if (policy) heading.current?.focus(); }, [policy, confirmed]);

  async function upload(file: File) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setStatus("loading");
    try {
      const result = await readContentsPolicyPdf(file, controller.signal,
        process.env.NODE_ENV === "development" && isLocalDevelopment && diagnosticConsent.current ? (report) => {
          if (active.current === controller && !controller.signal.aborted && diagnosticConsent.current) setDiagnostic(report);
        } : undefined);
      if (active.current !== controller || controller.signal.aborted || !result) return;
      if ("issue" in result) setStatus(result.issue);
      else {
        setPolicy(result.policy);
        setStatus(null);
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function update(field: EditableContentsField, value: string) {
    setDrafts((previous) => ({ ...previous, [field]: value }));
    setChecked(false);
  }

  function reset(cancelled = false) {
    clear();
    if (cancelled) {
      setStatus("cancelled");
      if (process.env.NODE_ENV === "development" && isLocalDevelopment && diagnosticConsent.current) {
        setDiagnostic(emptyContentsDiagnostic("cancelled"));
      }
    }
    uploadButton.current?.focus();
  }

  const renewal = policy?.kind === "renewal-schedule";
  const review = (field: ContentsField) => policy && resolveContentsField(field, policy.fields[field], drafts[field as EditableContentsField]);
  function value(field: ContentsField) {
    const fact = review(field);
    return fact && "value" in fact ? fact.value : undefined;
  }
  const start = value("startDate"), end = value("endDate");
  const datesInvalid = !!start && !!end && start > end;
  const inputs = renewal
    ? [...policyEdits, ...premiumSummary, ...premiumDetails, ...otherEdits] as const
    : [...policyEdits, ...otherEdits, "insuredParties"] as const;
  const invalid = inputs.some((field) => review(field)?.status === "invalid");
  const premiumCheck = checkContentsPremium(value);

  function formatted(field: ContentsField, raw: string) {
    if (money.has(field)) return currency.format(Number(raw));
    if (dates.has(field)) return displayDate.format(new Date(raw + "T00:00:00Z"));
    if (field === "instalmentOptions") return new Intl.ListFormat(languageTags[locale]).format(raw.split(",").map((key) => t.values[key]));
    return Object.hasOwn(t.values, raw) ? t.values[raw] : raw;
  }

  function listed(keys: readonly ContentsField[], onlyAvailable = false) {
    const entries = onlyAvailable ? keys.filter((field) => value(field) !== undefined) : keys;
    if (!entries.length) return null;
    return <dl className="my-2 divide-y divide-line">
      {entries.map((field) => {
        const fact = review(field);
        if (!fact) return null;
        const statusText = {
          explicit: t.found, user: confirmed ? t.confirmed : t.entered, "not-found": t.notFound, unreadable: t.unreadable,
          conflicting: t.conflicting, cleared: t.cleared, invalid: t.invalid,
        }[fact.status];
        return <div key={field} data-field={field} className="grid gap-1 py-2 text-sm sm:grid-cols-2 sm:gap-4">
          <dt className="font-semibold">{t.labels[field]}</dt>
          <dd className="min-w-0 break-words">
            {"value" in fact && <span>{formatted(field, fact.value)} <span aria-hidden="true">·</span> </span>}
            <span className="text-muted">{statusText}</span>
            <Evidence entries={fact.evidence} name={t.evidence} copy={t} />
          </dd>
        </div>;
      })}
    </dl>;
  }

  const additionalExcesses = coverageFields.slice(2).filter((field) => review(field)?.status !== "not-found");

  function editor(field: EditableContentsField) {
    const source = policy?.fields[field];
    if (!source) return null;
    const current = drafts[field] ?? (source.status === "explicit" ? source.value : "");
    const id = `contents-field-${field}`;
    const options = field === "propertyReference" || field === "insuredParties" ? ["stated"] :
      field === "insurer" ? [contentsLegalInsurer] : contentsChoices[field as keyof typeof contentsChoices];
    const help = review(field)?.status === "invalid" ? t.invalid :
      money.has(field) ? t.moneyHelp : dates.has(field) ? t.dateHelp : field === "wordingEdition" ? t.wordingHelp : undefined;
    const attributes = {
      id, className: "analysis-input mt-1 w-full",
      "aria-describedby": help ? id + "-help" : undefined,
      "aria-invalid": review(field)?.status === "invalid" || ((field === "startDate" || field === "endDate") && datesInvalid) || undefined,
    };
    const original = source.status === "conflicting" ? source.candidates.flatMap((candidate) => candidate.evidence) :
      source.status === "explicit" || source.status === "unreadable" ? source.evidence : [];
    return <div key={field} className="min-w-0">
      {field === "instalmentOptions" ? <fieldset>
        <legend className="text-sm font-medium">{t.labels[field]}</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
          {contentsChoices.frequency.map((option) => <label key={option} className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={current.split(",").includes(option)} onChange={(event) => {
              const selected = new Set(current.split(",").filter(Boolean));
              if (event.target.checked) selected.add(option);
              else selected.delete(option);
              update(field, [...selected].join(","));
            }} />
            {t.values[option]}
          </label>)}
        </div>
      </fieldset> : <>
        <label htmlFor={id} className="block text-sm font-medium">{t.labels[field]}</label>
        {options ? <select {...attributes} value={current} onChange={(event) => update(field, event.target.value)}>
          <option value="">{t.cleared}</option>
          {options.map((option) => <option value={option} key={option}>{t.values[option] ?? option}</option>)}
        </select> : <input {...attributes} type={dates.has(field) ? "date" : "text"} autoComplete="off" maxLength={40}
          inputMode={money.has(field) ? "decimal" : field === "storeys" ? "numeric" : undefined}
          value={current} onChange={(event) => update(field, event.target.value)} />}
      </>}
      {help && <p id={id + "-help"} className="mt-1 text-xs text-muted">{help}</p>}
      <Evidence entries={original} name={t.original} copy={t} />
    </div>;
  }

  function wordingSection() {
    return <section aria-label={t.wording} className="mt-4 rounded-lg border border-line p-3 text-sm">
      <h4 className="font-semibold">{t.wording}</h4>
      <p className="mt-1">{t.checkWording} {value("wordingEdition") ? t.wordingStated : t.wordingUnknown}</p>
      {listed(["wordingEdition", "wordingRequired"], true)}
      <a className="text-action mt-2" href={contentsWordingUrl} rel="noreferrer">{t.wordingLink}</a>
    </section>;
  }

  return <section id="contents-policy-reader" aria-labelledby="contents-reader-heading" className="analysis-card my-6">
    <h2 id="contents-reader-heading" className="text-xl font-semibold">{t.title}</h2>
    <p className="mt-2 text-sm font-medium">{t.beta}</p>
    <p className="mt-2 text-sm text-muted">{t.privacy}</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <input ref={input} className="sr-only" type="file" accept=".pdf,application/pdf" tabIndex={-1} aria-hidden="true"
        aria-label={t.file} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
      <button type="button" className="button-primary" ref={uploadButton} onClick={() => input.current?.click()}>{t.upload}</button>
      {status === "loading" && <button type="button" className="button-secondary" onClick={() => reset(true)}>{t.cancel}</button>}
      {(policy || status && status !== "loading") && <button type="button" className="button-secondary" onClick={() => reset()}>{t.clear}</button>}
    </div>
    {status === "loading" || status === "cancelled" ? <p role="status" className="mt-3 text-sm">{t[status]}</p> :
      status && <p role="alert" className="mt-3 text-sm font-semibold">{t.errors[status]}</p>}
    {process.env.NODE_ENV === "development" && isLocalDevelopment && DiagnosticPanel && <Suspense fallback={null}>
      <DiagnosticPanel locale={locale} enabled={diagnosticsEnabled} diagnostic={diagnostic} onEnable={(enabled) => {
        diagnosticConsent.current = enabled;
        setDiagnosticsEnabled(enabled);
        setDiagnostic(null);
      }} />
    </Suspense>}
    {policy && !confirmed && <section aria-labelledby="contents-review" className="mt-5 border-t border-line pt-4">
      <h3 id="contents-review" ref={heading} tabIndex={-1} className="text-lg font-semibold">{t.review}</h3>
      <div className="mt-2 text-sm">
        <p><strong>{t.documentType}</strong> · {t.kind[policy.kind]}</p>
        <Evidence entries={[policy.identity]} name={t.evidence} copy={t} />
        <p className="mt-2 text-muted">{renewal ? t.renewal : t.snapshot}</p>
      </div>
      {listed(mainFields)}
      {renewal && <section aria-label={t.premium} className="mt-3">
        <h4 className="font-semibold">{t.premium}</h4>
        {listed(premiumSummary)}
      </section>}
      {listed(coverageFields.slice(0, 2))}
      <details className="analysis-disclosure mt-3">
        <summary>{t.optional}</summary>
        {listed(benefitFields)}
      </details>
      <details className="analysis-disclosure mt-3">
        <summary>{t.property}</summary>
        {listed(propertyFields)}
      </details>
      <details className="analysis-disclosure mt-3">
        <summary>{t.identity}</summary>
        {listed(["brand", "insurer", "issueDate", ...(!renewal ? ["insuredParties" as const] : [])])}
        {listed(additionalExcesses)}
        {renewal && listed(premiumDetails)}
        {wordingSection()}
      </details>
      <details className="analysis-disclosure mt-3">
        <summary>{t.edit}</summary>
        <p className="mt-2 text-sm text-muted">{t.partial}</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">{inputs.map(editor)}</div>
      </details>
      {datesInvalid && <p role="alert" className="mt-3 text-sm">{t.datesInvalid}</p>}
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        {t.confirm}
      </label>
      <button className="button-primary mt-3" type="button" disabled={!checked || invalid || datesInvalid}
        onClick={() => setConfirmed(true)}>{t.continue}</button>
    </section>}
    {policy && confirmed && <section aria-labelledby="contents-explanation" className="mt-5 space-y-4 border-t border-line pt-4">
      <h3 id="contents-explanation" ref={heading} tabIndex={-1} className="text-lg font-semibold">{t.explanation}</h3>
      <div className="text-sm">
        <strong>{t.documentType}</strong> · {t.kind[policy.kind]}
        <Evidence entries={[policy.identity]} name={t.evidence} copy={t} />
        <p className="mt-1">{renewal ? t.renewal : t.snapshot}</p>
        {listed(mainFields)}
      </div>
      <section aria-label={t.coverage} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.coverage}</h4>
        <p><strong>{t.general}</strong> · {t.education}</p>
        <p>{t.sum}</p>
        <p>{t.excess}</p>
        <a className="text-action" href={contentsSumInsuredUrl} rel="noreferrer">{t.sumLink}</a>
        {listed(coverageFields.slice(0, 2))}
        {listed(additionalExcesses)}
      </section>
      {renewal && <section aria-label={t.premium} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.premium}</h4>
        <p>{t.price}</p>
        {listed([...premiumSummary, ...premiumDetails], true)}
        <p>{premiumCheck === "matches" ? t.match : premiumCheck === "mismatch" ? t.mismatch : t.incomplete}</p>
      </section>}
      <section aria-label={t.optional} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.optional}</h4>
        <p>{t.extras}</p>
        {listed(benefitFields)}
      </section>
      <section aria-label={t.property} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.property}</h4>
        <p>{t.declarations}</p>
        {listed(propertyFields, true)}
      </section>
      {wordingSection()}
      <section aria-label={t.checks} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.checks}</h4>
        <ul className="list-disc space-y-1 ps-5">
          <li>{end && end < currentDay() ? t.expired : t.checkDates}</li>
          {renewal && (premiumCheck !== "matches" || !value("amountDue") || !value("dueDate")) && <li>{t.checkPremium}</li>}
          <li>{t.checkProperty}</li>
          {benefitFields.some((field) => !value(field) || value(field) === "unknown") && <li>{t.checkBenefits}</li>}
          <li>{value("wordingEdition") ? t.checkWording : t.wordingUnknown}</li>
        </ul>
      </section>
      <button className="button-secondary" type="button" onClick={() => { setChecked(false); setConfirmed(false); }}>{t.back}</button>
    </section>}
  </section>;
}
