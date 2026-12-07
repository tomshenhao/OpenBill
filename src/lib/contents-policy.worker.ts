import { readContentsPolicy } from "../domain/insurance/contents-policy";
import { contentsDiagnosticRevision, contentsLoopbackHosts, emptyContentsDiagnostic, type ContentsPdfDiagnostic } from "./contents-pdf-diagnostics";
import { readLocalPdf, type PdfTextItem } from "./local-pdf";
import type { ContentsPdfResult, ContentsPdfWorkerMessage } from "./contents-policy-pdf";

const worker = self as unknown as {
  onmessage: (event: MessageEvent<File | { file: File; diagnostics: true }>) => void;
  postMessage: (result: ContentsPdfWorkerMessage) => void;
};

worker.onmessage = async ({ data }) => {
  const file = data instanceof File ? data : data.file;
  const diagnostic = process.env.NODE_ENV === "development" && !(data instanceof File) && data.diagnostics &&
    contentsLoopbackHosts.includes(self.location.hostname) ? emptyContentsDiagnostic("loading-failed", contentsDiagnosticRevision) : undefined;
  const pages: PdfTextItem[][] = [];
  let pdfLoaded = false;
  let footer: ((y: number) => boolean) | undefined;
  function finish(result: ContentsPdfResult, outcome: ContentsPdfDiagnostic["outcome"]) {
    if (process.env.NODE_ENV === "development" && diagnostic) {
      diagnostic.pdfParsing = pdfLoaded ? "succeeded" : "failed";
      diagnostic.outcome = outcome;
      worker.postMessage({ diagnostic });
    }
    worker.postMessage(result);
  }
  try {
    const result = await readLocalPdf<ContentsPdfResult>(file, new AbortController().signal, (page, bounds) => {
      if (process.env.NODE_ENV === "development" && diagnostic && !pages.length) {
        diagnostic.page1TextItemCount = page.length;
        if (Number.isFinite(bounds.bottom) && Number.isFinite(bounds.top) && bounds.top > bounds.bottom) {
          const cutoff = bounds.bottom + (bounds.top - bounds.bottom) * 0.15;
          footer = (y) => y >= bounds.bottom && y <= cutoff;
          diagnostic.page1FooterMeasured = true;
          diagnostic.page1FooterTextItemCount = page.filter(({ str, transform }) => str.trim() && footer?.(transform[5])).length;
        }
      }
      pages.push(page);
    }, (imageOnlyPage) => {
      if (imageOnlyPage) {
        if (process.env.NODE_ENV === "development" && diagnostic) diagnostic.pdfGate = "partly-image-only";
        return { issue: "image" };
      }
      try {
        return readContentsPolicy(pages, process.env.NODE_ENV === "development" ? diagnostic?.classifier : undefined, footer);
      } catch {
        return { issue: "policy-read-error" };
      }
    }, (stage, count) => {
      if (stage === "text") {
        pdfLoaded = true;
        if (process.env.NODE_ENV === "development" && diagnostic) diagnostic.pageCount = count ?? null;
      }
    });
    if ("issue" in result) {
      if (process.env.NODE_ENV === "development" && diagnostic) diagnostic.pdfGate = result.issue;
      if (result.issue === "invalid") {
        finish({ issue: pdfLoaded ? "pdf-text-extraction-failed" : "pdf-load-failed" }, pdfLoaded ? "text-extraction-failed" : "loading-failed");
      } else finish(result, result.issue === "timeout" ? "timeout" : pdfLoaded ? "text-extraction-failed" : "loading-failed");
    } else {
      const bill = result.bill;
      const outcome = !("issue" in bill) ? "review" :
        bill.issue === "classifier-error" ? "classifier-exception" :
        bill.issue === "insufficient-evidence" ? "insufficient-evidence" :
        bill.issue === "unsupported" ? "unsupported-document" :
        bill.issue === "image" ? "text-extraction-failed" : "policy-read-error";
      finish(bill, outcome);
    }
  } catch {
    finish({ issue: pdfLoaded ? "pdf-text-extraction-failed" : "pdf-load-failed" }, pdfLoaded ? "text-extraction-failed" : "loading-failed");
  } finally {
    pages.length = 0;
  }
};
