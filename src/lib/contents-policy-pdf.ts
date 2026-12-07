import type { ContentsRead } from "../domain/insurance/contents-policy";
import { emptyContentsDiagnostic, type ContentsPdfDiagnostic } from "./contents-pdf-diagnostics";
import { pdfProcessingTimeoutMs, type PdfIssue } from "./local-pdf";

export type ContentsPdfResult = ContentsRead | { issue: PdfIssue | "pdf-load-failed" | "pdf-text-extraction-failed" | "policy-read-error" };
export type ContentsPdfIssue = Extract<ContentsPdfResult, { issue: string }>["issue"];
export type ContentsPdfWorkerMessage = ContentsPdfResult | { diagnostic: ContentsPdfDiagnostic };

export function readContentsPolicyPdf(file: File, signal: AbortSignal,
  diagnose?: (report: ContentsPdfDiagnostic) => void): Promise<ContentsPdfResult | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let finished = false;
    const timeout = setTimeout(() => {
      if (process.env.NODE_ENV === "development") diagnose?.(emptyContentsDiagnostic("timeout"));
      finish({ issue: "timeout" });
    }, pdfProcessingTimeoutMs);
    const abort = () => finish();
    function finish(result?: ContentsPdfResult) {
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
      if (process.env.NODE_ENV === "development" && !finished) diagnose?.(emptyContentsDiagnostic("worker-failed"));
      finish({ issue: "pdf-load-failed" });
    }
    try {
      worker = new Worker(new URL("./contents-policy.worker.ts", import.meta.url), { type: "module", name: "openbill-contents-policy" });
      worker.onmessage = ({ data }: MessageEvent<ContentsPdfWorkerMessage>) => {
        if ("diagnostic" in data) {
          if (process.env.NODE_ENV === "development" && !finished) diagnose?.(data.diagnostic);
        } else finish(data);
      };
      worker.onerror = (event) => { event.preventDefault(); failWorker(); };
      worker.onmessageerror = failWorker;
      worker.postMessage(process.env.NODE_ENV === "development" && diagnose ? { file, diagnostics: true } : file);
    } catch {
      failWorker();
    }
  });
}
