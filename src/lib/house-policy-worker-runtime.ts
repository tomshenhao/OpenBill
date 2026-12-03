import { readHouseSchedule, type ScheduleRead, type ScheduleStage } from "../domain/insurance/house-schedule";
import type { HouseScheduleDiagnostics } from "../domain/insurance/house-schedule-diagnostics";
import type { HousePdfIssue } from "./house-policy-pdf";
import { readLocalPdf, type PdfTextItem } from "./local-pdf";

export type HousePdfStage = ScheduleStage | "worker-start" | "worker-ready" | "pdf-loading" | "pdf-js-start" | "text-extraction" | "page-extracted" | "worker-stop" | "ui-update";
export type HousePdfTiming = {
  stage: HousePdfStage; durationMs: number; pageCount: number; textItemCount: number; operations: number;
  error?: HousePdfIssue | "cancelled";
};
export type HousePdfWorkerMessage = { result: ScheduleRead | { issue: HousePdfIssue } } | HousePdfTiming | { diagnostics: HouseScheduleDiagnostics };

const worker = self as unknown as {
  onmessage: (event: MessageEvent<File | { file: File; diagnose: true }>) => void;
  postMessage: (message: HousePdfWorkerMessage) => void;
};

worker.onmessage = async ({ data }) => {
  const file = data instanceof File ? data : data.file;
  const pages: PdfTextItem[][] = [];
  let textItemCount = 0;
  let stage: HousePdfStage = "pdf-loading";
  let started = performance.now();
  function trace(current: HousePdfStage, operations = 0, durationMs = 0, error?: HousePdfIssue) {
    if (process.env.NODE_ENV === "development") {
      worker.postMessage({ stage: current, durationMs, pageCount: pages.length, textItemCount, operations, error });
    }
  }
  function advance(next: HousePdfStage) {
    trace(stage, 0, performance.now() - started);
    stage = next;
    started = performance.now();
  }

  try {
    trace("worker-ready");
    const diagnostics = process.env.NODE_ENV === "development" && !(data instanceof File) && data.diagnose &&
      ["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname)
      ? await import("../domain/insurance/house-schedule-diagnostics").then((module) => module.createScheduleDiagnostics()).catch(() => undefined) : undefined;
    let hasImagePage = false;
    const extracted = await readLocalPdf(file, new AbortController().signal, (items) => {
      pages.push(items);
      textItemCount += items.length;
      trace("page-extracted");
    }, (imageOnly) => {
      hasImagePage = imageOnly;
      return true;
    }, (next) => {
      if (next === "worker") trace("pdf-js-start");
      if (next === "text") advance("text-extraction");
    });
    const issue = "issue" in extracted ? extracted.issue : hasImagePage ? "image" : undefined;
    trace(stage, 0, performance.now() - started, issue);
    if (issue) {
      if (diagnostics) {
        for (const [index, items] of pages.entries()) diagnostics.probe.page({
          page: index + 1, textItems: items.length, retainedItems: null, visualRows: null, rawProbeLimited: false,
        });
        worker.postMessage({ diagnostics: diagnostics.report(null) });
      }
      worker.postMessage({ result: { issue } });
      return;
    }
    let previous: ScheduleStage | null = null;
    let operationsAtStart = 0;
    const result = readHouseSchedule(pages, process.env.NODE_ENV === "development" ? (next, operations) => {
      const now = performance.now();
      if (previous) trace(previous, operations - operationsAtStart, now - started);
      previous = next;
      operationsAtStart = operations;
      started = now;
    } : undefined, diagnostics?.probe);
    if (diagnostics) worker.postMessage({ diagnostics: diagnostics.report(result) });
    worker.postMessage({ result });
  } catch {
    worker.postMessage({ result: { issue: "invalid" } });
  }
};
