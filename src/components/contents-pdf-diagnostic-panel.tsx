"use client";

import type { Locale } from "@/i18n";
import { contentsDiagnosticCopy } from "@/i18n/contents-pdf-diagnostics";
import { contentsDiagnosticRevision, type ContentsPdfDiagnostic } from "@/lib/contents-pdf-diagnostics";
import PdfClassificationDiagnosticPanel from "./pdf-classification-diagnostic-panel";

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
  return <PdfClassificationDiagnosticPanel copy={t} revision={contentsDiagnosticRevision} enabled={enabled} onEnable={onEnable} report={report} />;
}
