"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { communityFeedbackUrl, projectContactEmail } from "@/config/community";
import {
  checkTravelPremium, endorsementEdition, optionFields, priceFields, resolveTravelField, reviewFields, travelBrand, travelDelayStatus,
  travelInsurer, travelMoneyFields, travelProduct, travelSources, tripFields, wordingEdition,
  type DelayTerm, type TravelCertificate, type TravelField, type TravelReview,
} from "@/domain/insurance/travel-certificate";
import type { PageReference } from "@/domain/insurance/policy-reader";
import { languageTags, type Locale } from "@/i18n";
import { travelPolicyCopy } from "@/i18n/travel-policy";
import { readTravelPolicyPdf, type TravelPdfDiagnostic, type TravelPdfIssue } from "@/lib/travel-policy-pdf";

type Copy = (typeof travelPolicyCopy)["en"];
type Drafts = Partial<Record<TravelField, string>>;
type Status = TravelPdfIssue | "loading" | "cancelled";
const summaryFields = ["travellers", "destinations", "journeyStart", "journeyEnd", "paidPremium", "totalPremium", "basePremium",
  "cancellationPremium", "standardExcess", "cancellation", "cancellationLimit"] as const;
const priorityFields: readonly TravelField[] = [...summaryFields, "medicalReference", "specifiedItems", "insuranceStart", "insuranceEnd", "issueDate"];
const secondaryFields = reviewFields.filter((field) => !priorityFields.includes(field));
const premiumComponents = ["basePremium", "optionalPremium", "cancellationPremium", "specifiedPremium", "medicalPremium"] as const;
const delayOrder: readonly DelayTerm[] = ["registration", "flightLimit", "travellerLimit", "window", "trigger", "voucher", "voucherCap", "redemption", "exclusions", "additional"];
const option = (field: TravelField) => (optionFields as readonly TravelField[]).includes(field);
const DiagnosticPanel = process.env.NODE_ENV === "development" ? lazy(() => import("./travel-pdf-diagnostic-panel")) : null;
const subscribeHost = () => () => {};
const readHost = () => process.env.NODE_ENV === "development" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
const serverHost = () => false;
function SourceLink({ children, href }: { children: ReactNode; href: string }) {
  return <a className="text-action" href={href} rel="noreferrer">{children}</a>;
}

function Evidence({ entries, copy }: { entries: readonly PageReference[]; copy: Copy }) {
  const documentLabels: Record<string, string> = { certificate: copy.certificate, "premium-statement": copy.invoice, endorsement: copy.endorsement, wording: copy.wording };
  if (!entries.length) return null;
  const references = new Map(entries.map((entry) => [`${entry.document.id}:${entry.page}:${entry.excerpt}`, entry]));
  return <ul className="mt-1 space-y-1 text-xs leading-5 text-muted">
    {Array.from(references, ([key, { document, page, excerpt }]) => <li key={key}>
      {documentLabels[document.kind]} · {copy.page} {page} · <span lang="en-NZ">{excerpt}</span>
    </li>)}
  </ul>;
}

function Explanation({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="mt-5 border-t border-line pt-3">
    <h4 id={id} className="text-lg font-semibold">{heading}</h4>
    {children}
  </section>;
}

export function TravelPolicyReader({ locale }: { locale: Locale }) {
  const t = travelPolicyCopy[locale];
  const [policy, setPolicy] = useState<TravelCertificate | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [checked, setChecked] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnostic, setDiagnostic] = useState<TravelPdfDiagnostic | null>(null);
  const diagnosticConsent = useRef(false);
  const isLocalDevelopment = useSyncExternalStore(subscribeHost, readHost, serverHost);
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const editDetails = useRef<HTMLDetailsElement>(null);
  const secondaryDetails = useRef<HTMLDetailsElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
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
    setRegistered(false);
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
  useEffect(() => { if (policy) reviewHeading.current?.focus(); }, [policy]);
  useEffect(() => { if (confirmed) resultHeading.current?.focus(); }, [confirmed]);

  async function upload(file: File) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setStatus("loading");
    try {
      const read = await readTravelPolicyPdf(file, controller.signal,
        process.env.NODE_ENV === "development" && isLocalDevelopment && diagnosticsEnabled ? (report) => {
          if (diagnosticConsent.current && active.current === controller && !controller.signal.aborted) setDiagnostic(report);
        } : undefined);
      if (active.current !== controller || controller.signal.aborted || !read) return;
      if ("issue" in read) setStatus(read.issue);
      else { setPolicy(read.certificate); setStatus(null); }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function update(field: TravelField, inputValue: string) {
    setDrafts((previous) => ({ ...previous, [field]: inputValue }));
    setChecked(false);
    setConfirmed(false);
    setRegistered(false);
  }

  function jump(field: TravelField) {
    if (editDetails.current) editDetails.current.open = true;
    if (secondaryFields.includes(field) && secondaryDetails.current) secondaryDetails.current.open = true;
    document.getElementById(`travel-field-${field}`)?.focus();
  }

  const facts = policy ? Object.fromEntries(reviewFields.map((field) =>
    [field, resolveTravelField(field, policy.fields[field], drafts[field], policy.unsupported?.[field], policy.coverageGaps?.[field])])) as Record<TravelField, TravelReview> : undefined;
  const read = (field: TravelField) => {
    const fact = facts?.[field];
    return fact && "value" in fact ? fact.value : undefined;
  };
  const stateOf = (field: TravelField) => facts?.[field];
  const shownOptions = optionFields.filter((field) => policy && (policy.fields[field].status !== "not-found" || policy.unsupported?.[field] ||
    policy.coverageGaps?.[field] || drafts[field]?.trim()));
  const dateError = ([["journeyStart", "journeyEnd"], ["insuranceStart", "insuranceEnd"]] as const).some(([start, end]) =>
    Boolean(read(start) && read(end) && read(start)! > read(end)!));
  const invalid = facts && Object.values(facts).some((fact) => "status" in fact && fact.status === "invalid");
  const unresolved = facts ? [...priorityFields, ...secondaryFields].filter((field) => {
    const fact = facts[field];
    return !("value" in fact) && (fact.status === "conflicting" || fact.status === "invalid" || priorityFields.includes(field) &&
      (field !== "totalPremium" || !read("paidPremium")) &&
      ((field !== "cancellationLimit" && field !== "cancellationPremium") || read("cancellation") !== "not-selected" || fact.status !== "not-found"));
  }) : [];
  const issue = stateOf("issueDate");
  const documentedIssue = issue && "value" in issue && !issue.entered && issue.evidence.length ? issue.value : undefined;
  const delay = policy && travelDelayStatus(policy, documentedIssue);
  const registrationTerm = policy?.delay?.terms.registration;
  const beforeEndorsement = !!documentedIssue && documentedIssue < endorsementEdition;
  const registrationAction = policy?.delay && !beforeEndorsement
    ? registrationTerm ? delay === "matched" ? t.terms.registration : t.registrationIfApplicable : t.registrationVerify
    : undefined;
  const medical = stateOf("medicalReference");
  const hasMedicalReference = read("medicalReference") === "referenced";
  const extractedSummary = summaryFields.filter((field) => read(field) !== undefined &&
    (field !== "totalPremium" || read("totalPremium") !== read("paidPremium")));
  const confirmedOptions = shownOptions.filter((field) => field !== "cancellation");
  const reviewOptions = confirmedOptions.filter((field) => read(field) !== undefined);
  const paymentFields = priceFields.filter((field) => policy && (field === "paidPremium" || policy.fields[field].status !== "not-found" ||
    policy.unsupported?.[field] || policy.coverageGaps?.[field] || drafts[field] !== undefined));
  const diagnosticVisibility = process.env.NODE_ENV === "development" && diagnostic?.stage === "certificate-classification" && facts
    ? Object.fromEntries(Object.keys(diagnostic.fields ?? {}).map((key) => {
      const field = key as TravelField;
      const fact = facts[field];
      const visibleInReview = extractedSummary.some((item) => item === field) || reviewOptions.some((item) => item === field) ||
        unresolved.includes(field) || key === "medicalReference" && hasMedicalReference;
      const visibleInExplanation = ([...tripFields, ...paymentFields, "cancellation", "cancellationLimit", ...confirmedOptions] as readonly TravelField[]).includes(field) ||
        key === "medicalReference" && (hasMedicalReference || unresolved.includes("medicalReference"));
      return [field, {
        visibleInReview, visibleInExplanation, editable: reviewFields.includes(field),
        visibleNow: confirmed ? visibleInExplanation : visibleInReview,
        reviewStatus: fact && ("value" in fact ? (fact.entered ? confirmed ? "user-corrected" : "draft" : "explicit") : fact.status),
      }];
    })) : undefined;
  const gstTreatment = policy?.fields.gstTreatment;
  const componentsTax = policy?.fields.premiumComponentsTax;
  const hasEnteredComponents = premiumComponents.some((field) => {
    const fact = facts?.[field];
    return fact && "value" in fact && fact.entered;
  });
  const premium = checkTravelPremium(read, gstTreatment?.status === "explicit" ? gstTreatment.value : undefined,
    componentsTax?.status === "explicit" ? componentsTax.value : undefined, policy ? {
      hasSource: !!policy.premiumBreakdown,
      hasEnteredComponents,
      unresolved: ([...premiumComponents, "gst", "totalPremium"] as const)
        .some((field) => (policy.fields[field].status !== "not-found" || policy.coverageGaps?.[field] || drafts[field] !== undefined) && read(field) === undefined) ||
        read("cancellation") === "selected" && read("cancellationPremium") === undefined && read("optionalPremium") === undefined,
    } : undefined);
  const wording = policy?.wording ?? (delay === "matched" ? policy?.delay?.wording : undefined);
  const showWording = wording && (read("issueDate") ?? wordingEdition) >= wordingEdition;

  function format(field: TravelField, value: string) {
    if (field === "medicalReference") return t.medicalReference;
    if (field === "specifiedItems" && value === "not-selected") return t.noSpecifiedItems;
    if (option(field)) return value === "selected" ? t.statuses.selected : t.statuses["not-selected"];
    if (travelMoneyFields.includes(field as typeof travelMoneyFields[number])) return currency.format(Number(value));
    if (field === "issueDate" || field.endsWith("Start") || field.endsWith("End")) return displayDate.format(new Date(value));
    return value;
  }

  function shown(field: TravelField, compact = false) {
    const fact = stateOf(field);
    if (!fact) return null;
    return <>
      {"value" in fact ? <>
        <span>{field === "medicalReference" && fact.entered ? t.medicalEnteredReference : format(field, fact.value)}</span>
        <p className="text-xs text-muted">{fact.entered ? (confirmed ? t.corrected : t.entered) : confirmed ? t.confirmedDocumentFact : t.documentFact}</p>
      </> : <p className="text-sm text-muted">{confirmed && <strong>{t.verify} · </strong>}{t.statuses[fact.status]}</p>}
      <Evidence entries={compact ? fact.evidence.slice(0, 1) : fact.evidence} copy={t} />
    </>;
  }

  function fields(keys: readonly TravelField[], compact = false) {
    return keys.length ? <dl className="my-3 grid gap-3 sm:grid-cols-2">{keys.map((field) =>
      <div key={field}><dt className="font-medium">{t.fields[field]}</dt><dd>{shown(field, compact)}</dd></div>)}</dl> : null;
  }
  function fieldEditor(field: TravelField) {
    const current = drafts[field] ?? read(field) ?? "";
    const fact = stateOf(field);
    const source = policy?.fields[field];
    const original = drafts[field] === undefined || !source || source.status === "not-found" ? [] :
      source.status === "conflicting" ? source.candidates.flatMap(({ evidence }) => evidence) :
      "evidence" in source ? source.evidence : [];
    const error = !!fact && "status" in fact && fact.status === "invalid";
    const id = `travel-field-${field}`;
    return <div className="min-w-0" key={field}>
      <label className="field-label" htmlFor={id}>{t.fields[field]}</label>
      {field === "medicalReference" || option(field) ? <select id={id} className="analysis-input" aria-describedby={`${id}-source`} value={current}
        onChange={(event) => update(field, event.target.value)}>
        <option value="">{t.statuses["not-found"]}</option>
        {field === "medicalReference" ? <option value="referenced">{t.medicalReferencePresent}</option> : <>
          <option value="selected">{t.statuses.selected}</option>
          <option value="not-selected">{field === "specifiedItems" ? t.noSpecifiedItems : t.statuses["not-selected"]}</option>
        </>}
      </select> : <input id={id} className="analysis-input" autoComplete="off" spellCheck={false} maxLength={180} value={current}
        inputMode={field === "travellers" ? "numeric" : travelMoneyFields.some((moneyField) => moneyField === field) ? "decimal" : undefined}
        aria-invalid={error} aria-describedby={`${id}-source`} onChange={(event) => update(field, event.target.value)} />}
      <div id={`${id}-source`} className="mt-1 text-sm text-muted">{shown(field)}</div>
      {original.length > 0 && <details className="mt-2 text-sm">
        <summary>{t.originalEvidence}</summary>
        <Evidence entries={original} copy={t} />
      </details>}
    </div>;
  }
  function general(text: string) {
    return <div className="mt-2 max-w-prose leading-7"><p className="text-xs font-semibold text-muted">{t.general}</p><p>{text}</p></div>;
  }

  function identity(current: TravelCertificate) {
    return <dl className="mt-3 grid gap-3 sm:grid-cols-2">
      <div><dt className="font-medium">{t.certificate}</dt><dd>{travelBrand}<Evidence entries={[current.identity]} copy={t} /></dd></div>
      <div><dt className="font-medium">{t.product} · {t.single}</dt><dd>{travelProduct}</dd></div>
      <div><dt className="font-medium">{t.insurer}</dt><dd>{current.insurer ? <>{travelInsurer}<Evidence entries={[current.insurer]} copy={t} /></>
        : t.statuses["not-found"]}</dd></div>
    </dl>;
  }

  return <section id="travel-policy-reader" className="section-anchor analysis-card mb-6" aria-labelledby="travel-reader-title">
    <h2 id="travel-reader-title" className="section-title">{t.reader}</h2>
    <p className="mt-2 max-w-prose font-medium">{t.beta}</p>
    <p className="mt-2 max-w-prose leading-7">{t.intro}</p>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <div className="min-w-0 max-w-full">
        <label className="field-label" htmlFor="travel-reader-file">{t.file}</label>
        <input id="travel-reader-file" ref={input} className="analysis-input max-w-full" type="file" accept=".pdf,application/pdf"
          onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />
      </div>
      {(policy || status && status !== "cancelled") && <button type="button" className="clear-button" onClick={() => {
        clear();
        if (status === "loading") setStatus("cancelled");
        input.current?.focus();
      }}>{status === "loading" ? t.cancel : t.clear}</button>}
    </div>
    {status === "loading" && <p role="status">{t.reading}</p>}
    {status === "cancelled" && <p role="status">{t.cancelled}</p>}
    {status && status !== "loading" && status !== "cancelled" && <p role="alert" className="field-error">{t.errors[status]}</p>}
    {DiagnosticPanel && isLocalDevelopment && <Suspense fallback={null}>
      <DiagnosticPanel locale={locale} enabled={diagnosticsEnabled} diagnostic={diagnostic} visibility={diagnosticVisibility} onEnable={(enabled) => {
        diagnosticConsent.current = enabled;
        setDiagnosticsEnabled(enabled);
        if (!enabled) setDiagnostic(null);
      }} />
    </Suspense>}
    {policy && <>
      {!confirmed && <>
        <section className="result-panel mt-4" aria-labelledby="travel-review-title">
          <h3 ref={reviewHeading} tabIndex={-1} id="travel-review-title" className="text-xl font-semibold">{t.review}</h3>
          {identity(policy)}
          {fields(extractedSummary, true)}
          {reviewOptions.length > 0 && <details className="analysis-disclosure mt-3">
            <summary>{t.options}</summary>
            {fields(reviewOptions, true)}
          </details>}
          {hasMedicalReference && <div className="mt-2">{shown("medicalReference", true)}</div>}
          {dateError && <p role="alert" className="field-error">{t.validDates}</p>}
        </section>
        {unresolved.length > 0 && <section className="result-panel mt-4" aria-labelledby="travel-important">
          <h3 id="travel-important" className="text-lg font-semibold">{t.important}</h3>
          {unresolved.length > 0 && <ul className="divide-y divide-line">
            {unresolved.map((field) => <li key={field} className="flex flex-wrap justify-between gap-2 py-2">
              <div><p className="font-medium">{t.fields[field]}</p>{shown(field)}</div>
              <button type="button" className="text-action" onClick={() => jump(field)} aria-label={`${t.edit} ${t.fields[field]}`}>{t.edit}</button>
            </li>)}
          </ul>}
        </section>}
        {registrationAction && <Explanation id="travel-review-before-departure" heading={t.preTravel}>
          <p>{registrationAction}</p>
          {registrationTerm ? <Evidence entries={[registrationTerm]} copy={t} /> :
            <p className="mt-2"><strong>{t.officialGuidance}</strong> · {t.officialRegistration}</p>}
          <p><SourceLink href={travelSources.delay}>{t.registration}</SourceLink></p>
        </Explanation>}
      </>}
      {confirmed && <section className="result-panel mt-4" aria-labelledby="travel-result-title">
        <h3 ref={resultHeading} tabIndex={-1} id="travel-result-title" className="text-xl font-semibold">{t.result}</h3>
        {unresolved.length > 0 && <Explanation id="travel-unresolved" heading={t.important}>
          <p className="max-w-prose text-muted">{t.unresolvedExplanation}</p>
          <ul className="mt-2 list-disc pl-5">
            {unresolved.map((field) => <li key={field}>{t.fields[field]}</li>)}
          </ul>
        </Explanation>}
        <Explanation id="travel-trip" heading={t.trip}>
          {identity(policy)}
          {fields(tripFields.filter((field) => field !== "standardExcess"))}
          {general(t.tripHelp)}
        </Explanation>
        <Explanation id="travel-payment" heading={t.paid}>
          {fields(paymentFields)}
          {general(t.priceHelp)}
          {!read("paidPremium") && <p className="mt-2">{t.unknownPaid}</p>}
          <p className="mt-2">{premium === "matches" ? t.premiumMatches : premium === "mismatch" ? t.premiumMismatch : t.premiumUnverified}</p>
          {hasEnteredComponents && <p className="text-sm text-muted">{t.manualArithmetic}</p>}
          {read("optionalPremium") && read("cancellationPremium") && <p className="text-sm text-muted">{t.optionalSubtotal}</p>}
        </Explanation>
        <Explanation id="travel-excess" heading={t.excess}>
          {fields(["standardExcess"])}
          {general(t.excessHelp)}
        </Explanation>
        <Explanation id="travel-cancellation" heading={t.cancellation}>
          {fields(["cancellation", "cancellationLimit"])}
          {general(t.cancelHelp)}
        </Explanation>
        <Explanation id="travel-options" heading={t.options}>
          {confirmedOptions.length ? fields(confirmedOptions)
            : <p className="mt-2">{t.noOptions}</p>}
          {general(t.optionsHelp)}
        </Explanation>
        <Explanation id="travel-delays" heading={t.delays}>
          <p className="mt-2">{delay === "matched" ? t.delayMatched : delay === "unverified" ? t.delayUnverified : t.delayMissing}</p>
          {policy.delay && <>
            <p className="mt-2 font-medium">{t.delayAttached}</p>
            <Evidence entries={[policy.delay.identity, ...(policy.delay.underlyingPolicy ? [policy.delay.underlyingPolicy] : [])]} copy={t} />
            {policy.delay.effectiveDate && policy.delay.edition && <div className="mt-2">
              <p>{t.delayEffectiveDate} · {displayDate.format(new Date(policy.delay.effectiveDate))}</p>
              <Evidence entries={[policy.delay.edition]} copy={t} />
            </div>}
            <p className="mt-3 font-medium">{t.delayDocumented}</p>
            <ul className="mt-3 space-y-2">
              {delayOrder.map((key) => {
                const reference = policy.delay?.terms[key];
                return reference && <li key={key}>
                  {key === "registration" && <strong className="text-sm">{t.registrationDeadline}</strong>}
                  <p>{t.terms[key]}</p>
                  <Evidence entries={[reference]} copy={t} />
                </li>;
              })}
            </ul>
            {!policy.delay.terms.registration && <p className="mt-2"><strong>{t.registrationDeadline}</strong> · {t.registrationDeadlineUnresolved}</p>}
            {delayOrder.some((key) => !policy.delay?.terms[key]) && <p className="mt-2">{t.verify} · {t.delayPartial}</p>}
            <p className="mt-2">{registered ? t.flightConfirmed : t.flightUnknown}</p>
            {delay === "matched" && policy.delay.terms.registration && <label className="mt-2 inline-flex items-start gap-2">
              <input type="checkbox" className="mt-1 size-4" checked={registered} onChange={(event) => setRegistered(event.target.checked)} />{t.flightCheck}
            </label>}
          </>}
          <div className="mt-4 max-w-prose border-t border-line pt-3">
            <h5 className="font-semibold">{t.officialGuidance}</h5>
            <p className="mt-1">{t.officialRegistration}</p>
            <p className="mt-1"><SourceLink href={travelSources.delay}>{t.registration}</SourceLink></p>
          </div>
        </Explanation>
        <Explanation id="travel-medical" heading={t.medical}>
          {medical && (hasMedicalReference || unresolved.includes("medicalReference")) && <div className="mt-2">{shown("medicalReference")}</div>}
          {general(t.medicalHelp)}
        </Explanation>
        <Explanation id="travel-checklist" heading={t.checklist}>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>{t.recommended} · {showWording ? t.wordingMatched : t.wordingUnknown}
              {showWording && <Evidence entries={[wording]} copy={t} />}
              {policy.attachedWording && <Evidence entries={[policy.attachedWording]} copy={t} />}
              {!policy.attachedWording && <p>{t.wordingNotAttached}</p>}
              <p><SourceLink href={travelSources.wording}>{t.sourceWording}</SourceLink></p>
            </li>
            {hasMedicalReference && <li>{t.medicalCheck}</li>}
            {!hasMedicalReference && unresolved.includes("medicalReference") && <li>{t.medicalReferenceCheck}</li>}
            {unresolved.includes("cancellation") || unresolved.includes("cancellationLimit") ? <li>{t.cancellationCheck}</li> : null}
            {registrationAction && <li>
              <p>{registered ? t.flightConfirmed : registrationAction}</p>
              <SourceLink href={travelSources.delay}>{t.registration}</SourceLink>
            </li>}
            {beforeEndorsement
              ? <li>{t.notApplicable} · {t.registrationTooEarly}</li>
              : !registrationAction && <li>{t.recommended} · {t.registrationVerify}</li>}
            {!read("paidPremium") && <li>{t.recommended} · {t.paymentCheck}</li>}
            {unresolved.some((field) => field === "destinations" || field === "travellers" || /Start$|End$/.test(field)) &&
              <li>{t.recommended} · {t.tripCheck}</li>}
            {shownOptions.some((field) => read(field) !== "selected") && <li>{t.recommended} · {t.activityCheck}</li>}
            <li><SourceLink href={travelSources.advice}>{t.advice}</SourceLink></li>
            <li><SourceLink href={travelSources.emergency}>{t.emergency}</SourceLink></li>
          </ul>
        </Explanation>
      </section>}
      <details ref={editDetails} className="analysis-disclosure mt-4">
        <summary>{t.details}</summary>
        <p className="my-3 max-w-prose text-sm text-muted">{t.editHelp}</p>
        <div className="grid gap-3 sm:grid-cols-2">{priorityFields.map(fieldEditor)}</div>
        <details ref={secondaryDetails} className="analysis-disclosure mt-4">
          <summary>{t.moreFields}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{secondaryFields.map(fieldEditor)}</div>
        </details>
      </details>
      {!confirmed && <div className="mt-4 flex flex-wrap items-center gap-4">
        <label className="inline-flex items-start gap-2"><input className="mt-1 size-4" type="checkbox" checked={checked}
          onChange={(event) => setChecked(event.target.checked)} />{t.confirm}</label>
        <button type="button" disabled={!checked || !!invalid || dateError} className="button-primary disabled:opacity-60" onClick={() => setConfirmed(true)}>{t.explain}</button>
      </div>}
    </>}
    <section className="mt-4 max-w-prose rounded-lg border border-line p-3" aria-labelledby="travel-pdf-feedback">
      <h3 id="travel-pdf-feedback" className="font-semibold">{t.feedback.title}</h3>
      <p className="mt-1 text-sm">{t.feedback.details}</p>
      <p id="travel-pdf-feedback-privacy" className="mt-2 text-sm font-medium">{t.feedback.privacy}</p>
      <div className="flex flex-wrap gap-x-4">
        <a className="text-action" href={communityFeedbackUrl} rel="noreferrer"
          aria-describedby="travel-pdf-feedback-public travel-pdf-feedback-privacy">{t.feedback.issues}</a>
        <a className="text-action" href={`mailto:${projectContactEmail}`}
          aria-describedby="travel-pdf-feedback-privacy">{t.feedback.email}</a>
      </div>
      <p id="travel-pdf-feedback-public" className="text-sm text-muted">{t.feedback.public}</p>
    </section>
  </section>;
}
