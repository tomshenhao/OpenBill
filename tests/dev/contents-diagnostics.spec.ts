import { expect, test, type Page } from "@playwright/test";
import { contentsDiagnosticCopy } from "../../src/i18n/contents-pdf-diagnostics";
import { contentsPolicyCopy } from "../../src/i18n/contents-policy";
import { contentsDiagnosticRevision } from "../../src/lib/contents-pdf-diagnostics";
import { syntheticPdf } from "../fixtures/electricity-bills";

const copy = contentsDiagnosticCopy.en;
const readerCopy = contentsPolicyCopy.en;
const privateTokens = ["Fictional Contents Holder", "TEST-CONTENTS-971", "81 Fictional Crescent", "57,359.25", "private-fixture-name.pdf"];
const footer = (line: string) => [[42, line, 8, -700] as const];

async function diagnostics(page: Page) {
  await page.goto("/insurance/contents/");
  const reader = page.getByRole("region", { name: readerCopy.title });
  await reader.getByText(copy.title, { exact: true }).click();
  await reader.getByRole("checkbox", { name: copy.enable }).check();
  const report = reader.getByRole("textbox", { name: copy.report });
  return {
    reader, report,
    async upload(buffer: Buffer) {
      await reader.getByLabel(readerCopy.file).setInputFiles({ name: privateTokens[4], mimeType: "application/pdf", buffer });
      await expect(report).toBeVisible();
      const output = await report.inputValue();
      for (const token of [...privateTokens, "IAG New Zealand Limited", "Certificate of Currency", "Contents Insurance"]) expect(output).not.toContain(token);
      return JSON.parse(output);
    },
  };
}

test("reports the worker revision and recognises the IAG entity in a composite footer on one- and six-page PDFs", async ({ page, context }) => {
  const { reader, upload, report } = await diagnostics(page);
  const origin = new URL(page.url()).origin;
  const outbound: string[] = [];
  context.on("request", (request) => {
    if (request.method() !== "GET" || request.postData() || new URL(request.url()).origin !== origin) outbound.push(request.method());
  });
  for (const count of [1, 6]) {
    // Emit the footer first in the PDF stream. It belongs at the bottom in visual order.
    const heading = count === 1 ? ["Your Contents Insurance", "Certificate of Currency"] : ["Your renewal", "Contents Insurance", "Policy Schedule"];
    const legalFooter: (readonly [number, string, number, number])[] = [
      [42, `Page 1 of ${count}`, 8, -700],
      [225, count === 1 ? "IAG New Zealand Limited (IAG)" : "IAG New Zealand Limited", 8, -700],
      ...(count === 6 ? [[385, "(IAG)", 8, -700] as const] : []),
    ];
    const first = [legalFooter, ...heading, ...privateTokens.slice(0, 3), "Contents sum insured: $57,359.25",
      "For policy documents, visit ami.co.nz/policy-documents."];
    const result = await upload(syntheticPdf([first, ...Array.from({ length: count - 1 }, () => ["Fictional continuation."])]));
    expect(result).toMatchObject({
      revision: contentsDiagnosticRevision, latestClassifierInvoked: true, pdfParsing: "succeeded",
      pageCount: count, page1FooterMeasured: true, outcome: "review",
      classifier: {
        gate: "accepted", headingPage: 1, headingNormalizationSucceeded: true, contentsHeadingDetected: true,
        certificateHeadingDetected: count === 1, renewalScheduleHeadingDetected: count === 6,
        amiReferenceDetected: false, iagDisclosureDetected: true, page1FooterTextIncluded: true,
        page1FooterIagPhraseDetected: true, page1FooterIagDisclosureDetected: true,
      },
    });
    expect(result.page1TextItemCount).toBeGreaterThan(0);
    expect(result.page1FooterTextItemCount).toBeGreaterThan(1);
    await expect(reader.getByRole("region", { name: readerCopy.review })).toBeVisible();
    await reader.getByText(readerCopy.identity, { exact: true }).click();
    const insurer = reader.locator('[data-field="insurer"]');
    await insurer.getByText(readerCopy.evidence, { exact: true }).click();
    await expect(insurer).toContainText("Page 1");
  }
  expect(outbound).toEqual([]);
  await reader.getByRole("button", { name: readerCopy.clear }).click();
  await expect(report).toHaveCount(0);
});

test("distinguishes retained footer text rejected by the insurer gate from unsupported headings and PDF failures", async ({ page }) => {
  const { reader, upload } = await diagnostics(page);
  expect(await upload(syntheticPdf([[
    footer("IAG New Zealand Limited, fictional reference only."), "Your Contents Insurance", "Certificate of Currency",
  ]]))).toMatchObject({
    outcome: "insufficient-evidence", pdfParsing: "succeeded", latestClassifierInvoked: true,
    classifier: {
      gate: "missing-iag-disclosure", iagDisclosureDetected: false, page1FooterTextIncluded: true,
      page1FooterIagPhraseDetected: true, page1FooterIagDisclosureDetected: false,
    },
  });
  await expect(reader.getByRole("alert")).toHaveText(readerCopy.errors["insufficient-evidence"]);
  expect(await upload(syntheticPdf([["AMI", "Car Insurance", "Certificate of Currency"]]))).toMatchObject({
    outcome: "unsupported-document", latestClassifierInvoked: true, classifier: { gate: "unsupported-document-heading" },
  });
  await expect(reader.getByRole("alert")).toHaveText(readerCopy.errors.unsupported);
  expect(await upload(Buffer.from("not a PDF"))).toMatchObject({
    outcome: "loading-failed", pdfParsing: "failed", pageCount: null, latestClassifierInvoked: false,
    pdfGate: "invalid", classifier: { gate: "not-reached" },
  });
  await expect(reader.getByRole("alert")).toHaveText(readerCopy.errors["pdf-load-failed"]);
  expect(await upload(syntheticPdf([[]]))).toMatchObject({
    outcome: "text-extraction-failed", pdfParsing: "succeeded", pageCount: 1, page1TextItemCount: 0,
    latestClassifierInvoked: false, pdfGate: "image",
  });
  await expect(reader.getByRole("alert")).toHaveText(readerCopy.errors.image);
});

test("Contents diagnostics remain hidden on the alternate development host", async ({ page }) => {
  const host = process.env.OPENBILL_TEST_LAN_HOST ?? "127.0.0.2";
  await page.goto(`http://${host}:3111/insurance/contents/`);
  await expect(page.getByRole("region", { name: readerCopy.title })).toBeVisible();
  await expect(page.getByText(copy.title, { exact: true })).toHaveCount(0);
});
