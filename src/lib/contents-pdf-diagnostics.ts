import type { ContentsClassificationTrace } from "../domain/insurance/contents-classification-trace";
import type { PdfIssue } from "./local-pdf";

export { pdfDiagnosticLoopbackHosts as contentsLoopbackHosts } from "./pdf-classification-diagnostics";
export const contentsDiagnosticRevision = "contents-014.1.3-r1";

export type ContentsPdfDiagnostic = {
  revision: string | null;
  pdfParsing: "succeeded" | "failed" | "unknown";
  pageCount: number | null;
  page1TextItemCount: number | null;
  page1FooterMeasured: boolean;
  page1FooterTextItemCount: number | null;
  pdfGate: PdfIssue | "partly-image-only" | null;
  outcome: "review" | "loading-failed" | "text-extraction-failed" | "insufficient-evidence" | "unsupported-document"
    | "classifier-exception" | "policy-read-error" | "worker-failed" | "timeout" | "cancelled";
  classifier: ContentsClassificationTrace;
};

export function emptyContentsDiagnostic(outcome: ContentsPdfDiagnostic["outcome"], revision: string | null = null): ContentsPdfDiagnostic {
  return {
    revision, outcome, pdfParsing: "unknown", pageCount: null, page1TextItemCount: null,
    page1FooterMeasured: false, page1FooterTextItemCount: null, pdfGate: null,
    classifier: {
      gate: "not-reached", invoked: false, headingPage: null, headingNormalizationSucceeded: false,
      certificateHeadingDetected: false, renewalScheduleHeadingDetected: false, contentsHeadingDetected: false,
      amiReferenceDetected: false, iagDisclosureDetected: false, page1FooterTextIncluded: false,
      page1FooterIagPhraseDetected: false, page1FooterIagDisclosureDetected: false, page1FooterGeometryExcludedItems: 0,
    },
  };
}
