import { readTravelCertificate } from "../domain/insurance/travel-certificate";
import { readLocalPdf, type PdfTextItem } from "./local-pdf";
import type { TravelPdfDiagnostic, TravelPdfWorkerMessage } from "./travel-policy-pdf";

const worker = self as unknown as {
  onmessage: (event: MessageEvent<File | { file: File; diagnostics: true }>) => void;
  postMessage: (message: TravelPdfWorkerMessage) => void;
};

worker.onmessage = async ({ data }) => {
  const file = data instanceof File ? data : data.file;
  const pages: PdfTextItem[][] = [];
  const diagnosticEnabled = process.env.NODE_ENV === "development" && !(data instanceof File) && data.diagnostics &&
    ["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname);
  function sendDiagnostic(report: Omit<Extract<TravelPdfDiagnostic, { stage: "pdf-text-extraction" }>, "pageCount" | "textItemCounts"> |
    Omit<Extract<TravelPdfDiagnostic, { stage: "certificate-classification" }>, "pageCount" | "textItemCounts">) {
    if (process.env.NODE_ENV === "development" && diagnosticEnabled) {
      worker.postMessage({ diagnostic: { ...report, pageCount: pages.length, textItemCounts: pages.map((page) => page.length) } });
    }
  }
  try {
    const result = await readLocalPdf(file, new AbortController().signal, (page) => pages.push(page),
      (imageOnly) => imageOnly ? { issue: "image" as const } : readTravelCertificate(pages, process.env.NODE_ENV === "development" && diagnosticEnabled ?
        (report) => sendDiagnostic({ stage: "certificate-classification", ...report }) : undefined));
    if (process.env.NODE_ENV === "development" && ("issue" in result || "issue" in result.bill && result.bill.issue === "image")) {
      sendDiagnostic({ stage: "pdf-text-extraction", outcome: "issue" in result ? result.issue : "image" });
    }
    worker.postMessage("issue" in result ? result : result.bill);
  } catch {
    if (process.env.NODE_ENV === "development") sendDiagnostic({ stage: "pdf-text-extraction", outcome: "invalid" });
    worker.postMessage({ issue: "invalid" });
  } finally {
    pages.length = 0;
  }
};
