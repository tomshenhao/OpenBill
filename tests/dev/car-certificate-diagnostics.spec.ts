import { expect, test, type Page } from "@playwright/test";
import { carCertificateCopy } from "../../src/i18n/car-certificate";
import { carDiagnosticCopy } from "../../src/i18n/car-certificate-diagnostics";
import { carDiagnosticRevision, type CarPdfDiagnostic } from "../../src/lib/car-certificate-diagnostics";
import {
  fictionalCarAgreedValueRows, fictionalCarCompositeFooterRows, fictionalCarFilename, fictionalCarLabelledRows, fictionalCarPdf, fictionalCarRows, fictionalRegistration,
} from "../fixtures/ami-car-certificate";
import { syntheticPdf } from "../fixtures/electricity-bills";

const copy = carDiagnosticCopy.en;
const readerCopy = carCertificateCopy.en;
const uploadFile = (buffer: Buffer) => ({ name: fictionalCarFilename, mimeType: "application/pdf", buffer });

test("the PDF worker returns both composite valuation facts before rendering", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (options?.name === "openbill-car-certificate") this.addEventListener("message", ({ data }) => {
          const fields = data.certificate?.fields;
          if (fields) Object.assign(window, { fictionalCarValuation: {
            basis: fields.basis.value, basisPage: fields.basis.evidence?.[0]?.page,
            sum: fields.sumInsured.value, sumPage: fields.sumInsured.evidence?.[0]?.page,
            currency: fields.currency.status,
          } });
        });
      }
    };
  });
  await page.goto("/insurance/car/");
  await page.getByLabel(readerCopy.file).setInputFiles(uploadFile(fictionalCarPdf(fictionalCarAgreedValueRows())));
  await expect(page.getByRole("region", { name: readerCopy.review })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "fictionalCarValuation"))).toEqual({
    basis: "agreed", basisPage: 1, sum: "43275.00", sumPage: 1, currency: "not-found",
  });
});

async function carDiagnostics(page: Page) {
  await page.goto("/insurance/car/");
  const reader = page.getByRole("region", { name: readerCopy.title });
  await reader.getByText(copy.title, { exact: true }).click();
  await expect(reader.getByText(carDiagnosticRevision, { exact: true })).toBeVisible();
  const consent = reader.getByRole("checkbox", { name: copy.enable });
  const report = reader.getByRole("textbox", { name: copy.report });
  const file = reader.getByLabel(readerCopy.file);
  return {
    reader, file, report, consent,
    async upload(buffer: Buffer) {
      await file.setInputFiles(uploadFile(buffer));
      await expect(report).toBeVisible();
      const output = await report.inputValue();
      for (const token of [
        fictionalCarFilename, fictionalRegistration, "Rimu Motorworks", "Poto LX", "Fictional Rata Finance", "24,870.50",
        "IAG New Zealand Limited", "Your Car Insurance", "Certificate of Currency", "Certificate information",
      ]) expect(output).not.toContain(token);
      return JSON.parse(output) as CarPdfDiagnostic;
    },
  };
}

test("reports the Car worker revision and classification for both reproduced layouts after explicit consent", async ({ page, context }) => {
  const { reader, file, upload, report, consent } = await carDiagnostics(page);
  const origin = new URL(page.url()).origin;
  const unexpected: string[] = [];
  context.on("request", (request) => {
    if (request.method() !== "GET" || request.postData() || new URL(request.url()).origin !== origin) unexpected.push(request.method());
  });
  const review = reader.getByRole("region", { name: readerCopy.review });
  await file.setInputFiles(uploadFile(fictionalCarPdf()));
  await expect(review).toBeVisible();
  await expect(report).toHaveCount(0);
  await consent.check();
  for (const rows of [fictionalCarCompositeFooterRows(), fictionalCarLabelledRows()]) {
    const result = await upload(fictionalCarPdf(rows));
    expect(result).toMatchObject({
      revision: carDiagnosticRevision, pdfParsing: "succeeded", pageCount: 1, pdfGate: null, finalClassification: "accepted",
      classifier: {
        carHeadingDetected: true, certificateHeadingDetected: true, iagPhraseDetected: true,
        iagDisclosureAccepted: true, footerIncluded: true, failedGate: null,
      },
    });
    expect(result.page1TextItemCount).toBeGreaterThan(0);
    await expect(review).toBeVisible();
    await expect(review.locator('[data-field="cover"]')).toContainText(readerCopy.options.comprehensive);
  }
  expect(unexpected).toEqual([]);
  await reader.getByRole("button", { name: readerCopy.clear }).click();
  await expect(report).toHaveCount(0);
  await expect(review).toHaveCount(0);
});

test("distinguishes an incidental IAG phrase, a rejected heading, a missing details gate and PDF load failures", async ({ page }) => {
  const { reader, upload, consent } = await carDiagnostics(page);
  await consent.check();
  const incidental = fictionalCarRows();
  incidental[incidental.length - 1] = [[45, "See IAG New Zealand Limited (IAG) for more information", 8, -388]];
  expect(await upload(fictionalCarPdf(incidental))).toMatchObject({
    pdfParsing: "succeeded", finalClassification: "rejected",
    classifier: {
      carHeadingDetected: true, certificateHeadingDetected: true, iagPhraseDetected: true,
      iagDisclosureAccepted: false, footerIncluded: true, failedGate: "missing-iag-disclosure",
    },
  });
  await expect(reader.getByRole("alert")).toHaveText(readerCopy.errors.unsupported);

  const wrongHeading = fictionalCarRows();
  wrongHeading[0] = "Your Contents";
  expect(await upload(fictionalCarPdf(wrongHeading))).toMatchObject({
    finalClassification: "rejected", classifier: { failedGate: "unsupported-heading" },
  });

  const missingDetails = fictionalCarLabelledRows();
  missingDetails[9] = "Vehicle description";
  expect(await upload(fictionalCarPdf(missingDetails))).toMatchObject({
    finalClassification: "rejected", classifier: { iagDisclosureAccepted: true, failedGate: "missing-policy-details" },
  });

  expect(await upload(Buffer.from("not a PDF"))).toMatchObject({
    revision: carDiagnosticRevision, pdfParsing: "failed", pdfGate: "invalid", pageCount: null, finalClassification: "not-run",
    classifier: { failedGate: null },
  });
  expect(await upload(syntheticPdf([[]]))).toMatchObject({
    pdfParsing: "succeeded", pdfGate: "image", pageCount: 1, page1TextItemCount: 0, finalClassification: "not-run",
  });
});

test("the Car diagnostic panel is unavailable on the alternate development host", async ({ page }) => {
  const host = process.env.OPENBILL_TEST_LAN_HOST ?? "127.0.0.2";
  await page.goto(`http://${host}:3111/insurance/car/`);
  await expect(page.getByRole("region", { name: readerCopy.title })).toBeVisible();
  await expect(page.getByText(copy.title, { exact: true })).toHaveCount(0);
});
