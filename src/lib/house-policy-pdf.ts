import type { ScheduleRead } from "@/domain/insurance/house-schedule";
import type { HouseScheduleDiagnostics } from "@/domain/insurance/house-schedule-diagnostics";
import { pdfProcessingTimeoutMs, type PdfIssue } from "./local-pdf";
import type { HousePdfStage, HousePdfTiming, HousePdfWorkerMessage } from "./house-policy-worker-runtime";

export type HousePdfIssue = PdfIssue | Extract<ScheduleRead, { issue: string }>["issue"];
type HousePdfResult = ScheduleRead | { issue: HousePdfIssue };
const timingPrefix = "OpenBill house PDF: ";

function measure(timing: HousePdfTiming) {
  if (process.env.NODE_ENV === "development") {
    const end = performance.now();
    performance.measure(timingPrefix + timing.stage, {
      start: Math.max(0, end - timing.durationMs), end,
      detail: { pageCount: timing.pageCount, textItemCount: timing.textItemCount, operations: timing.operations, error: timing.error },
    });
  }
}

export function readHousePolicyPdf(file: File, signal: AbortSignal, update: (result: HousePdfResult) => void,
  diagnose?: (report: HouseScheduleDiagnostics) => void): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  if (process.env.NODE_ENV === "development") {
    for (const { name } of performance.getEntriesByType("measure")) {
      if (name.startsWith(timingPrefix)) performance.clearMeasures(name);
    }
  }
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined;
    let finished = false;
    let pageCount = 0, textItemCount = 0;
    const trace = (stage: HousePdfStage, durationMs = 0, error?: HousePdfIssue | "cancelled") =>
      measure({ stage, durationMs, pageCount, textItemCount, operations: 0, error });
    const timeout = setTimeout(() => finish({ issue: "timeout" }), pdfProcessingTimeoutMs);
    const abort = () => finish();
    function finish(result?: HousePdfResult) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      if (worker) {
        worker.terminate();
        worker = undefined;
      }
      const error = result ? "issue" in result ? result.issue : undefined : "cancelled";
      trace("worker-stop", 0, error);
      try {
        if (result && !signal.aborted) {
          const start = performance.now();
          update(result);
          trace("ui-update", performance.now() - start, error);
        }
        resolve();
      } catch (error) {
        reject(error);
      }
    }

    signal.addEventListener("abort", abort, { once: true });
    try {
      const start = performance.now();
      worker = new Worker(new URL("./house-schedule.worker.ts", import.meta.url), { type: "module", name: "openbill-house-policy" });
      trace("worker-start", performance.now() - start);
      worker.onmessage = ({ data }: MessageEvent<HousePdfWorkerMessage>) => {
        if (finished) return;
        if ("result" in data) finish(data.result);
        else if ("diagnostics" in data) {
          if (process.env.NODE_ENV === "development") diagnose?.(data.diagnostics);
        }
        else {
          pageCount = data.pageCount;
          textItemCount = data.textItemCount;
          measure(data);
        }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ issue: "invalid" });
      };
      worker.onmessageerror = () => finish({ issue: "invalid" });
      // A File handle goes in and bounded schedule evidence comes out. Raw page items stay off the UI thread.
      worker.postMessage(process.env.NODE_ENV === "development" && diagnose ? { file, diagnose: true } : file);
    } catch {
      finish({ issue: "invalid" });
    }
  });
}
