import type { TravelClassificationReport, TravelRead } from "../domain/insurance/travel-certificate";
import { pdfProcessingTimeoutMs, type PdfIssue } from "./local-pdf";

export type TravelPdfResult = TravelRead | { issue: PdfIssue };
export type TravelPdfIssue = Extract<TravelPdfResult, { issue: string }>["issue"];
export type TravelPdfDiagnostic = { pageCount: number; textItemCounts: number[] } & (
  { stage: "pdf-text-extraction"; outcome: PdfIssue } | { stage: "certificate-classification" } & TravelClassificationReport
);
export type TravelPdfWorkerMessage = TravelPdfResult | { diagnostic: TravelPdfDiagnostic };

export function readTravelPolicyPdf(file: File, signal: AbortSignal, diagnose?: (diagnostic: TravelPdfDiagnostic) => void): Promise<TravelPdfResult | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    const timeout = setTimeout(() => finish({ issue: "timeout" }), pdfProcessingTimeoutMs);
    const abort = () => finish();
    function finish(result?: TravelPdfResult) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      worker?.terminate();
      worker = undefined;
      resolve(result);
    }
    signal.addEventListener("abort", abort, { once: true });
    try {
      worker = new Worker(new URL("./travel-certificate.worker.ts", import.meta.url), { type: "module", name: "openbill-travel-policy" });
      worker.onmessage = ({ data }: MessageEvent<TravelPdfWorkerMessage>) => {
        if ("diagnostic" in data) {
          if (process.env.NODE_ENV === "development" && !signal.aborted) diagnose?.(data.diagnostic);
        } else finish(data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ issue: "invalid" });
      };
      worker.onmessageerror = () => finish({ issue: "invalid" });
      worker.postMessage(process.env.NODE_ENV === "development" && diagnose ? { file, diagnostics: true } : file);
    } catch {
      finish({ issue: "invalid" });
    }
  });
}
