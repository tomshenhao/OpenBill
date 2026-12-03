"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { communityFeedbackUrl, projectContactEmail } from "@/config/community";
import {
  benefitFields, essentialFields, excessFields, overviewFields, premiumFields, propertyFields,
  reviewValue, scheduleRules, type HouseSchedule, type ScheduleField,
} from "@/domain/insurance/house-schedule";
import type { PageReference, PolicyField } from "@/domain/insurance/policy-reader";
import type { HouseScheduleDiagnostics } from "@/domain/insurance/house-schedule-diagnostics";
import { housePolicyPdfCopy } from "@/i18n/house-policy-pdf";
import { housePolicyExplanationCopy } from "@/i18n/house-policy-explanation";
import { languageTags, type Locale } from "@/i18n";
import { readHousePolicyPdf, type HousePdfIssue } from "@/lib/house-policy-pdf";

type Copy = (typeof housePolicyPdfCopy)["en"];
type Drafts = Partial<Record<ScheduleField, string>>;
type DisplayFact = { value: string; evidence: readonly PageReference[]; entered?: true } |
  { issue: "missing" | "unreadable" | "conflict" | "invalid" | "withheld"; evidence: readonly PageReference[] };
const DiagnosticPanel = process.env.NODE_ENV === "development" ? lazy(() => import("./house-pdf-diagnostic-panel")) : null;
const subscribeHost = () => () => {};
const localHost = () => process.env.NODE_ENV === "development" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
const serverHost = () => false;
const amiDocuments = "https://www.ami.co.nz/policy-documents";
const amiSumInsured = "https://www.ami.co.nz/home-insurance/sum-insured";
const amiWordingExample = "https://www.ami.co.nz/content/dam/insurance-brands-nz/ami/nz/en/documents/home-contents/ami-home-plus-contents-plus-insurance-policy-wording-ami1713-1-0824.pdf";
const nhCoverGuide = "https://www.naturalhazards.govt.nz/insurance-and-claims/about-nhcover/";
const importantFields: readonly ScheduleField[] = [
  ...essentialFields, "amendmentDate", "occupancy", "naturalHazards", "specialHazardExcess", "methExcess",
];

function ExplanationSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="mt-6 border-t border-line pt-4">
    <h4 id={id} className="text-lg font-semibold">{title}</h4>
    {children}
  </section>;
}

function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return <a className="text-action" href={href} referrerPolicy="no-referrer">{children}</a>;
}

function references(field: PolicyField<string>): readonly PageReference[] {
  if (field.status === "explicit" || field.status === "unreadable") return field.evidence;
  if (field.status === "conflicting") return field.candidates.flatMap(({ evidence }) => evidence);
  return [];
}

function resolveField(field: ScheduleField, stated: PolicyField<string>, draft: string | undefined): DisplayFact {
  if (draft === undefined) {
    if (stated.status === "explicit") return { value: stated.value, evidence: stated.evidence };
    const issue = stated.status === "conflicting" ? "conflict" : stated.status === "unreadable" ? "unreadable" : "missing";
    return { issue, evidence: references(stated) };
  }
  if (!draft.trim()) return { issue: "withheld", evidence: [] };
  const value = reviewValue(field, draft);
  if (!value) return { issue: "invalid", evidence: [] };
  if (stated.status === "explicit" && value === stated.value) return { value, evidence: stated.evidence, entered: true };
  if (stated.status === "conflicting") {
    const chosen = stated.candidates.find((candidate) => candidate.value === value);
    if (chosen) return { ...chosen, entered: true };
  }
  return { value, evidence: [], entered: true };
}

function Evidence({ evidence, copy }: { evidence: readonly PageReference[]; copy: Copy }) {
  if (!evidence.length) return null;
  return <ul aria-label={copy.source} className="mt-1 space-y-1 text-xs leading-5 text-muted">
    {evidence.map(({ page, excerpt }) => (
      <li key={`${page}:${excerpt}`}>{copy.page} {page} · <span lang="en-NZ">{excerpt}</span></li>
    ))}
  </ul>;
}

function Identity({ schedule, copy }: { schedule: HouseSchedule; copy: Copy }) {
  return <dl className="mt-3 grid gap-3 sm:grid-cols-2">
    {([
      [copy.brand, schedule.provider.brand, schedule.brand],
      [copy.issuer, schedule.provider.legalInsurer, schedule.issuer],
      [copy.document, schedule.amended ? copy.amended : copy.standard, schedule.title],
    ] as const).map(([label, value, source]) => <div key={label}>
      <dt className="font-medium">{label}</dt>
      <dd>{value}<Evidence copy={copy} evidence={source === schedule.title && schedule.amendment ? [source, schedule.amendment] : [source]} /></dd>
    </div>)}
  </dl>;
}

export function HousePolicyPdfReview({ locale, onManual }: { locale: Locale; onManual: () => void }) {
  const t = housePolicyPdfCopy[locale];
  const copy = housePolicyExplanationCopy[locale];
  const [schedule, setSchedule] = useState<HouseSchedule | null>(null);
  const [status, setStatus] = useState<HousePdfIssue | "loading" | "cancelled" | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [checked, setChecked] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showMissingBenefits, setShowMissingBenefits] = useState(false);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnostics, setDiagnostics] = useState<HouseScheduleDiagnostics | null>(null);
  const diagnosticConsent = useRef(false);
  const isLocalDevelopment = useSyncExternalStore(subscribeHost, localHost, serverHost);
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLDetailsElement>(null);
  const currency = new Intl.NumberFormat(languageTags[locale], { style: "currency", currency: "NZD", currencyDisplay: "code" });
  const date = new Intl.DateTimeFormat(languageTags[locale], { dateStyle: "medium", timeZone: "UTC" });

  const clear = useCallback(() => {
    active.current?.abort();
    active.current = null;
    if (input.current) input.current.value = "";
    setSchedule(null);
    setStatus(null);
    setDrafts({});
    setChecked(false);
    setConfirmed(false);
    setShowMissingBenefits(false);
    if (process.env.NODE_ENV === "development") setDiagnostics(null);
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
  useEffect(() => { if (schedule) preview.current?.focus(); }, [schedule]);
  useEffect(() => { if (confirmed) summary.current?.focus(); }, [confirmed]);

  async function load(file: File) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setStatus("loading");
    try {
      await readHousePolicyPdf(file, controller.signal, (result) => {
        if (active.current !== controller || controller.signal.aborted) return;
        if ("issue" in result) setStatus(result.issue);
        else {
          setSchedule(result.schedule);
          setStatus(null);
        }
      }, process.env.NODE_ENV === "development" && isLocalDevelopment && diagnosticsEnabled ? (report) => {
        if (diagnosticConsent.current && active.current === controller && !controller.signal.aborted) setDiagnostics(report);
      } : undefined);
    } catch {
      if (active.current === controller && !controller.signal.aborted) setStatus("invalid");
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function update(field: ScheduleField, draft: string) {
    setDrafts((previous) => ({ ...previous, [field]: draft }));
    setChecked(false);
    setConfirmed(false);
  }

  function format(field: ScheduleField, value: string) {
    const { kind } = scheduleRules[field];
    if (field === "naturalHazards") {
      const [amount, tax] = value.split(/ (?=(?:excluding|including) GST$)/);
      if (Number.isFinite(Number(amount))) return currency.format(Number(amount)) + (tax ? ` ${t.values[tax] ?? tax}` : "");
    }
    if (kind === "money") return currency.format(Number(value));
    if (kind === "date") return date.format(new Date(value));
    return t.values[value] ?? value;
  }

  const fact = (key: ScheduleField) => resolveField(key, schedule!.fields[key], drafts[key]);
  const read = (key: ScheduleField) => {
    const field = fact(key);
    return "value" in field ? field.value : undefined;
  };
  const start = schedule && read("startDate");
  const end = schedule && read("endDate");
  const periodInvalid = Boolean(start && end && start > end);
  const invalid = Object.entries(drafts).some(([field, value]) => value.trim() && !reviewValue(field as ScheduleField, value));
  const benefits = schedule ? benefitFields.filter((field) => schedule.fields[field].status !== "not-found" || drafts[field]?.trim()) : [];
  const groups = ([
    ["overview", overviewFields], ["premium", premiumFields], ["property", propertyFields],
    ["excess", excessFields], ["benefits", benefits],
  ] as const);
  const applicable = (field: ScheduleField) => schedule?.amended || !["amendmentDate", "amendmentAmount", "adjustedPremium"].includes(field);
  const editableGroups = groups.map(([group, fields]) => [group, group === "benefits" && showMissingBenefits ? benefitFields : fields] as const);
  const excesses = excessFields.filter((field) => field !== "standardExcess" && (field === "specialHazardExcess" ||
    field === "nonNhiExcess" || field === "methExcess" || (schedule && schedule.fields[field].status !== "not-found") || drafts[field] !== undefined));
  const hasNamedHazardExcess = schedule && (["nonNhiExcess", "nhiExcess", "hazardExcess"] as const).some((field) =>
    schedule.fields[field].status !== "not-found" || drafts[field]?.trim());
  const glanceFields = [...essentialFields, "propertyType", "occupancy", ...(schedule?.amended ? ["amendmentDate"] as const : [])] as const;
  const shownPremiumFields = (["paymentFrequency", "amendmentAmount", "adjustedPremium"] as const).filter((field) =>
    applicable(field) && (field !== "paymentFrequency" || schedule?.fields[field].status !== "not-found" || drafts[field] !== undefined));
  const explainedFields: readonly ScheduleField[] = [...glanceFields, ...shownPremiumFields, "naturalHazards", ...excesses, ...benefits];
  const unresolved = schedule ? [...new Set<ScheduleField>([
    ...importantFields.filter((field) => !(hasNamedHazardExcess && field === "specialHazardExcess" &&
      schedule.fields[field].status === "not-found")),
    ...Object.entries(schedule.fields).filter(([, value]) => value.status === "unreadable" || value.status === "conflicting")
      .map(([field]) => field as ScheduleField),
  ])].filter((field) => applicable(field) && "issue" in fact(field)) : [];
  const unresolvedBenefits = benefits.filter((field) => "issue" in fact(field));
  const pendingFacts = unresolved.filter((field) => field !== "annualPremium" && !benefits.some((benefit) => benefit === field));

  function editField(field: ScheduleField) {
    if (editor.current) editor.current.open = true;
    document.getElementById(`house-pdf-field-${field}`)?.focus();
  }

  function showFact(field: ScheduleField) {
    const result = fact(field);
    return "value" in result ? <>
      {format(field, result.value)}
      <p className="text-xs text-muted">{result.entered ? confirmed ? t.edited : t.entered
        : confirmed ? `${copy.policyFact} · ${t.confirmedValue}` : t.extracted}</p>
      <Evidence evidence={result.evidence} copy={t} />
    </> : <>
      {confirmed && <p className="text-xs font-semibold text-muted">{copy.needsVerification}</p>}
      <span className="text-sm text-muted">{benefitFields.some((benefit) => benefit === field) && result.issue === "unreadable"
        ? t.benefitUnknown : t[result.issue]}</span>
      {!!result.evidence.length && <Evidence evidence={result.evidence} copy={t} />}
    </>;
  }

  function showFacts(fields: readonly ScheduleField[]) {
    return <dl className="mt-3 grid gap-3 sm:grid-cols-2">
      {fields.map((field) => <div key={field}>
        <dt className="font-medium">{t.fields[field]}</dt><dd>{showFact(field)}</dd>
      </div>)}
    </dl>;
  }

  function general(children: ReactNode) {
    return <div className="mt-3 max-w-prose space-y-2 leading-7">
      <p className="text-xs font-semibold text-muted">{copy.general}</p>
      {children}
    </div>;
  }

  function optionalCondition(field: typeof benefitFields[number]) {
    const condition = schedule?.conditions[field];
    if (condition?.status === "explicit" || condition?.status === "conflicting") {
      return <Evidence evidence={references(condition)} copy={t} />;
    }
    return null;
  }

  const zeroAmendment = schedule?.amended && read("adjustedPremium") === "0.00";
  const noAnnual = schedule && !read("annualPremium");
  const settlement = schedule && read("settlement");

  return <section id="house-policy-reader" className="section-anchor analysis-card" aria-labelledby="house-policy-reader-heading">
    <h2 id="house-policy-reader-heading" className="section-title">{t.title}</h2>
    <p className="mt-2 max-w-3xl leading-7">{t.intro}</p>
    <p className="mt-2 text-sm leading-6 text-muted">{t.supported} {t.scope}</p>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <div className="min-w-0 max-w-full">
        <label htmlFor="house-policy-pdf" className="field-label">{t.file}</label>
        <input ref={input} id="house-policy-pdf" type="file" accept=".pdf,application/pdf" className="analysis-input max-w-full"
          onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void load(file); }} />
      </div>
      {(status && status !== "cancelled" || schedule) && <button type="button" className="clear-button" onClick={() => {
        clear();
        if (status === "loading") setStatus("cancelled");
        input.current?.focus();
      }}>{status === "loading" ? t.cancel : t.clear}</button>}
    </div>
    {status === "loading" && <p role="status">{t.loading}</p>}
    {status === "cancelled" && <p role="status">{t.cancelled}</p>}
    {status && status !== "loading" && status !== "cancelled" && <div className="mt-2">
      <p role="alert" className="field-error">{t.errors[status]}</p>
      <button type="button" className="text-action" onClick={onManual}>{t.manual}</button>
    </div>}
    {DiagnosticPanel && isLocalDevelopment && <Suspense fallback={null}>
      <DiagnosticPanel locale={locale} enabled={diagnosticsEnabled} onEnable={(enabled) => {
        diagnosticConsent.current = enabled;
        setDiagnosticsEnabled(enabled);
        if (!enabled) setDiagnostics(null);
      }} report={diagnosticsEnabled ? diagnostics : null}
        visible={(field) => Boolean(schedule && explainedFields.includes(field))} />
    </Suspense>}
    {schedule && <>
      {!confirmed && <section className="result-panel mt-3" aria-labelledby="house-pdf-review">
        <h3 ref={preview} tabIndex={-1} id="house-pdf-review" className="text-xl font-semibold">{t.review}</h3>
        <p className="mt-2 text-sm font-medium">{t.identity}</p>
        <Identity schedule={schedule} copy={t} />
        {showFacts([...essentialFields, ...(schedule.amended ? ["amendmentDate", "amendmentAmount", "adjustedPremium"] as const : [])])}
        {periodInvalid && <p role="alert" className="mt-2 field-error">{t.periodInvalid}</p>}
      </section>}
      {!confirmed && unresolved.length > 0 && <section className="result-panel mt-3" aria-labelledby="house-pdf-important">
        <h3 id="house-pdf-important" className="text-lg font-semibold">{copy.important}</h3>
        <p className="mt-2">{copy.incomplete}</p>
        <ul className="mt-2 divide-y divide-line">
          {unresolved.map((field) => <li key={field} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <div>
              <p className="font-medium">{t.fields[field]}</p>
              {showFact(field)}
            </div>
            <button type="button" className="text-action" aria-label={`${copy.edit} ${t.fields[field]}`}
              aria-controls={`house-pdf-field-${field}`} onClick={() => editField(field)}>{copy.edit}</button>
          </li>)}
        </ul>
      </section>}
      {confirmed && <section className="result-panel mt-5" aria-labelledby="house-pdf-result">
        <h3 ref={summary} tabIndex={-1} id="house-pdf-result" className="text-xl font-semibold">{t.result}</h3>
        <ExplanationSection id="house-pdf-glance" title={copy.glance}>
          <p className="mt-2 text-xs font-semibold text-muted">{copy.policyFact}</p>
          <Identity schedule={schedule} copy={t} />
          {showFacts(glanceFields)}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-sum-insured" title={copy.sumInsured}>
          {general(<>
            <p>{copy.rebuild}</p>
            <p>{settlement === "Replacement" ? t.replacementNote : settlement === "Sum insured replacement" ? t.sumInsuredNote : t.settlementNote}</p>
            <p><SourceLink href={amiSumInsured}>{copy.amiHome}</SourceLink></p>
          </>)}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-premium" title={copy.premium}>
          {shownPremiumFields.length > 0 && showFacts(shownPremiumFields)}
          {general(<>
            <p>{copy.annual}</p>
            {schedule.amended && <p>{copy.adjustment}</p>}
            {zeroAmendment && <p>{t.zeroAmendment}</p>}
          </>)}
          {noAnnual && <p className="mt-2 font-medium">{copy.needsVerification} · {t.noAnnual}</p>}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-excess" title={copy.excess}>
          {general(<p>{t.excessNote}</p>)}
          {showFacts(excesses)}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-hazards" title={copy.hazards}>
          {showFacts(["naturalHazards"])}
          {general(<>
            <p>{t.hazardsNote}</p>
            <p><SourceLink href={nhCoverGuide}>{copy.nhc}</SourceLink></p>
          </>)}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-benefits" title={copy.benefits}>
          {benefits.length ? <>
            <dl className="mt-3 space-y-4">
              {benefits.map((field) => {
                const value = fact(field);
                return <div key={field} className="border-b border-line pb-3">
                  <dt className="font-medium">{t.fields[field]}</dt>
                  <dd>
                    {showFact(field)}
                    {"value" in value ? <p className="mt-2">
                      {value.entered ? copy.manualBenefit : value.value === "Yes" ? copy.selected : copy.unselected}
                    </p> : value.issue !== "unreadable" && <p className="mt-2">{copy.unknown}</p>}
                    {optionalCondition(field)}
                    {general(<p>{copy.benefitPurpose[field]}</p>)}
                  </dd>
                </div>;
              })}
            </dl>
            <p className="mt-3">{copy.benefitWording}</p>
            <p><SourceLink href={amiWordingExample}>{copy.amiWordingExample}</SourceLink></p>
          </> : <p className="mt-2 text-sm text-muted">{t.noBenefitSelections}</p>}
        </ExplanationSection>
        <ExplanationSection id="house-pdf-checklist" title={t.questions}>
          <p className="mt-2 text-xs font-semibold text-muted">{copy.needsVerification}</p>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {noAnnual && <li>{copy.annualCheck}</li>}
            {pendingFacts.length > 0 && <li>{copy.fieldCheck} — {pendingFacts.map((field) => t.fields[field]).join(locale === "zh" ? "、" : ", ")}{locale === "zh" ? "。" : "."}</li>}
            {unresolvedBenefits.length > 0 && <li>{copy.benefitCheck} — {unresolvedBenefits.map((field) => t.fields[field]).join(locale === "zh" ? "、" : ", ")}{locale === "zh" ? "。" : "."}</li>}
            <li>
              <p className="font-medium">{t.exclusions}</p>
              <p>{t.wording}</p>
              <SourceLink href={amiDocuments}>{copy.amiWording}</SourceLink>
            </li>
          </ul>
        </ExplanationSection>
      </section>}
      <details ref={editor} className="analysis-disclosure mt-4">
        <summary>{t.details}</summary>
        <p className="mt-3 text-sm text-muted">{t.editHelp}</p>
        {editableGroups.filter(([, fields]) => fields.length).map(([group, fields]) => <fieldset key={group} className="mt-4">
          <legend className="font-semibold">{t.group[group]}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.filter(applicable).map((field) => {
              const stated = schedule.fields[field];
              const current = drafts[field] ?? (stated.status === "explicit" ? stated.value : "");
              const error = current.trim() && !reviewValue(field, current);
              return <div key={field} className="min-w-0">
                <label htmlFor={`house-pdf-field-${field}`} className="field-label">{t.fields[field]}</label>
                {group === "benefits" ? <select id={`house-pdf-field-${field}`} className="analysis-input" value={current}
                  aria-describedby={`house-pdf-source-${field}`} onChange={(event) => update(field, event.target.value)}>
                  <option value="">{t.selectionUnknown}</option>
                  <option value="Yes">{t.values.Yes ?? "Yes"}</option>
                  <option value="No">{t.values.No ?? "No"}</option>
                </select> : <input id={`house-pdf-field-${field}`} autoComplete="off" spellCheck={false}
                  className="analysis-input" maxLength={50} value={current}
                  aria-invalid={Boolean(error)} aria-describedby={`house-pdf-source-${field}`}
                  onChange={(event) => update(field, event.target.value)} />}
                <div id={`house-pdf-source-${field}`} className="text-sm text-muted">
                  {error && <p className="field-error">{t.invalid}</p>}
                  {!error && drafts[field] !== undefined && <p>{current.trim() ? confirmed ? t.edited : t.entered : t.withheld}</p>}
                  {stated.status === "not-found" && t.missing}
                  {stated.status === "unreadable" && (group === "benefits" ? t.benefitUnknown : t.unreadable)}
                  {stated.status === "conflicting" && t.conflict}
                  <Evidence evidence={references(stated)} copy={t} />
                  {group === "benefits" && optionalCondition(field as typeof benefitFields[number])}
                </div>
              </div>;
            })}
          </div>
        </fieldset>)}
        {benefitFields.some((field) => schedule.fields[field].status === "not-found") && <button type="button"
          className="text-action mt-3" aria-expanded={showMissingBenefits} onClick={() => setShowMissingBenefits((shown) => !shown)}>
          {t.addBenefit}
        </button>}
      </details>
      {!confirmed && <div className="mt-4 flex flex-wrap items-center gap-4">
        <label className="inline-flex items-start gap-2">
          <input type="checkbox" className="mt-1 size-4" checked={checked}
            onChange={(event) => { setChecked(event.target.checked); setConfirmed(false); }} />{t.check}
        </label>
        <button type="button" className="button-primary disabled:opacity-60" disabled={!checked || invalid || periodInvalid}
          onClick={() => setConfirmed(true)}>{t.explain}</button>
      </div>}
    </>}
    <section className="mt-4 max-w-prose rounded-lg border border-line p-3" aria-labelledby="house-pdf-feedback">
      <h3 id="house-pdf-feedback" className="font-semibold">{t.feedback.title}</h3>
      <p className="mt-1 text-sm">{t.feedback.details}</p>
      <p id="house-pdf-feedback-privacy" className="mt-2 text-sm font-medium">{t.feedback.privacy}</p>
      <div className="flex flex-wrap gap-x-4">
        <a className="text-action" href={communityFeedbackUrl} rel="noreferrer"
          aria-describedby="house-pdf-feedback-public house-pdf-feedback-privacy">{t.feedback.issues}</a>
        <a className="text-action" href={`mailto:${projectContactEmail}`}
          aria-describedby="house-pdf-feedback-privacy">{t.feedback.email}</a>
      </div>
      <p id="house-pdf-feedback-public" className="text-sm text-muted">{t.feedback.public}</p>
    </section>
  </section>;
}
