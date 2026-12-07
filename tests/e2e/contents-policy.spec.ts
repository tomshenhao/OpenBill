import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { contentsWordingUrl } from "../../src/domain/insurance/contents-policy";
import { contentsPolicyCopy } from "../../src/i18n/contents-policy";
import { amiContentsCertificatePages, amiContentsLogoOnlyPdf, amiContentsPdf, amiContentsRenewalPages, amiContentsWrappedDatePages, contentsPrivateTokens } from "../fixtures/ami-contents-policy";
import { syntheticPdf } from "../fixtures/electricity-bills";

const field = (root: Locator, key: string) => root.locator(`[data-field="${key}"]`);
const pdf = (buffer: Buffer) => ({ name: contentsPrivateTokens[3], mimeType: "application/pdf", buffer });

declare global {
  interface Window {
    contentsWorker: { hold: boolean; starts: number; stops: number };
  }
}

for (const [kind, locale, insurerPage] of [["currency-certificate", "en", 2], ["renewal-schedule", "zh", 1]] as const) {
  test(`recognises the ${kind} heading from a PDF without selectable AMI logo text`, async ({ page }) => {
    const t = contentsPolicyCopy[locale];
    await page.goto(locale === "en" ? "/insurance/contents/" : "/zh/insurance/contents/");
    const reader = page.getByRole("region", { name: t.title });
    const review = reader.getByRole("region", { name: t.review });
    await reader.getByLabel(t.file).setInputFiles(pdf(amiContentsLogoOnlyPdf(kind)));
    await expect(review).toContainText(t.kind[kind]);
    await expect(reader.getByRole("alert")).toHaveCount(0);
    await review.getByText(t.identity, { exact: true }).click();
    await expect(field(review, "insurer")).toContainText("IAG New Zealand Limited");
    await field(review, "insurer").getByText(t.evidence, { exact: true }).click();
    await expect(field(review, "insurer")).toContainText(`${t.page} ${insurerPage}`);
  });
}

for (const locale of ["en", "zh"] as const) {
  const t = contentsPolicyCopy[locale];
  const route = locale === "en" ? "/insurance/contents/" : "/zh/insurance/contents/";

  test(`${locale}: reviews a certificate with page evidence, then clears document state without transferring values`, async ({ page, context, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 750 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const origin = new URL(page.url()).origin;
    const unexpectedRequests: string[] = [];
    const errors: string[] = [];
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== origin || !/^\/(?:_next|_openbill)\//.test(url.pathname) || url.search || request.method() !== "GET" || request.postData()) {
        unexpectedRequests.push(request.method());
      }
    });
    page.on("console", (message) => { if (message.type() === "error" || message.type() === "warning") errors.push(message.type()); });
    page.on("pageerror", () => errors.push("pageerror"));
    const reader = page.getByRole("region", { name: t.title });
    const file = reader.getByLabel(t.file);
    const review = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.explanation });
    await expect(reader).toContainText(t.beta);
    await file.setInputFiles(pdf(amiContentsPdf(amiContentsCertificatePages())));
    await expect(review.getByRole("heading", { name: t.review })).toBeFocused();
    await expect(review).toContainText(t.kind["currency-certificate"]);
    await expect(review).toContainText(t.snapshot);
    await expect(field(review, "sumInsured")).toContainText("72,653.00");
    await field(review, "startDate").getByText(t.evidence, { exact: true }).click();
    await expect(field(review, "startDate")).toContainText(t.page + " 1");
    await expect(review.getByRole("region", { name: t.premium })).toHaveCount(0);
    await expect(reader.getByRole("button", { name: t.continue })).toBeDisabled();
    await expect(result).toHaveCount(0);
    await review.getByRole("checkbox", { name: t.confirm }).check();
    await review.getByRole("button", { name: t.continue }).click();
    await expect(result.getByRole("heading", { name: t.explanation })).toBeFocused();
    await expect(result).toContainText(t.education);
    await expect(result).toContainText(t.wordingUnknown);
    await expect(result.getByRole("link", { name: t.wordingLink })).toHaveAttribute("href", contentsWordingUrl);
    for (const token of contentsPrivateTokens) await expect(reader).not.toContainText(token);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("#contents-policy-reader").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
    expect(unexpectedRequests).toEqual([]);
    expect(errors).toEqual([]);
    expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0, 0]);
    expect(await context.cookies()).toEqual([]);
    await expect(page).toHaveURL(route);
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(result).toHaveCount(0);
    await expect(reader.getByRole("button", { name: t.upload })).toBeFocused();
    await expect(file).toHaveValue("");
    await file.setInputFiles(pdf(amiContentsPdf(amiContentsCertificatePages())));
    await expect(review).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
    await expect(review).toHaveCount(0);
  });

  test(`${locale}: explains the renewal, separates amount due and premium, and marks corrected values`, async ({ page }) => {
    await page.goto(route);
    const reader = page.getByRole("region", { name: t.title });
    const file = reader.getByLabel(t.file);
    const review = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.explanation });
    const pages = amiContentsRenewalPages();
    pages[2][11] = [[42, "Special excess"], [480, "$2,582.00"]];
    pages[3][5] = [[42, "and hearing aids"], [490, "YES"]];
    pages[3][4] = [[42, "Excess-free spectacles, dentures"]];
    await file.setInputFiles(pdf(amiContentsPdf(pages)));
    await expect(review).toContainText(t.renewal);
    await expect(field(review, "sumInsured")).toContainText("82,719.00");
    await expect(field(review, "totalPremium")).toContainText("647.74");
    await expect(field(review, "amountDue")).toContainText("672.84");
    await field(review, "totalPremium").getByText(t.evidence, { exact: true }).click();
    await expect(field(review, "totalPremium")).toContainText(t.page + " 2");
    await expect(field(review, "standardExcess")).toContainText("482.00");
    await expect(field(review, "coverLevel")).toContainText(t.values.plus);
    await review.getByText(t.optional, { exact: true }).click();
    await expect(field(review, "lifestyle")).toContainText(t.values.yes);
    await expect(field(review, "aids")).toContainText(t.unreadable);

    await review.getByText(t.edit, { exact: true }).click();
    const confirmation = review.getByRole("checkbox", { name: t.confirm });
    const proceed = review.getByRole("button", { name: t.continue });
    const sum = review.getByLabel(t.labels.sumInsured, { exact: true });
    await confirmation.check();
    await sum.fill("-1");
    await confirmation.check();
    await expect(proceed).toBeDisabled();
    await sum.fill("198765.43");
    await review.getByLabel(t.labels.aids, { exact: true }).selectOption("no");
    await review.getByLabel(t.labels.dueDate, { exact: true }).fill("");
    await expect(field(review, "sumInsured")).toContainText(t.entered);
    await sum.locator("..").getByText(t.original, { exact: true }).click();
    await expect(sum.locator("..")).toContainText(t.page + " 1");
    await expect(confirmation).not.toBeChecked();
    await confirmation.check();
    await proceed.click();
    await expect(result).toContainText(t.price);
    await expect(result).toContainText(t.match);
    await expect(result).toContainText(t.checkPremium);
    await expect(result).toContainText(t.extras);
    await expect(result).toContainText(t.declarations);
    await expect(field(result, "methExcess")).toContainText("1,876.00");
    await expect(field(result, "additionalExcess")).toContainText(t.unreadable);
    await field(result, "methExcess").getByText(t.evidence, { exact: true }).click();
    await expect(field(result, "methExcess")).toContainText(t.page + " 3");
    await expect(field(result, "sumInsured")).toContainText("198,765.43");
    await expect(field(result, "sumInsured")).toContainText(t.confirmed);
    await expect(field(result, "sumInsured").getByText(t.evidence, { exact: true })).toHaveCount(0);
    await expect(field(result, "aids")).toContainText(t.confirmed);
    await expect(field(result, "aids")).toContainText(t.values.no);
    await expect(field(result, "lifestyle")).toContainText(t.found);
    await expect(field(result, "wordingEdition")).toContainText("AMI1997/3 02/33");
    await expect(result.getByRole("link", { name: t.wordingLink })).toHaveAttribute("href", contentsWordingUrl);
    await result.getByRole("button", { name: t.back }).click();
    await expect(proceed).toBeDisabled();
  });

  test(`${locale}: explains timed coverage dates, the inclusive premium total and existing declarations`, async ({ page }) => {
    await page.goto(route);
    const reader = page.getByRole("region", { name: t.title });
    const review = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.explanation });
    await reader.getByLabel(t.file).setInputFiles(pdf(amiContentsPdf(amiContentsWrappedDatePages())));
    await field(review, "startDate").getByText(t.evidence, { exact: true }).click();
    await expect(field(review, "startDate")).toContainText(`${t.page} 1`);
    await expect(field(review, "startDate")).toContainText(`${t.page} 3`);
    await field(review, "totalPremium").getByText(t.evidence, { exact: true }).click();
    await expect(field(review, "totalPremium")).toContainText(`${t.page} 2`);
    await expect(field(review, "totalPremium")).toContainText("647.74");
    await expect(field(review, "amountDue")).toContainText("672.84");

    await review.getByText(t.property, { exact: true }).click();
    await expect(field(review, "storeys")).toContainText("2");
    await expect(field(review, "security")).toContainText(t.values.monitored);
    await expect(field(review, "awayContents")).toContainText(t.values.yes);
    await review.getByText(t.identity, { exact: true }).click();
    await expect(field(review, "frequency")).toContainText(t.values.monthly);
    await review.getByText(t.edit, { exact: true }).click();
    const start = review.getByLabel(t.labels.startDate, { exact: true });
    await expect(start).toHaveValue("2036-02-19");
    await expect(review.getByLabel(t.labels.endDate, { exact: true })).toHaveValue("2037-02-19");
    await start.fill("2036-02-20");
    await review.getByRole("checkbox", { name: t.confirm }).check();
    await review.getByRole("button", { name: t.continue }).click();
    await expect(result).toContainText(t.match);
    await expect(field(result, "startDate")).toContainText(t.confirmed);
    await expect(field(result, "startDate").getByText(t.evidence, { exact: true })).toHaveCount(0);
    await expect(field(result, "endDate")).toContainText(t.found);
    await expect(field(result, "storeys")).toContainText("2");
    await expect(field(result, "security")).toContainText(t.values.monitored);
    await expect(field(result, "awayContents")).toContainText(t.values.yes);
    await expect(field(result, "frequency")).toContainText(t.values.monthly);
  });
}

test("rejects unrelated or image-only documents and cancels and retries a browser worker", async ({ page }) => {
  const t = contentsPolicyCopy.en;
  await page.addInitScript(() => {
    const status = { hold: false, starts: 0, stops: 0 };
    Object.assign(window, { contentsWorker: status });
    const Original = window.Worker;
    window.Worker = class extends Original {
      readonly isContents: boolean;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.isContents = options?.name === "openbill-contents-policy";
        if (this.isContents) status.starts++;
      }
      postMessage(data: unknown) {
        if (!this.isContents || !status.hold) super.postMessage(data);
      }
      terminate() {
        if (this.isContents) status.stops++;
        super.terminate();
      }
    };
  });
  await page.goto("/insurance/contents/");
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const review = reader.getByRole("region", { name: t.review });
  const status = () => page.evaluate(() => window.contentsWorker);
  await file.setInputFiles(pdf(syntheticPdf([["AMI", "Car Insurance", "Certificate of Currency"]])));
  await expect(reader.getByRole("alert")).toHaveText(t.errors.unsupported);
  await file.setInputFiles(pdf(syntheticPdf([[]])));
  await expect(reader.getByRole("alert")).toHaveText(t.errors.image);
  await file.setInputFiles(pdf(Buffer.from("not a PDF")));
  await expect(reader.getByRole("alert")).toHaveText(t.errors["pdf-load-failed"]);
  await page.evaluate(() => { window.contentsWorker.hold = true; });
  const before = await status();
  await file.setInputFiles(pdf(amiContentsPdf()));
  await expect(reader.getByRole("status")).toHaveText(t.loading);
  await expect.poll(async () => (await status()).starts).toBe(before.starts + 1);
  await reader.getByRole("button", { name: t.cancel }).click();
  await expect(reader.getByRole("status")).toHaveText(t.cancelled);
  await expect(review).toHaveCount(0);
  expect((await status()).stops).toBe(before.stops + 1);
  await page.evaluate(() => { window.contentsWorker.hold = false; });
  await file.setInputFiles(pdf(amiContentsPdf()));
  await expect(review).toBeVisible();
  expect((await status()).stops).toBe(before.stops + 2);
});
