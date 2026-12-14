import { readCarCertificate, type CarPage, type CarRead } from "../domain/insurance/car-certificate";
import { carDiagnosticRevision, emptyCarDiagnostic } from "./car-certificate-diagnostics";
import type { CarPdfResult, CarPdfWorkerMessage } from "./car-certificate-pdf";
import { readLocalPdf } from "./local-pdf";
import { pdfDiagnosticLoopbackHosts } from "./pdf-classification-diagnostics";

const worker = self as unknown as {
  onmessage: (event: MessageEvent<File | { file: File; diagnostics: true }>) => void;
  postMessage: (message: CarPdfWorkerMessage) => void;
};

worker.onmessage = async ({ data }) => {
  const file = data instanceof File ? data : data.file;
  const diagnostic = process.env.NODE_ENV === "development" && !(data instanceof File) && data.diagnostics &&
    pdfDiagnosticLoopbackHosts.includes(self.location.hostname) ? emptyCarDiagnostic(null, carDiagnosticRevision) : undefined;
  const pages: CarPage[] = [];
  function finish(result: CarPdfResult) {
    if (process.env.NODE_ENV === "development" && diagnostic) {
      if (diagnostic.pdfParsing === "unknown") diagnostic.pdfParsing = "failed";
      if (diagnostic.finalClassification === "not-run" && "issue" in result) diagnostic.pdfGate = result.issue;
      worker.postMessage({ diagnostic });
    }
    worker.postMessage(result);
  }
  try {
    const result = await readLocalPdf<CarRead | { issue: "image" }>(file, new AbortController().signal, (items, bounds) => {
      if (process.env.NODE_ENV === "development" && diagnostic && !pages.length) diagnostic.page1TextItemCount = items.length;
      pages.push({ items, ...bounds });
    }, (imageOnly) => {
      if (imageOnly) return { issue: "image" };
      const classification = readCarCertificate(pages, process.env.NODE_ENV === "development" ? diagnostic?.classifier : undefined);
      if (process.env.NODE_ENV === "development" && diagnostic) {
        diagnostic.finalClassification = "issue" in classification ? "rejected" : "accepted";
      }
      return classification;
    }, process.env.NODE_ENV === "development" && diagnostic ? (stage, count) => {
      if (stage === "text") {
        diagnostic.pdfParsing = "succeeded";
        diagnostic.pageCount = count ?? null;
      }
    } : undefined);
    finish("issue" in result ? result : result.bill);
  } catch {
    finish({ issue: "invalid" });
  } finally {
    pages.length = 0;
  }
};
