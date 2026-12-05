"use client";

import type { Locale } from "@/i18n";
import { travelDiagnosticCopy } from "@/i18n/travel-pdf-diagnostics";
import type { TravelPdfDiagnostic } from "@/lib/travel-policy-pdf";

export default function TravelPdfDiagnosticPanel({ locale, enabled, onEnable, diagnostic, visibility }: {
  locale: Locale;
  enabled: boolean;
  onEnable: (enabled: boolean) => void;
  diagnostic: TravelPdfDiagnostic | null;
  visibility?: Record<string, { visibleInReview: boolean; visibleInExplanation: boolean; editable: boolean; visibleNow: boolean; reviewStatus?: string }>;
}) {
  const t = travelDiagnosticCopy[locale];
  const report = diagnostic?.stage === "certificate-classification" && diagnostic.fields && visibility ? {
    ...diagnostic,
    fields: Object.fromEntries(Object.entries(diagnostic.fields).map(([field, trace]) => [field, { ...trace, review: visibility[field] }])),
  } : diagnostic;
  return <details className="analysis-disclosure mt-4" open={enabled}>
    <summary>{t.title}</summary>
    <label className="mt-3 flex items-start gap-2">
      <input type="checkbox" checked={enabled} onChange={(event) => onEnable(event.target.checked)} />
      {t.enable}
    </label>
    <p className="mt-2 text-sm text-muted">{t.help}</p>
    {report && <textarea className="analysis-input mt-2 w-full font-mono text-xs" rows={10} readOnly
      aria-label={t.report} value={JSON.stringify(report, null, 2)} />}
  </details>;
}
