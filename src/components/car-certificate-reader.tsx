"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { carChoices, carDateFields, carFields, resolveCarField, type CarCertificate, type CarField, type CarReview } from "@/domain/insurance/car-certificate";
import type { PageReference } from "@/domain/insurance/policy-reader";
import { languageTags, type Locale } from "@/i18n";
import { carCertificateCopy } from "@/i18n/car-certificate";
import { readCarCertificatePdf, type CarPdfIssue } from "@/lib/car-certificate-pdf";
import type { CarPdfDiagnostic } from "@/lib/car-certificate-diagnostics";
import { pdfDiagnosticLoopbackHosts } from "@/lib/pdf-classification-diagnostics";

const sources = {
  icnz: "https://www.icnz.org.nz/individuals/motor/",
  amiCover: "https://www.ami.co.nz/compare-car-insurance",
  amiWording: "https://www.ami.co.nz/policy-documents",
} as const;
const publicFields = carFields.filter((field) => field !== "registration");
const vehicleParts = ["year", "make", "model"] as const;
const dates = new Set<CarField>(carDateFields);
const nzDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Pacific/Auckland" });
type Copy = (typeof carCertificateCopy)["en"];
type Status = CarPdfIssue | "loading" | "cancelled";
const DiagnosticPanel = process.env.NODE_ENV === "development" ? lazy(() => import("./car-certificate-diagnostic-panel")) : null;
const subscribeHost = () => () => {};
const localHost = () => process.env.NODE_ENV === "development" && pdfDiagnosticLoopbackHosts.includes(window.location.hostname);
const serverHost = () => false;

type ResultRow = { id: string; label: string; summary: ReactNode; detail: ReactNode };

function ResultList({ rows, label }: { rows: readonly ResultRow[]; label: string }) {
  return <ul role="list" aria-label={label} className="divide-y divide-line rounded-xl border border-line bg-white">
    {rows.map((row) => <li key={row.id} data-field={row.id}>
      <details className="group/row">
        <summary className="grid min-h-12 cursor-pointer list-none grid-cols-[minmax(0,32%)_minmax(0,1fr)_16px] items-center gap-x-2 rounded-lg px-3 py-2 text-sm hover:bg-[#f4f8f2] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#245c49] group-open/row:bg-[#f4f8f2] sm:grid-cols-[minmax(0,24%)_minmax(0,1fr)_16px] sm:gap-x-4 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="wrap-anywhere text-muted">{row.label}</span>
          <span className="min-w-0 font-semibold tabular-nums wrap-anywhere">{row.summary}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"
            className="text-green group-open/row:rotate-180">
            <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="space-y-3 px-3 py-3 text-sm wrap-anywhere sm:px-5">{row.detail}</div>
      </details>
    </li>)}
  </ul>;
}

function Evidence({ entries, copy, original = false }: { entries: readonly PageReference[]; copy: Copy; original?: boolean }) {
  const distinct = [...new Map(entries.map((entry) => [entry.page + ":" + entry.excerpt, entry])).values()];
  if (!distinct.length) return null;
  return <div className="mt-1 text-xs text-muted">
    <p className="font-semibold">{original ? copy.original : copy.evidence}</p>
    {distinct.map(({ page, excerpt }) => <p key={page + ":" + excerpt}>
      {copy.page} {page} <span lang="en-NZ">· {excerpt}</span>
    </p>)}
  </div>;
}

export function CarCertificateReader({ locale }: { locale: Locale }) {
  const t = carCertificateCopy[locale];
  const [certificate, setCertificate] = useState<CarCertificate | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<CarField, string>>>({});
  const [status, setStatus] = useState<Status | null>(null);
  const [checked, setChecked] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [diagnostic, setDiagnostic] = useState<CarPdfDiagnostic | null>(null);
  const diagnosticConsent = useRef(false);
  const isLocalDevelopment = useSyncExternalStore(subscribeHost, localHost, serverHost);
  const active = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const clear = useCallback(() => {
    active.current?.abort();
    active.current = null;
    if (input.current) input.current.value = "";
    setCertificate(null);
    setDrafts({});
    setStatus(null);
    setChecked(false);
    setConfirmed(false);
    setShowRegistration(false);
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
  useEffect(() => { if (certificate) heading.current?.focus(); }, [certificate, confirmed]);

  async function upload(file: File) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setStatus("loading");
    try {
      const result = await readCarCertificatePdf(file, controller.signal,
        process.env.NODE_ENV === "development" && isLocalDevelopment && diagnosticConsent.current ? (report) => {
          if (active.current === controller && !controller.signal.aborted && diagnosticConsent.current) setDiagnostic(report);
        } : undefined);
      if (active.current !== controller || controller.signal.aborted || !result) return;
      if ("issue" in result) setStatus(result.issue);
      else {
        setCertificate(result.certificate);
        setStatus(null);
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function reset(cancelled = false) {
    clear();
    if (cancelled) setStatus("cancelled");
    uploadButton.current?.focus();
  }

  function update(field: CarField, value: string) {
    setDrafts((previous) => ({ ...previous, [field]: value }));
    setChecked(false);
  }

  const review = (field: CarField) => certificate && resolveCarField(field, certificate.fields[field], drafts[field]);
  const value = (field: CarField) => {
    const fact = review(field);
    return fact && "value" in fact ? fact.value : undefined;
  };
  const start = value("startDate");
  const end = value("endDate");
  const invalidDates = !!start && !!end && start > end;
  const invalidFields = carFields.filter((field) => review(field)?.status === "invalid");
  const description = value("vehicleDescription");
  const suppliedParts = vehicleParts.filter((field) => review(field)?.status !== "not-found");
  const insured = value("sumInsured");
  const currency = value("currency");
  const bareDollar = certificate?.sumInsuredHasDollarSign && review("sumInsured")?.status === "explicit" && !currency;
  const expired = end && end < nzDay.format(new Date());
  const formatter = new Intl.DateTimeFormat(languageTags[locale], { dateStyle: "medium", timeZone: "UTC" });

  function display(field: CarField, raw: string) {
    if (dates.has(field)) return formatter.format(new Date(raw + "T00:00:00Z"));
    if (field === "sumInsured") return (bareDollar ? "$" : "") + new Intl.NumberFormat(languageTags[locale], {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(Number(raw));
    return Object.hasOwn(t.options, raw) ? t.options[raw as keyof typeof t.options] : raw;
  }

  function statusText(status: CarReview["status"]) {
    return {
      explicit: "", user: confirmed ? t.confirmed : t.entered, "not-found": t.notProvided,
      unreadable: t.unreadable, conflicting: t.conflicting, cleared: t.cleared, invalid: t.invalid,
    }[status];
  }

  function factText(field: CarField) {
    const fact = review(field);
    if (!fact) return null;
    const note = statusText(fact.status);
    return "value" in fact ? <>{display(field, fact.value)}{note && <span className="text-xs text-muted"> · {note}</span>}</> :
      <span className="text-xs text-muted">{note}</span>;
  }

  function editor(field: CarField) {
    const source = certificate?.fields[field];
    if (!source) return null;
    const current = drafts[field] ?? (source.status === "explicit" ? source.value : "");
    const id = "car-certificate-" + field;
    const options = carChoices[field as keyof typeof carChoices];
    const invalidField = review(field)?.status === "invalid";
    const help = invalidField ? t.invalid : dates.has(field) ? t.dateHelp : field === "sumInsured" ? t.amountHelp :
      field === "interestedParty" ? t.interestHelp : undefined;
    const attributes = {
      id, className: "analysis-input mt-1 w-full",
      "aria-describedby": help ? id + "-help" : undefined,
      "aria-invalid": invalidField || (field === "startDate" || field === "endDate") && invalidDates || undefined,
    };
    return <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-medium">{t.labels[field]}</label>
      {options ? <select {...attributes} value={current} onChange={(event) => update(field, event.target.value)}>
        <option value="">{t.cleared}</option>
        {options.map((option) => <option key={option} value={option}>{t.options[option]}</option>)}
      </select> : <input {...attributes} type="text" value={current} autoComplete="off" spellCheck={false}
        maxLength={field === "registration" ? 8 : 64} inputMode={field === "sumInsured" ? "decimal" : field === "year" ? "numeric" : undefined}
        onChange={(event) => update(field, event.target.value)} />}
      {help && <p id={id + "-help"} className="mt-1 text-sm text-muted">{help}</p>}
    </div>;
  }

  function fieldDetail(field: CarField, showPart = false) {
    const source = certificate?.fields[field];
    if (!source) return null;
    const original = drafts[field] !== undefined;
    const evidence = source.status === "conflicting" ? source.candidates.flatMap((candidate) => candidate.evidence) :
      source.status === "explicit" || source.status === "unreadable" ? source.evidence : [];
    return <div key={field} data-detail-field={field}>
      {confirmed ? <p className="font-medium">{t.labels[field]}{(showPart || !evidence.length) && <> · {factText(field)}</>}</p> : editor(field)}
      <Evidence entries={evidence} copy={t} original={original} />
      {source.status === "conflicting" && <ul className="list-disc ps-5 text-sm">
        {source.candidates.map((candidate) => <li key={candidate.value}>{display(field, candidate.value)}</li>)}
      </ul>}
      {original && source.status === "explicit" && <p className="text-sm text-muted">{display(field, source.value)}</p>}
    </div>;
  }

  function recordedDetails() {
    if (!certificate) return null;
    const singleRow = (field: CarField): ResultRow => ({
      id: field, label: t.labels[field], summary: factText(field), detail: fieldDetail(field),
    });
    // A combined description stays intact. Separate parts remain available in the same row.
    const visibleParts = description ? suppliedParts : suppliedParts.filter((field) => value(field) !== undefined);
    const showDescription = !!description || review("vehicleDescription")?.status !== "not-found" || !visibleParts.length;
    const rows: ResultRow[] = [
      { id: "provider", label: t.brand, summary: <>{certificate.brand.value}
        <span className="block text-xs font-medium text-muted">{t.insurer} · {certificate.insurer.value}</span></>,
        detail: <>
          <div><p className="font-medium">{t.brand}</p><Evidence entries={[certificate.brand.evidence]} copy={t} /></div>
          <div><p className="font-medium">{t.insurer}</p><Evidence entries={[certificate.insurer.evidence]} copy={t} /></div>
        </> },
      singleRow("cover"),
      { id: "vehicle", label: t.vehicle, summary: <span className="flex flex-wrap gap-x-2 gap-y-1">
        {showDescription && <span data-field="vehicleDescription">{factText("vehicleDescription")}</span>}
        {!description && visibleParts.map((field) => <span data-field={field} key={field}>{factText(field)}</span>)}
        {suppliedParts.filter((field) => description ? review(field)?.status !== "explicit" : !value(field)).map((field) =>
          <span key={field} data-field={!description ? field : undefined} className="text-xs">{t.labels[field]} · {factText(field)}</span>)}
      </span>, detail: <>
        {fieldDetail("vehicleDescription")}
        {vehicleParts.map((field) => <div key={field} data-field={description && suppliedParts.includes(field) ? field : undefined}>
          {fieldDetail(field, !!description && suppliedParts.includes(field))}
        </div>)}
      </> },
      { id: "period", label: t.period, summary: <span className="flex flex-wrap gap-x-2 gap-y-1">
        <span data-field="startDate"><span className="sr-only">{t.labels.startDate} </span>{factText("startDate")}</span>
        <span aria-hidden="true">–</span>
        <span data-field="endDate"><span className="sr-only">{t.labels.endDate} </span>{factText("endDate")}</span>
      </span>, detail: <>{fieldDetail("startDate")}{fieldDetail("endDate")}</> },
      singleRow("basis"),
      { id: "sumInsured", label: t.labels.sumInsured, summary: <span className="flex flex-wrap gap-x-2 gap-y-1">
        <span>{factText("sumInsured")}</span>
        <span data-field="currency">{insured && !currency ? <span className="text-xs text-muted">
          {t.checkCurrency}{review("currency")?.status !== "not-found" && <> · {factText("currency")}</>}
        </span> : (currency || review("currency")?.status !== "not-found") && factText("currency")}</span>
      </span>, detail: <>
        {bareDollar && <p>{t.bareDollar}</p>}
        {fieldDetail("sumInsured")}
        {fieldDetail("currency")}
      </> },
      singleRow("interestedParty"),
    ];
    return <>
      <p className="mb-2 text-sm text-muted">{t.expandRows}</p>
      <ResultList rows={rows} label={t.facts} />
    </>;
  }

  function certificateHeader() {
    return <div className="mt-2 space-y-1 text-sm">
      <p><strong>{t.documentType}</strong>{review("issueDate")?.status !== "not-found" &&
        <span data-field="issueDate"> · {t.labels.issueDate} · {factText("issueDate")}</span>}</p>
      <p>{t.snapshot}</p>
      {expired && <p className="font-semibold">{t.expired}</p>}
    </div>;
  }

  function focusCorrection(field: CarField) {
    if (field === "registration" && !showRegistration) flushSync(() => setShowRegistration(true));
    const control = document.getElementById("car-certificate-" + field);
    for (let panel = control?.closest("details"); panel; panel = panel.parentElement?.closest("details")) panel.open = true;
    control?.focus();
  }

  function explainedChecks() {
    const labels = publicFields.filter((field) => {
      if (field === "cover") return false; // The opening sentence already describes this field.
      const status = review(field)?.status;
      if (status === "explicit" || status === "user") return false;
      if (status !== "not-found") return true;
      if (vehicleParts.some((part) => part === field)) return false;
      if (field === "vehicleDescription") return !vehicleParts.some(value);
      return field !== "issueDate" && (field !== "currency" || !!insured && !bareDollar);
    }).map((field) => t.labels[field]);
    const cover = value("cover");
    const basis = value("basis");
    return <section className="space-y-2 text-sm" aria-label={t.checkDetails}>
      <p>{cover ? t.reviewedCover(display("cover", cover)) : t.unresolvedCover} {basis && t.reviewedBasis(display("basis", basis))}</p>
      <h4 className="font-semibold">{t.checkDetails}</h4>
      <ul className="list-disc space-y-1 ps-5">
        <li>{t.checkPolicy}</li>
        {bareDollar && <li>{t.bareDollar}</li>}
        {labels.length > 0 && <li>{t.reviewUnresolved(new Intl.ListFormat(languageTags[locale]).format(labels))}</li>}
      </ul>
    </section>;
  }

  function missingDetails() {
    return <section className="mt-4 text-sm" aria-label={t.missingHeading}>
      <p>{t.supporting} <a className="text-action" href={sources.amiWording} rel="noreferrer">{t.amiWording}</a></p>
    </section>;
  }

  return <section id="car-certificate-reader" aria-labelledby="car-certificate-title" className="analysis-card my-6">
    <h2 id="car-certificate-title" className="text-xl font-semibold">{t.title}</h2>
    <p className="mt-2 text-sm font-medium">{t.beta}</p>
    <p className="mt-2 text-sm text-muted">{t.privacy}</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <input ref={input} className="sr-only" type="file" accept=".pdf,application/pdf" tabIndex={-1} aria-hidden="true"
        aria-label={t.file} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
      <button ref={uploadButton} type="button" className="button-primary" onClick={() => input.current?.click()}>{t.upload}</button>
      {status === "loading" && <button type="button" className="button-secondary" onClick={() => reset(true)}>{t.cancel}</button>}
      {(certificate || status && status !== "loading") && <button type="button" className="button-secondary" onClick={() => reset()}>{t.clear}</button>}
    </div>
    {status === "loading" || status === "cancelled" ? <p className="mt-3 text-sm" role="status">{t[status]}</p> :
      status && <p className="mt-3 text-sm font-semibold" role="alert">{t.errors[status]}</p>}
    {process.env.NODE_ENV === "development" && isLocalDevelopment && DiagnosticPanel && <Suspense fallback={null}>
      <DiagnosticPanel locale={locale} enabled={diagnosticsEnabled} diagnostic={diagnostic} onEnable={(enabled) => {
        diagnosticConsent.current = enabled;
        setDiagnosticsEnabled(enabled);
        setDiagnostic(null);
      }} />
    </Suspense>}
    {certificate && !confirmed && <section aria-labelledby="car-certificate-review" className="mt-5 border-t border-line pt-4">
      <h3 id="car-certificate-review" ref={heading} tabIndex={-1} className="text-lg font-semibold">{t.review}</h3>
      {certificateHeader()}
      <div className="mt-3">{recordedDetails()}</div>
      <details className="analysis-disclosure mt-3 print:hidden" onToggle={(event) => setShowRegistration(event.currentTarget.open)}>
        <summary>{t.registrationReview}</summary>
        {showRegistration && <>
          <p className="mt-2 text-sm text-muted">{t.registrationHelp}</p>
          <p data-field="registration" className="my-2 text-sm">{factText("registration")}</p>
          {fieldDetail("registration")}
        </>}
      </details>
      <details className="analysis-disclosure mt-3">
        <summary>{t.edit}</summary>
        <p className="mt-2 text-sm text-muted">{t.partial}</p>
        <div className="mt-3 space-y-3">
          <Evidence entries={[certificate.identity]} copy={t} />
          {fieldDetail("issueDate")}
        </div>
      </details>
      {invalidDates && <p role="alert" className="mt-3 text-sm">{t.datesInvalid}</p>}
      {(invalidFields.length > 0 || invalidDates) && <ul aria-label={t.checkDetails} className="mt-2 list-disc ps-5 text-sm">
        {[...invalidFields, ...(invalidDates ? ["endDate" as const] : [])].map((field) => <li key={field} className={field === "registration" ? "print:hidden" : undefined}>
          <button className="text-action" type="button" onClick={() => focusCorrection(field)}>
            {field === "registration" ? t.fixPrivate : t.fixField(t.labels[field])}
          </button>
          {invalidFields.includes(field) && <span> · {t.invalid}</span>}
        </li>)}
      </ul>}
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        {t.confirmation}
      </label>
      <button className="button-primary mt-3" type="button" disabled={!checked || invalidFields.length > 0 || invalidDates}
        onClick={() => { setShowRegistration(false); setConfirmed(true); }}>{t.proceed}</button>
      {missingDetails()}
    </section>}
    {certificate && confirmed && <section aria-labelledby="car-certificate-explanation" className="mt-5 space-y-4 border-t border-line pt-4">
      <h3 id="car-certificate-explanation" ref={heading} tabIndex={-1} className="text-lg font-semibold">{t.explanation}</h3>
      {explainedChecks()}
      {certificateHeader()}
      <details className="analysis-disclosure">
        <summary>{t.reviewedDetails}</summary>
        {recordedDetails()}
        <div className="mt-3 space-y-3 text-sm">
          <Evidence entries={[certificate.identity]} copy={t} />
          {fieldDetail("issueDate")}
        </div>
      </details>
      <button type="button" className="button-secondary" onClick={() => { setChecked(false); setConfirmed(false); }}>{t.back}</button>
      {missingDetails()}
      <section aria-label={t.general} className="space-y-2 text-sm">
        <h4 className="font-semibold">{t.general}</h4>
        <h5 className="font-semibold">{t.covers}</h5>
        {t.coverTypes.map((text) => <p key={text}>{text}</p>)}
        <h5 className="font-semibold">{t.valueHeading}</h5>
        <p>{t.valueExplanation}</p>
        <h5 className="font-semibold">{t.interestHeading}</h5>
        <p>{t.interestExplanation}</p>
        <h5 className="font-semibold">{t.sources}</h5>
        <ul className="list-disc space-y-1 ps-5">
          <li><a className="text-action" href={sources.icnz} rel="noreferrer">{t.icnz}</a></li>
          <li><a className="text-action" href={sources.amiCover} rel="noreferrer">{t.amiCover}</a></li>
        </ul>
      </section>
    </section>}
  </section>;
}
