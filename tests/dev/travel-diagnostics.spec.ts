import { expect, test } from "@playwright/test";
import { travelDiagnosticCopy } from "../../src/i18n/travel-pdf-diagnostics";
import { travelPolicyCopy } from "../../src/i18n/travel-policy";
import { syntheticPdf } from "../fixtures/electricity-bills";
import { sctiExtractionPages, sctiExtractionPdf, sctiFieldAssociationPages, sctiFinalAcceptancePages, sctiOffsetTablePages, sctiSectionReconstructionPdf, separatedSctiPages, separatedSctiPdf, travelPrivateTokens } from "../fixtures/scti-travel-certificate";

test("local SCTI diagnostics report only extraction counts, classification flags and outcomes", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  const panel = page.getByText(copy.title, { exact: true });
  await panel.click();
  const consent = page.getByRole("checkbox", { name: copy.enable });
  await consent.check();
  const reader = page.getByRole("region", { name: t.reader });
  const file = page.getByLabel(t.file);
  const output = page.getByRole("textbox", { name: copy.report });
  const fictionalName = "FICTIONAL-DIAGNOSTIC-TRIP.pdf";
  const pages = separatedSctiPages();
  pages[0][4] = "General information about journeys";
  await file.setInputFiles({ name: fictionalName, mimeType: "application/pdf", buffer: syntheticPdf(pages) });
  await expect(reader.getByRole("alert")).toHaveText(t.errors["certificate-trip-type"]);
  const serialized = await output.inputValue();
  expect(JSON.parse(serialized)).toMatchObject({
    stage: "certificate-classification", outcome: "certificate-trip-type", pageCount: 5,
    textItemCounts: expect.arrayContaining([expect.any(Number)]),
    signals: { certificateTitle: true, issuingAgent: true, brandHeading: false, internationalComprehensive: true, singleTrip: false },
    sections: ["certificate", "unknown", "endorsement", "endorsement", "endorsement"],
  });
  for (const token of [...travelPrivateTokens, fictionalName, "General information about journeys", "253.00", "Comprehensive  insurance"]) {
    expect(serialized).not.toContain(token);
  }
  await file.setInputFiles({ name: fictionalName, mimeType: "application/pdf", buffer: separatedSctiPdf() });
  await expect(page.getByRole("region", { name: t.review })).toBeVisible();
  await expect(output).toHaveValue(/"outcome": "identified"/);
  await page.getByRole("button", { name: t.clear }).click();
  await expect(output).toHaveCount(0);
  await file.setInputFiles({ name: fictionalName, mimeType: "application/pdf", buffer: Buffer.from("fictional invalid bytes") });
  await expect(reader.getByRole("alert")).toHaveText(t.errors.invalid);
  expect(JSON.parse(await output.inputValue())).toEqual({
    stage: "pdf-text-extraction", outcome: "invalid", pageCount: 0, textItemCounts: [],
  });
  await consent.uncheck();
  await expect(output).toHaveCount(0);

  const nonLocal = process.env.OPENBILL_TEST_LAN_HOST ?? "127.0.0.2";
  await page.goto(`http://${nonLocal}:3111/insurance/travel/`);
  await expect(page.getByLabel(t.file)).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("local SCTI diagnostics distinguish field recognition, invalid values, wrong columns and section boundaries", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  await page.getByText(copy.title, { exact: true }).click();
  await page.getByRole("checkbox", { name: copy.enable }).check();
  const pages = sctiExtractionPages();
  pages[1][3] = [[42, "Cancelling or changing"], [245, "Selected"], [495, "NZD 136.53"]];
  pages[1][8] = [[42, "Cruise"], [245, "Unknown format"]];
  pages[1].push("General policy information", "Rental vehicle excess cover: Yes");
  const name = "FICTIONAL-SCTI-FIELD-PROBE.pdf";
  await page.getByLabel(t.file).setInputFiles({ name, mimeType: "application/pdf", buffer: sctiExtractionPdf(pages) });
  await expect(page.getByRole("region", { name: t.review })).toBeVisible();
  const output = await page.getByRole("textbox", { name: copy.report }).inputValue();
  expect(JSON.parse(output)).toMatchObject({
    outcome: "identified",
    fields: {
      travellers: { status: "explicit", pages: [{ page: 1, labels: 1, reasons: { accepted: 1 } }] },
      cancellationLimit: { status: "unreadable", pages: [{ page: 2, candidates: 0, reasons: { "outside-value-column": 1 } }] },
      cruise: { status: "unreadable", pages: [{ page: 2, candidates: 1, reasons: { "format-rejected": 1 } }] },
      rentalExcess: { status: "unsupported-section", pages: [{ page: 2, reasons: { "unsupported-section": 1 } }] },
      issueDate: { status: "not-found", pages: [] },
    },
    endorsement: { page: 3, effectiveDateDetected: true, underlyingPolicyDetected: true, applicability: "unverified",
      termPages: { trigger: 3, registration: 4, exclusions: 5 } },
  });
  for (const token of [...travelPrivateTokens, name, "FICTIONAL PERSON MIRO", "Unknown format", "567.79", "2026-07-01",
    "14/10/2026", "NZD 136.53", "China, Spain", "Rental vehicle excess cover: Yes"]) expect(output).not.toContain(token);
});

test("local SCTI diagnostics connect retained PDF items, candidate geometry and review visibility", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  await page.getByText(copy.title, { exact: true }).click();
  await page.getByRole("checkbox", { name: copy.enable }).check();
  const name = "FICTIONAL-SCTI-OFFSET-DIAGNOSTIC.pdf";
  await page.getByLabel(t.file).setInputFiles({ name, mimeType: "application/pdf", buffer: sctiExtractionPdf(sctiOffsetTablePages()) });
  await expect(page.getByRole("region", { name: t.review })).toBeVisible();
  const output = page.getByRole("textbox", { name: copy.report });
  const serialized = await output.inputValue();
  const report = JSON.parse(serialized);
  expect(report).toMatchObject({
    layout: expect.arrayContaining([
      expect.objectContaining({ page: 1, sections: expect.objectContaining({ travellers: expect.any(Number) }) }),
      expect.objectContaining({ page: 2, sections: expect.objectContaining({ extras: expect.any(Number), premium: expect.any(Number) }) }),
    ]),
    fields: {
      destinations: { status: "explicit", labelDetected: true, review: { visibleInReview: true },
        pages: [expect.objectContaining({ page: 1, candidates: 1, samples: [
          { type: "text", position: { relation: "next-row", horizontal: "far" }, status: "accepted", reason: "accepted" },
        ] })] },
      basePremium: { status: "explicit", review: { visibleNow: true, editable: true, visibleInExplanation: true } },
      issueDate: { status: "not-found", labelDetected: false, pages: [] },
    },
  });
  for (const { page: number, retainedTextItems, sections } of report.layout) {
    expect(retainedTextItems).toBeLessThanOrEqual(report.textItemCounts[number - 1]);
    expect(Object.values<number>(sections).reduce((total, count) => total + count, 0)).toBe(retainedTextItems);
  }
  await page.getByText(t.details, { exact: true }).click();
  await page.getByLabel(t.fields.issueDate, { exact: true }).fill("14/10/2026");
  await page.getByRole("checkbox", { name: t.confirm, exact: true }).check();
  await page.getByRole("button", { name: t.explain }).click();
  expect(JSON.parse(await output.inputValue()).fields).toMatchObject({
    basePremium: { review: { visibleNow: true } },
    issueDate: { status: "not-found", review: { visibleNow: true, reviewStatus: "user-corrected" } },
  });
  for (const token of [...travelPrivateTokens, name, "FICTIONAL PERSON MIRO", "14/10/2026", "2026-10-14", "China, Spain", "431.26", "567.79"]) {
    expect(serialized + await output.inputValue()).not.toContain(token);
  }
});

test("local SCTI diagnostics trace filtered items, reconstructed labels and accepted continuations", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  await page.getByText(copy.title, { exact: true }).click();
  await page.getByRole("checkbox", { name: copy.enable }).check();
  const filename = "FICTIONAL-SPLIT-CERTIFICATE.pdf";
  await page.getByLabel(t.file).setInputFiles({ name: filename, mimeType: "application/pdf", buffer: sctiSectionReconstructionPdf(true) });
  const review = page.getByRole("region", { name: t.review });
  await expect(review).toBeVisible();
  await expect(review).toContainText("China; Spain");
  await expect(page.getByRole("region", { name: t.important }).getByText(t.statuses.incomplete, { exact: true })).toBeVisible();
  const serialized = await page.getByRole("textbox", { name: copy.report }).inputValue();
  const report = JSON.parse(serialized);
  expect(report.sections).toEqual(["certificate", "unknown", "endorsement", "unknown", "unknown"]);
  expect(report.layout[0]).toMatchObject({
    filteredLabels: { issueDate: true }, excluded: { "non-horizontal": expect.any(Number) },
    before: { issueDate: true }, after: { journeyStart: true, insuranceStart: true },
  });
  expect(report.layout[0].before.journeyStart).toBeUndefined();
  expect(report.layout[0].after.issueDate).toBeUndefined();
  expect(report.layout[1]).toMatchObject({
    assignment: "certificate-continuation", headings: { "specified-items": 1, cancellation: 2, "optional-extras": 1,
      "medical-reference": 1, premium: 1, "tax-invoice": 1, contact: 1 },
  });
  for (const item of report.layout.slice(3)) {
    expect(item).toMatchObject({ assignment: "endorsement-continuation", sections: { endorsement: expect.any(Number) } });
  }
  for (const item of report.layout) {
    expect(item.inputTextItems).toBe(item.retainedTextItems + Object.values<number>(item.excluded).reduce((sum, count) => sum + count, 0));
  }
  expect(report.fields).toMatchObject({
    issueDate: { status: "incomplete", labelDetected: false, review: { reviewStatus: "incomplete" } },
    destinations: { status: "explicit", pages: [expect.objectContaining({ section: "policy-details" })] },
    paidPremium: { status: "explicit", pages: [expect.objectContaining({ section: "premium" })] },
  });
  for (const token of [...travelPrivateTokens, filename, "21 December 2026", "NZD 12,000", "Separate Medical Assessment",
    "Fictional continuation paragraph.", "Fictional", "Rimu", "Kauri", "Miro", "567.79", "China, Spain"]) expect(serialized).not.toContain(token);
});

test("SCTI diagnostics report decisions for the acceptance fields and a medical reference correction", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  await page.getByText(copy.title, { exact: true }).click();
  await page.getByRole("checkbox", { name: copy.enable }).check();
  const pages = sctiFinalAcceptancePages();
  pages[1][12] = "Medical assessment information only";
  pages[1][13] = "No personal details in this fixture.";
  const name = "FICTIONAL-ACCEPTANCE-TRAVEL.pdf";
  await page.getByLabel(t.file).setInputFiles({ name, mimeType: "application/pdf", buffer: sctiExtractionPdf(pages) });
  await expect(page.getByRole("region", { name: t.review })).toBeVisible();
  const output = page.getByRole("textbox", { name: copy.report });
  const serialized = await output.inputValue();
  const states = JSON.parse(serialized).fields;
  for (const [field, source] of [["travellers", 1], ["basePremium", 2], ["cancellationPremium", 2],
    ["cancellationLimit", 2], ["specifiedItems", 2]] as const) {
    expect(states[field]).toMatchObject({ status: "explicit", pages: [expect.objectContaining({ page: source, reasons: { accepted: 1 } })] });
  }
  expect(states.medicalReference).toMatchObject({ status: "unreadable", review: { editable: true, visibleInReview: true } });
  for (const token of [...travelPrivateTokens, name, "17/02/1984", "22/05/1988", "14/07/2012", "431.26", "136.53", "567.79", "12,000",
    "Medical assessment information only"]) expect(serialized).not.toContain(token);
  await page.getByRole("button", { name: `${t.edit} ${t.fields.medicalReference}` }).click();
  await page.getByLabel(t.fields.medicalReference, { exact: true }).selectOption("referenced");
  await page.getByRole("checkbox", { name: t.confirm, exact: true }).check();
  await page.getByRole("button", { name: t.explain }).click();
  const medical = page.getByRole("region", { name: t.medical });
  await expect(medical).toContainText(t.corrected);
  await expect(medical).not.toContainText(t.page);
  expect(JSON.parse(await output.inputValue()).fields.medicalReference).toMatchObject({
    status: "unreadable", review: { reviewStatus: "user-corrected" },
  });
});

test("SCTI diagnostics distinguish an independently evidenced deadline from a benefit window", async ({ page }) => {
  const t = travelPolicyCopy.en;
  const copy = travelDiagnosticCopy.en;
  await page.goto("/insurance/travel/");
  await page.getByText(copy.title, { exact: true }).click();
  await page.getByRole("checkbox", { name: copy.enable }).check();
  const file = page.getByLabel(t.file);
  const output = page.getByRole("textbox", { name: copy.report });
  const name = "FICTIONAL-SCTI-ASSOCIATION.pdf";
  const pages = sctiFieldAssociationPages();
  await file.setInputFiles({ name, mimeType: "application/pdf", buffer: sctiExtractionPdf(pages) });
  await expect(output).toHaveValue(/"registrationDeadline":\s*{\s*"status": "explicit"/);
  const report = JSON.parse(await output.inputValue());
  expect(report.layout[1].before.basePremium).toBeUndefined();
  expect(report.layout[1].after).toMatchObject({ basePremium: true, cancellationPremium: true });
  expect(report.endorsement.registrationDeadline).toEqual({ status: "explicit", page: 4 });
  expect(report.fields.cancellationLimit).toMatchObject({ status: "explicit", pages: [expect.objectContaining({ page: 2 })] });
  pages[1][4] = "Fictional table without columns";
  pages[1][16] = "Base policy cost breakdown";
  pages[1][17] = [[330, "NZD 431.26"]];
  pages[0].push("Base policy information for travellers");
  pages[2].push("Base policy information in the attachment");
  pages[3][10] = [[43, "prior to the benefit period."], [420, "Further notes."]];
  await file.setInputFiles({ name, mimeType: "application/pdf", buffer: sctiExtractionPdf(pages) });
  await expect(output).toHaveValue(/"type-mismatch"/);
  const serialized = await output.inputValue();
  const rejected = JSON.parse(serialized);
  expect(rejected.layout[1].unmatchedLabelHints).toMatchObject({ basePremium: true });
  expect(rejected.layout[0].unmatchedLabelHints.basePremium).toBeUndefined();
  expect(rejected.layout[2].unmatchedLabelHints.basePremium).toBeUndefined();
  expect(rejected.layout[1].after.basePremium).toBeUndefined();
  expect(rejected.fields.cancellation.pages[0].samples).toEqual([
    { type: "amount", position: { relation: "same-row", horizontal: "far" }, status: "rejected", reason: "type-mismatch" },
  ]);
  expect(rejected.endorsement.registrationDeadline).toEqual({ status: "not-found" });
  expect(rejected.endorsement.termPages.window).toBe(3);
  for (const token of [name, "Base policy cost breakdown", "Fictional Pounamu", "431.26", "136.53", "12,000", "None added",
    "See your separate Medical", "prior to the benefit period."]) expect(serialized).not.toContain(token);
});
