import type { CarRead } from "../domain/insurance/car-certificate";
import { emptyCarDiagnostic, type CarPdfDiagnostic } from "./car-certificate-diagnostics";
import { pdfProcessingTimeoutMs, type PdfIssue } from "./local-pdf";

export type CarPdfResult = CarRead | { issue: PdfIssue };
export type CarPdfIssue = Extract<CarPdfResult, { issue: string }>["issue"];
export type CarPdfWorkerMessage = CarPdfResult | { diagnostic: CarPdfDiagnostic };

export function readCarCertificatePdf(file: File, signal: AbortSignal,
  diagnose?: (report: CarPdfDiagnostic) => void): Promise<CarPdfResult | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let finished = false;
    const timeout = setTimeout(() => {
      if (process.env.NODE_ENV === "development" && !finished) diagnose?.(emptyCarDiagnostic("timeout"));
      finish({ issue: "timeout" });
    }, pdfProcessingTimeoutMs);
    const abort = () => finish();
    function finish(result?: CarPdfResult) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      worker?.terminate();
      worker = undefined;
      resolve(result);
    }
    signal.addEventListener("abort", abort, { once: true });
    function failWorker() {
      if (process.env.NODE_ENV === "development" && !finished) diagnose?.(emptyCarDiagnostic("worker-failed"));
      finish({ issue: "invalid" });
    }
    try {
      worker = new Worker(new URL("./car-certificate.worker.ts", import.meta.url), { type: "module", name: "openbill-car-certificate" });
      worker.onmessage = ({ data }: MessageEvent<CarPdfWorkerMessage>) => {
        if ("diagnostic" in data) {
          if (process.env.NODE_ENV === "development" && !finished) diagnose?.(data.diagnostic);
        } else finish(data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        failWorker();
      };
      worker.onmessageerror = failWorker;
      worker.postMessage(process.env.NODE_ENV === "development" && diagnose ? { file, diagnostics: true } : file);
    } catch {
      failWorker();
    }
  });
}
