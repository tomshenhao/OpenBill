import type { CarClassificationTrace } from "../domain/insurance/car-certificate";
import type { PdfIssue } from "./local-pdf";

export const carDiagnosticRevision = "car-015.1.1-r1";

export type CarPdfDiagnostic = {
  revision: string | null;
  pdfParsing: "succeeded" | "failed" | "unknown";
  pdfGate: PdfIssue | "worker-failed" | null;
  pageCount: number | null;
  page1TextItemCount: number | null;
  classifier: CarClassificationTrace;
  finalClassification: "accepted" | "rejected" | "not-run";
};

export function emptyCarDiagnostic(pdfGate: CarPdfDiagnostic["pdfGate"], revision: string | null = null): CarPdfDiagnostic {
  return {
    revision, pdfGate, pdfParsing: "unknown", pageCount: null, page1TextItemCount: null,
    finalClassification: "not-run",
    classifier: {
      carHeadingDetected: false, certificateHeadingDetected: false, iagPhraseDetected: false,
      iagDisclosureAccepted: false, footerIncluded: false, failedGate: null,
    },
  };
}
