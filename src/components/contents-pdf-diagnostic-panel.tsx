"use client";

import type { Locale } from "@/i18n";
import { contentsDiagnosticCopy } from "@/i18n/contents-pdf-diagnostics";
import { contentsDiagnosticRevision, type ContentsPdfDiagnostic } from "@/lib/contents-pdf-diagnostics";

export default function ContentsPdfDiagnosticPanel({ locale, enabled, onEnable, diagnostic }: {
  locale: Locale;
  enabled: boolean;
  onEnable: (enabled: boolean) => void;
  diagnostic: ContentsPdfDiagnostic | null;
}) {
  const t = contentsDiagnosticCopy[locale];
  const report = diagnostic ? {
    ...diagnostic,
    latestClassifierInvoked: diagnostic.revision === contentsDiagnosticRevision && diagnostic.classifier.invoked,
  } : null;
  return <details className="analysis-disclosure mt-4">
    <summary>{t.title}</summary>
    <p className="mt-2 text-xs text-muted">{t.expected} · <code>{contentsDiagnosticRevision}</code></p>
    <label className="mt-3 flex items-start gap-2">
      <input type="checkbox" checked={enabled} onChange={(event) => onEnable(event.target.checked)} />
      {t.enable}
    </label>
    <p className="mt-2 text-sm text-muted">{t.help}</p>
    {report && <textarea className="analysis-input mt-2 w-full font-mono text-xs" rows={16} readOnly
      aria-label={t.report} value={JSON.stringify(report, null, 2)} />}
  </details>;
}
