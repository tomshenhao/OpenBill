import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { carCertificateCopy } from "../../src/i18n/car-certificate";
import { carDiagnosticCopy } from "../../src/i18n/car-certificate-diagnostics";
import { fictionalCarAgreedValueRows, fictionalCarFilename, fictionalCarPdf, fictionalCarRows, fictionalRegistration } from "../fixtures/ami-car-certificate";
import { amiContentsCertificatePages, amiContentsPdf } from "../fixtures/ami-contents-policy";
import { syntheticPdf } from "../fixtures/electricity-bills";

const field = (root: Locator, key: string) => root.locator(`[data-field="${key}"]`);
const detail = (root: Locator, key: string) => root.locator(`[data-detail-field="${key}"]`);
const rowSummary = (root: Locator, key: string) => field(root, key).locator(":scope > details > summary");
const pdf = (buffer = fictionalCarPdf()) => ({ name: fictionalCarFilename, mimeType: "application/pdf", buffer });

for (const locale of ["en", "zh"] as const) {
  const t = carCertificateCopy[locale];
  const route = locale === "en" ? "/insurance/car/" : "/zh/insurance/car/";
  test(`${locale}: reviews both composite valuation facts, then records a currency correction independently`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(route);
    const reader = page.getByRole("region", { name: t.title });
    const review = reader.getByRole("region", { name: t.review });
    const explanation = reader.getByRole("region", { name: t.explanation });
    await reader.getByLabel(t.file).setInputFiles(pdf(fictionalCarPdf(fictionalCarAgreedValueRows())));
    await expect(field(review, "basis")).toContainText(t.options.agreed);
    await expect(field(review, "sumInsured")).toContainText("$43,275.00");
    await expect(rowSummary(review, "sumInsured")).toContainText(t.checkCurrency);
    for (const key of ["year", "make", "model"]) await expect(field(review, key)).toHaveCount(0);
    const list = review.getByRole("list", { name: t.facts });
    const summaries = list.locator(":scope > li > details > summary");
    const labels = [t.brand, t.labels.cover, t.vehicle, t.period, t.labels.basis, t.labels.sumInsured, t.labels.interestedParty];
    await expect(summaries).toHaveCount(labels.length);
    for (const [index, label] of labels.entries()) {
      const summary = summaries.nth(index);
      const panel = summary.locator("..");
      await expect(summary).toHaveAccessibleName(new RegExp(label));
      await expect(panel).not.toHaveAttribute("open");
      await summary.click();
      await expect(panel).toHaveAttribute("open", "");
      if (label === t.labels.basis || label === t.labels.sumInsured) {
        const key = label === t.labels.basis ? "basis" : "sumInsured";
        await expect(detail(review, key).getByText(t.evidence, { exact: true })).toBeVisible();
        await expect(detail(review, key)).toContainText(t.page + " 1");
      }
      await summary.press("Enter");
      await expect(panel).not.toHaveAttribute("open");
      await expect(summary).toBeFocused();
      await expect.poll(() => summary.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe("none");
      await summary.press("Space");
      await expect(panel).toHaveAttribute("open", "");
      await summary.press("Space");
      await expect(panel).not.toHaveAttribute("open");
    }
    const confirm = () => review.getByRole("checkbox", { name: t.confirmation }).check();
    await confirm();
    await review.getByRole("button", { name: t.proceed }).click();
    await expect(explanation.getByRole("region", { name: t.checkDetails }).getByText(t.bareDollar, { exact: true })).toBeVisible();
    await expect(explanation.getByRole("list", { name: t.facts })).toBeHidden();
    await explanation.getByText(t.reviewedDetails, { exact: true }).click();
    for (const key of ["basis", "sumInsured"]) {
      await rowSummary(explanation, key).click();
      await expect(detail(explanation, key).getByText(t.evidence, { exact: true })).toBeVisible();
      await expect(detail(explanation, key).getByText(t.page + " 1", { exact: false })).toBeVisible();
    }
    await explanation.getByRole("button", { name: t.back }).click();
    await rowSummary(review, "sumInsured").click();
    await confirm();
    await review.getByLabel(t.labels.currency).selectOption("NZD");
    await rowSummary(review, "sumInsured").click();
    await expect(review.getByRole("checkbox", { name: t.confirmation })).not.toBeChecked();
    await confirm();
    await review.getByRole("button", { name: t.proceed }).click();
    await explanation.getByText(t.reviewedDetails, { exact: true }).click();
    await expect(field(explanation, "currency")).toContainText(t.confirmed);
    await expect(rowSummary(explanation, "sumInsured")).not.toContainText(t.checkCurrency);
    await rowSummary(explanation, "sumInsured").click();
    await expect(detail(explanation, "sumInsured").getByText(t.evidence, { exact: true })).toBeVisible();
    await expect(detail(explanation, "currency").getByText(t.evidence, { exact: true })).toHaveCount(0);
    await explanation.getByRole("button", { name: t.back }).click();
    await rowSummary(review, "sumInsured").click();
    await expect(review.getByLabel(t.labels.currency)).toHaveValue("NZD");
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(review).toHaveCount(0);
  });

  test(`${locale}: keeps long, incomplete and conflicting details available in the compact list`, async ({ page, isMobile }) => {
    const t = carCertificateCopy[locale];
    if (isMobile) await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(route);
    const reader = page.getByRole("region", { name: t.title });
    const review = reader.getByRole("region", { name: t.review });
    const explanation = reader.getByRole("region", { name: t.explanation });
    const longVehicle = "2034 Demo Long Wheelbase Extended Touring Series North Edition";
    const market = fictionalCarAgreedValueRows("Market Value");
    // Keep the whole fictional value inside the PDF page before testing browser wrapping.
    market[9] = [[42, "Vehicle description:"], [180, longVehicle]];
    market[7] = "Policy end:";
    await reader.getByLabel(t.file).setInputFiles(pdf(fictionalCarPdf(market)));
    await expect(rowSummary(review, "vehicle")).toContainText(longVehicle);
    await expect(rowSummary(review, "period")).toContainText(t.unreadable);
    await expect(rowSummary(review, "period")).toContainText("2036");
    await expect(rowSummary(review, "basis")).toContainText(t.options.market);
    await expect(rowSummary(review, "sumInsured")).toContainText(t.notProvided);
    await rowSummary(review, "vehicle").click();
    await review.getByLabel(t.labels.model).fill("Fictional Touring Mk II");
    await rowSummary(review, "vehicle").click();
    await expect(rowSummary(review, "vehicle")).toContainText(t.entered);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    await review.getByRole("checkbox", { name: t.confirmation }).check();
    await review.getByRole("button", { name: t.proceed }).click();
    await expect(explanation.getByRole("region", { name: t.checkDetails })).toContainText(t.labels.endDate);
    await explanation.getByText(t.reviewedDetails, { exact: true }).click();
    await expect(rowSummary(explanation, "vehicle")).toContainText(t.confirmed);
    await expect(explanation.getByRole("list", { name: t.facts })).toHaveCount(1);
    await expect(explanation).not.toContainText(fictionalRegistration);

    const competing = fictionalCarAgreedValueRows("Sum Insured: Agreed Value: NZD 123,456,789.99");
    competing[11] = "Sum Insured: Agreed Value: NZ$24,816.50";
    await reader.getByLabel(t.file).setInputFiles(pdf(fictionalCarPdf(competing)));
    await expect(explanation).toHaveCount(0);
    await expect(rowSummary(review, "sumInsured")).toContainText(t.conflicting);
    await expect(field(review, "currency")).toContainText("NZD");
    await rowSummary(review, "sumInsured").click();
    await expect(detail(review, "sumInsured")).toContainText("123,456,789.99");
    await expect(detail(review, "sumInsured")).toContainText("24,816.50");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test(`${locale}: privately reviews a car certificate, corrects details and explains cover`, async ({ page, context, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const origin = new URL(page.url()).origin;
    const unexpectedRequests: string[] = [];
    const errors: string[] = [];
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== origin || !/^\/(?:_next|_openbill)\//.test(url.pathname) || url.search ||
        request.method() !== "GET" || request.postData()) unexpectedRequests.push(request.method());
    });
    page.on("pageerror", () => errors.push("pageerror"));
    page.on("console", (message) => { if (message.type() === "error" || message.type() === "warning") errors.push(message.type()); });
    const reader = page.getByRole("region", { name: t.title });
    const review = reader.getByRole("region", { name: t.review });
    const explanation = reader.getByRole("region", { name: t.explanation });
    const file = reader.getByLabel(t.file);
    await expect(reader).toContainText(t.beta);
    await expect(reader.getByText(carDiagnosticCopy[locale].title, { exact: true })).toHaveCount(0);
    await file.setInputFiles(pdf());
    await expect(review.getByRole("heading", { name: t.review })).toBeFocused();
    await expect(file).toHaveValue("");
    await expect(review).toContainText("IAG New Zealand Limited");
    await expect(field(review, "cover")).toContainText(t.options.comprehensive);
    await expect(field(review, "make")).toContainText("Rimu Motorworks");
    await expect(field(review, "model")).toContainText("Poto LX");
    await expect(field(review, "basis")).toContainText(t.options.agreed);
    await expect(field(review, "sumInsured")).toContainText("24,870.50");
    await expect(field(review, "interestedParty")).toContainText(t.options.stated);
    await expect(review.getByRole("region", { name: t.missingHeading })).toContainText(t.supporting);
    for (const token of ["185.40", "980.00", fictionalCarFilename, fictionalRegistration, "Fictional Rata Finance"]) {
      await expect(review).not.toContainText(token);
    }

    await rowSummary(review, "period").click();
    await expect(detail(review, "startDate")).toContainText(t.page + " 1");
    await review.getByText(t.registrationReview, { exact: true }).click();
    await expect(field(review, "registration")).toContainText(fictionalRegistration);
    await page.emulateMedia({ media: "print" });
    await expect(field(review, "registration")).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await review.getByText(t.registrationReview, { exact: true }).click();
    await expect(field(review, "registration")).toHaveCount(0);
    await review.getByText(t.edit, { exact: true }).click();
    const start = review.getByLabel(t.labels.startDate);
    const end = review.getByLabel(t.labels.endDate);
    await expect(review.getByLabel(t.labels.issueDate)).toHaveValue("2036-10-11");
    await expect(start).toHaveValue("2036-10-14");
    await expect(end).toHaveValue("2037-10-14");
    expect((await new AxeBuilder({ page }).include("#car-certificate-review").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
    const checked = review.getByRole("checkbox", { name: t.confirmation });
    const proceed = review.getByRole("button", { name: t.proceed });
    await expect(proceed).toBeDisabled();
    await start.fill("2036-02-31");
    await rowSummary(review, "period").click();
    await expect(start).toBeHidden();
    await review.getByRole("button", { name: t.fixField(t.labels.startDate), exact: true }).click();
    await expect(start).toBeFocused();
    await start.fill("2036-10-14");
    await end.fill("2036-09-30");
    await checked.check();
    await expect(proceed).toBeDisabled();
    await expect(review.getByRole("alert")).toHaveText(t.datesInvalid);
    await start.fill("2012-10-14");
    await end.fill("2013-10-14");
    await rowSummary(review, "interestedParty").click();
    await review.getByLabel(t.labels.interestedParty).selectOption("");
    await expect(field(review, "endDate")).toContainText(t.entered);
    await expect(field(review, "endDate").getByText(t.evidence, { exact: true })).toHaveCount(0);
    await expect(detail(review, "endDate").getByText(t.original, { exact: true })).toBeVisible();
    await expect(detail(review, "endDate")).toContainText(t.page + " 1");
    await expect(checked).not.toBeChecked();
    await checked.check();
    await proceed.click();
    await expect(explanation.getByRole("heading", { name: t.explanation })).toBeFocused();
    await expect(explanation).toContainText(t.snapshot);
    await expect(explanation).toContainText(t.expired);
    await expect(explanation).toContainText(t.supporting);
    await expect(explanation.getByRole("region", { name: t.general })).toContainText(t.coverTypes[1]);
    await expect(explanation.getByRole("link", { name: t.amiWording })).toHaveAttribute("rel", "noreferrer");
    await explanation.getByText(t.reviewedDetails, { exact: true }).click();
    await expect(field(explanation, "endDate")).toContainText(t.confirmed);
    await expect(field(explanation, "interestedParty")).toContainText(t.cleared);
    await expect(explanation).not.toContainText(fictionalRegistration);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("#car-certificate-reader").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
    expect(unexpectedRequests).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0, 0]);
    expect(await context.cookies()).toEqual([]);
    await expect(page).toHaveURL(route);
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(explanation).toHaveCount(0);
    await expect(reader.getByRole("button", { name: t.upload })).toBeFocused();
    const replacement = fictionalCarRows();
    replacement[11] = "Vehicle model";
    await file.setInputFiles(pdf(fictionalCarPdf(replacement)));
    await expect(field(review, "model")).toContainText(t.unreadable);
    await expect(review).not.toContainText("Poto LX");
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
    await expect(review).toHaveCount(0);
  });
}

test("rejects unsupported PDFs, cancels the browser worker and retries the same fictional file", async ({ page }) => {
  const t = carCertificateCopy.en;
  await page.addInitScript(() => {
    const state = { hold: false, stops: 0 };
    Object.assign(window, { carTestWorker: state });
    const BrowserWorker = window.Worker;
    window.Worker = class extends BrowserWorker {
      readonly car: boolean;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.car = options?.name === "openbill-car-certificate";
      }
      postMessage(data: unknown) { if (!this.car || !state.hold) super.postMessage(data); }
      terminate() {
        if (this.car) state.stops++;
        super.terminate();
      }
    };
  });
  const state = () => page.evaluate(() => (window as unknown as { carTestWorker: { stops: number } }).carTestWorker);
  await page.goto("/insurance/car/");
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const review = reader.getByRole("region", { name: t.review });
  await file.setInputFiles(pdf(amiContentsPdf(amiContentsCertificatePages())));
  await expect(reader.getByRole("alert")).toHaveText(t.errors.unsupported);
  await file.setInputFiles(pdf(syntheticPdf([[]])));
  await expect(reader.getByRole("alert")).toHaveText(t.errors.image);
  await file.setInputFiles(pdf(Buffer.from("not a PDF")));
  await expect(reader.getByRole("alert")).toHaveText(t.errors.invalid);
  await page.evaluate(() => { (window as unknown as { carTestWorker: { hold: boolean } }).carTestWorker.hold = true; });
  const before = await state();
  await file.setInputFiles(pdf());
  await expect(reader.getByRole("status")).toHaveText(t.loading);
  await reader.getByRole("button", { name: t.cancel }).click();
  await expect(reader.getByRole("status")).toHaveText(t.cancelled);
  await expect(review).toHaveCount(0);
  expect((await state()).stops).toBe(before.stops + 1);
  await page.evaluate(() => { (window as unknown as { carTestWorker: { hold: boolean } }).carTestWorker.hold = false; });
  await file.setInputFiles(pdf());
  await expect(review).toBeVisible();
  expect((await state()).stops).toBe(before.stops + 2);
});
