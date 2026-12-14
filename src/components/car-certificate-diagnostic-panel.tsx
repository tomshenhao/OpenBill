"use client";

import type { Locale } from "@/i18n";
import { carDiagnosticCopy } from "@/i18n/car-certificate-diagnostics";
import { carDiagnosticRevision, type CarPdfDiagnostic } from "@/lib/car-certificate-diagnostics";
import PdfClassificationDiagnosticPanel from "./pdf-classification-diagnostic-panel";

export default function CarCertificateDiagnosticPanel({ locale, enabled, onEnable, diagnostic }: {
  locale: Locale;
  enabled: boolean;
  onEnable: (enabled: boolean) => void;
  diagnostic: CarPdfDiagnostic | null;
}) {
  return <PdfClassificationDiagnosticPanel copy={carDiagnosticCopy[locale]} revision={carDiagnosticRevision}
    enabled={enabled} onEnable={onEnable} report={diagnostic} />;
}
