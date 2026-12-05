import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { communityFeedbackUrl, projectContactEmail } from "../../src/config/community";
import { travelSources } from "../../src/domain/insurance/travel-certificate";
import { travelPolicyCopy } from "../../src/i18n/travel-policy";
import { syntheticPdf } from "../fixtures/electricity-bills";
import { sctiExtractionPdf, sctiFieldAssociationPages, sctiFinalCompatibilityPages, separatedSctiPdf, travelCertificatePdf, travelCertificatePages, travelPrivateTokens } from "../fixtures/scti-travel-certificate";

const fixture = (buffer: Buffer) => ({ name: "FICTIONAL-TRAVEL-CERTIFICATE.pdf", mimeType: "application/pdf", buffer });
const field = (region: Locator, label: string) => region.getByText(label, { exact: true }).and(region.locator("dt")).locator("..");

for (const locale of ["en", "zh"] as const) {
  const t = travelPolicyCopy[locale];
  const path = locale === "en" ? "/insurance/travel/" : "/zh/insurance/travel/";

  test(`${locale}: reads the SCTI count and itemised charges and shows conditional pre-travel registration`, async ({ page }) => {
    await page.goto(path);
    const reader = page.getByRole("region", { name: t.reader });
    const requests: string[] = [];
    await page.waitForLoadState("networkidle");
    const appOrigin = new URL(page.url()).origin;
    page.on("request", (request) => {
      if (request.method() !== "GET" || new URL(request.url()).origin !== appOrigin) requests.push(request.url());
    });
    await reader.getByLabel(t.file).setInputFiles(fixture(sctiExtractionPdf(sctiFinalCompatibilityPages())));
    const review = reader.getByRole("region", { name: t.review });
    await expect(field(review, t.fields.destinations)).toContainText("China; Spain");
    await expect(field(review, t.fields.travellers)).toContainText(t.page + " 1");
    await expect(field(review, t.fields.travellers).locator("dd > span").first()).toHaveText("3");
    await expect(field(review, t.fields.paidPremium)).toContainText("538.85");
    await expect(reader.getByRole("region", { name: t.important })).not.toContainText(t.fields.travellers);
    const beforeTravel = reader.getByRole("region", { name: t.preTravel });
    await expect(beforeTravel).toContainText(t.registrationIfApplicable);
    await expect(beforeTravel.getByRole("link", { name: t.registration })).toHaveAttribute("href", travelSources.delay);
    const confirm = reader.getByRole("checkbox", { name: t.confirm, exact: true });
    const explain = reader.getByRole("button", { name: t.explain });
    await expect(explain).toBeDisabled();
    await confirm.check();
    await explain.click();
    const result = reader.getByRole("region", { name: t.result });
    const dates = result.getByRole("region", { name: t.trip });
    for (const key of ["journeyStart", "journeyEnd", "insuranceStart", "insuranceEnd"] as const) {
      await expect(field(dates, t.fields[key])).toContainText(t.page + " 1");
    }
    await expect(field(dates, t.fields.issueDate)).toContainText(t.statuses["not-found"]);
    for (const [key, value, sourcePage] of [
      ["standardExcess", "200.00", 1], ["basePremium", "421.15", 2], ["cancellationPremium", "117.70", 2],
      ["cancellationLimit", "9,500.00", 2], ["gst", "0.00", 2],
      ["specifiedItems", t.noSpecifiedItems, 2], ["motorbike", t.statuses["not-selected"], 2],
      ["snow", t.statuses["not-selected"], 2], ["cruise", t.statuses["not-selected"], 2],
    ] as const) {
      await expect(field(result, t.fields[key])).toContainText(value);
      await expect(field(result, t.fields[key])).toContainText(t.page + " " + sourcePage);
    }
    await expect(result).toContainText(t.premiumMatches);
    const medical = result.getByRole("region", { name: t.medical });
    await expect(medical).toContainText(t.medicalReference);
    await expect(medical).toContainText(t.page + " 2");
    await expect(result.getByRole("region", { name: t.checklist })).toContainText(t.registrationIfApplicable);
    const delay = result.getByRole("region", { name: t.delays });
    for (const summary of [t.delayAttached, t.delayEffectiveDate, t.delayDocumented, t.delayUnverified]) await expect(delay).toContainText(summary);
    await expect(delay.getByText(t.registrationDeadline, { exact: true })).toBeVisible();
    await expect(delay.getByText(t.terms.registration, { exact: true }).locator("..")).not.toContainText(t.page + " 3");
    for (const [term, pageNumber] of [["trigger", 3], ["voucher", 3], ["registration", 4], ["window", 3], ["redemption", 4], ["flightLimit", 4],
      ["travellerLimit", 5], ["voucherCap", 5], ["exclusions", 5]] as const) {
      await expect(delay.getByText(t.terms[term], { exact: true }).locator("..")).toContainText(t.page + " " + pageNumber);
    }
    await expect(delay.getByRole("checkbox", { name: t.flightCheck })).toHaveCount(0);
    await reader.getByText(t.details, { exact: true }).click();
    await reader.getByLabel(t.fields.issueDate, { exact: true }).fill("14/10/2026");
    await confirm.check();
    await explain.click();
    await expect(field(result, t.fields.issueDate)).toContainText(t.corrected);
    await expect(delay).toContainText(t.delayUnverified);
    for (const token of [...travelPrivateTokens, "Fictional Pounamu", "Fictional Rimu", "Fictional Tawa"]) await expect(reader).not.toContainText(token);
    await reader.getByLabel(t.file).setInputFiles(fixture(sctiExtractionPdf(sctiFieldAssociationPages(false))));
    await expect(review).toBeVisible();
    await expect(beforeTravel).toContainText(t.registrationVerify);
    await confirm.check();
    await explain.click();
    await expect(delay).toContainText(t.registrationDeadlineUnresolved);
    await expect(delay).toContainText(t.terms.window);
    await expect(delay).toContainText(t.officialGuidance);
    await expect(delay.getByText(t.officialRegistration, { exact: true }).locator("..")).not.toContainText(t.page);
    await expect(delay.getByText(t.terms.registration, { exact: true })).toHaveCount(0);
    await expect(delay.getByRole("link", { name: t.registration })).toHaveAttribute("href", travelSources.delay);
    expect(requests).toEqual([]);
  });

  test(`${locale}: reviews and explains a mixed travel PDF with evidence and zero private data transfer`, async ({ page, context, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const requests: { url: string; method: string; body: string | null }[] = [];
    const logs: string[] = [];
    context.on("request", (request) => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
    page.on("console", (message) => logs.push(message.text()));
    page.on("pageerror", (error) => logs.push(error.message));
    const reader = page.getByRole("region", { name: t.reader });
    const file = reader.getByLabel(t.file);
    const review = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.result });
    const confirm = reader.getByRole("checkbox", { name: t.confirm, exact: true });
    const explain = reader.getByRole("button", { name: t.explain });
    await file.setInputFiles(fixture(separatedSctiPdf()));
    await expect(review.getByRole("heading", { name: t.review })).toBeFocused();
    await expect(field(review, t.fields.travellers)).toContainText(t.page + " 2");
    await expect(field(review, t.fields.paidPremium)).toContainText("253.00");
    await expect(field(review, t.fields.cancellation)).toContainText(t.statuses.selected);
    await expect(explain).toBeDisabled();
    await expect(result).toHaveCount(0);
    await confirm.check();
    await explain.click();
    await expect(result.getByRole("heading", { name: t.result, exact: true })).toBeFocused();
    const trip = result.getByRole("region", { name: t.trip });
    await expect(field(trip, t.fields.journeyStart)).toContainText(t.page + " 1");
    await expect(field(trip, t.fields.insuranceStart)).toContainText(t.page + " 1");
    await expect(result).toContainText(t.premiumMatches);
    await expect(field(result, t.fields.cancellationLimit)).toContainText("6,300.00");
    await expect(field(result, t.fields.cancellationLimit)).toContainText(t.page + " 2");
    await expect(field(result, t.fields.snow)).toContainText(t.statuses["not-selected"]);
    await expect(field(result, t.fields.cruise)).toContainText(t.statuses.unreadable);
    await expect(result).toContainText(t.medicalReference);
    const delay = result.getByRole("region", { name: t.delays });
    await expect(delay).toContainText(t.delayMatched);
    await expect(delay.getByText(t.terms.trigger).locator("..")).toContainText(t.page + " 3");
    await expect(delay.getByText(t.terms.registration, { exact: true }).locator("..")).toContainText(t.page + " 4");
    await expect(delay.getByText(t.terms.exclusions).locator("..")).toContainText(t.page + " 5");
    await expect(delay.getByRole("link", { name: t.registration })).toHaveAttribute("href", travelSources.delay);
    await expect(delay).toContainText(t.flightUnknown);
    const flight = delay.getByRole("checkbox", { name: t.flightCheck });
    await flight.check();
    await expect(delay).toContainText(t.flightConfirmed);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("#travel-policy-reader").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
    for (const token of [...travelPrivateTokens, fixture(Buffer.alloc(0)).name]) await expect(reader).not.toContainText(token);
    expect(requests.filter(({ url, method, body }) => {
      const target = new URL(url);
      return target.origin !== new URL(page.url()).origin || !/^\/(?:_next|_openbill)\//.test(target.pathname) || target.search || method !== "GET" || body;
    })).toEqual([]);
    expect(logs).toEqual([]);
    expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0, 0]);
    expect(await context.cookies()).toEqual([]);
    await expect(page).toHaveURL(path);
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(result).toHaveCount(0);
    await expect(file).toBeFocused();
    await file.setInputFiles(fixture(separatedSctiPdf({ endorsement: false })));
    await expect(review).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
    await expect(review).toHaveCount(0);
  });

  test(`${locale}: fixes a conflicting premium, requires reconfirmation and leaves a missing endorsement unresolved`, async ({ page }) => {
    await page.goto(path);
    const reader = page.getByRole("region", { name: t.reader });
    await reader.getByLabel(t.file).setInputFiles(fixture(travelCertificatePdf({ endorsement: false, conflicts: true })));
    const attention = reader.getByRole("region", { name: t.important });
    const edit = attention.getByRole("button", { name: `${t.edit} ${t.fields.paidPremium}` });
    await expect(edit.locator("..")).toContainText(t.statuses.conflicting);
    const details = reader.getByText(t.details, { exact: true }).locator("..");
    await expect(details).not.toHaveAttribute("open", "");
    await edit.focus();
    await page.keyboard.press("Enter");
    const paid = reader.getByLabel(t.fields.paidPremium, { exact: true });
    await expect(paid).toBeFocused();
    const confirm = reader.getByRole("checkbox", { name: t.confirm, exact: true });
    const explain = reader.getByRole("button", { name: t.explain });
    await confirm.check();
    await explain.click();
    const result = reader.getByRole("region", { name: t.result });
    await expect(result).toContainText(t.unknownPaid);
    await expect(result).toContainText(t.delayMissing);
    await expect(result).toContainText(t.officialRegistration);
    await expect(result.getByRole("checkbox", { name: t.flightCheck })).toHaveCount(0);
    await paid.fill("270");
    await expect(result).toHaveCount(0);
    await expect(explain).toBeDisabled();
    await confirm.check();
    await explain.click();
    const amount = field(result, t.fields.paidPremium);
    await expect(amount).toContainText("270.00");
    await expect(amount).toContainText(t.corrected);
    await expect(amount).not.toContainText(t.page);
  });

  test(`${locale}: reviews a partial certificate, corrects important fields and keeps feedback free of policy data`, async ({ page }) => {
    await page.goto(path);
    const reader = page.getByRole("region", { name: t.reader });
    await expect(reader.getByText(t.beta, { exact: true })).toBeVisible();
    const pages = sctiFinalCompatibilityPages();
    const travellerHeading = pages[0].indexOf("Insured travellers");
    pages[0].splice(travellerHeading, 7);
    pages[1][3] = [[462, "Fictional note."]];
    pages[1][5] = [[42, "Cancelling or changing your journey"], [325, "Selected"]];
    pages[1].splice(12, 2);
    pages[1].splice(14, 3);
    await reader.getByLabel(t.file).setInputFiles(fixture(sctiExtractionPdf(pages)));
    const attention = reader.getByRole("region", { name: t.important });
    for (const key of ["travellers", "cancellationLimit", "basePremium", "cancellationPremium", "specifiedItems", "medicalReference"] as const) {
      await expect(attention.getByRole("button", { name: `${t.edit} ${t.fields[key]}`, exact: true })).toBeVisible();
    }
    const editCount = attention.getByRole("button", { name: `${t.edit} ${t.fields.travellers}`, exact: true });
    await editCount.press("Enter");
    const count = reader.getByLabel(t.fields.travellers, { exact: true });
    await expect(count).toBeFocused();
    await expect(reader.getByText(t.moreFields, { exact: true }).locator("..")).not.toHaveAttribute("open", "");
    const confirm = reader.getByRole("checkbox", { name: t.confirm, exact: true });
    const explain = reader.getByRole("button", { name: t.explain });
    await count.fill("100");
    await expect(count).toHaveAttribute("aria-invalid", "true");
    await confirm.check();
    await expect(explain).toBeDisabled();
    await count.fill("4");
    await reader.getByLabel(t.fields.basePremium, { exact: true }).fill("421.15");
    await reader.getByLabel(t.fields.cancellationPremium, { exact: true }).fill("117.7");
    await reader.getByLabel(t.fields.cancellationLimit, { exact: true }).fill("8400");
    const paid = reader.getByLabel(t.fields.paidPremium, { exact: true });
    await paid.fill("NZD 538.85");
    await expect(paid.locator("..").getByText(t.originalEvidence, { exact: true })).toBeVisible();
    await reader.getByLabel(t.fields.specifiedItems, { exact: true }).selectOption("not-selected");
    await reader.getByLabel(t.fields.medicalReference, { exact: true }).selectOption("referenced");
    await reader.getByLabel(t.fields.journeyStart, { exact: true }).fill("31/02/2026");
    await confirm.check();
    await expect(explain).toBeDisabled();
    await reader.getByLabel(t.fields.journeyStart, { exact: true }).fill("22/12/2026");
    await confirm.check();
    await expect(explain).toBeEnabled();
    await explain.click();
    const result = reader.getByRole("region", { name: t.result });
    await expect(result).toContainText(t.unresolvedExplanation);
    for (const key of ["travellers", "basePremium", "cancellationPremium", "cancellationLimit", "paidPremium",
      "specifiedItems", "journeyStart"] as const) {
      const value = field(result, t.fields[key]);
      await expect(value).toContainText(t.corrected);
      await expect(value).not.toContainText(t.page);
    }
    await expect(result.getByRole("region", { name: t.medical })).toContainText(t.medicalEnteredReference);
    await expect(result).toContainText(t.premiumMatches);
    await expect(result).toContainText(t.manualArithmetic);
    await expect(field(result, t.fields.cancellationLimit)).toContainText("8,400.00");
    const feedback = reader.getByRole("region", { name: t.feedback.title });
    await expect(feedback).toContainText(t.feedback.privacy);
    await expect(feedback.getByRole("link", { name: t.feedback.issues })).toHaveAttribute("href", communityFeedbackUrl);
    await expect(feedback.getByRole("link", { name: t.feedback.email })).toHaveAttribute("href", `mailto:${projectContactEmail}`);
    await expect(feedback).toContainText(t.feedback.public);
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(result).toHaveCount(0);
    await expect(reader.getByLabel(t.file)).toBeFocused();
    await reader.getByLabel(t.file).setInputFiles(fixture(sctiExtractionPdf(pages)));
    await expect(attention.getByRole("button", { name: `${t.edit} ${t.fields.travellers}`, exact: true })).toBeVisible();
    await expect(reader).not.toContainText("8,400.00");
  });
}

test("travel reader distinguishes unsupported PDFs, cancels an active worker and retries", async ({ page }) => {
  const t = travelPolicyCopy.en;
  await page.addInitScript(() => {
    const original = window.Worker;
    const state = window as Window & { travelHeld?: boolean; travelStopped?: number };
    state.travelHeld = true;
    state.travelStopped = 0;
    window.Worker = class extends original {
      readonly travel: boolean;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.travel = options?.name === "openbill-travel-policy";
      }
      postMessage(...args: unknown[]) {
        if (!this.travel || !state.travelHeld) Reflect.apply(original.prototype.postMessage, this, args);
      }
      terminate() {
        if (this.travel) state.travelStopped = (state.travelStopped ?? 0) + 1;
        super.terminate();
      }
    };
  });
  await page.goto("/insurance/travel/");
  const reader = page.getByRole("region", { name: t.reader });
  const file = reader.getByLabel(t.file);
  await file.setInputFiles(fixture(travelCertificatePdf()));
  await expect(reader.getByRole("status")).toHaveText(t.reading);
  await reader.getByRole("button", { name: t.cancel }).click();
  await expect(reader.getByRole("status")).toHaveText(t.cancelled);
  expect(await page.evaluate(() => (window as Window & { travelStopped?: number }).travelStopped)).toBe(1);
  await page.evaluate(() => { (window as Window & { travelHeld?: boolean }).travelHeld = false; });
  const pages = travelCertificatePages({ medical: true, attachedWording: true });
  for (const [invalid, message] of [[pages.slice(-1), t.errors["unsupported-medical"]], [pages.slice(-2, -1), t.errors["unsupported-wording"]],
    [pages.slice(2, 5), t.errors["endorsement-only"]]] as const) {
    await file.setInputFiles(fixture(syntheticPdf([...invalid])));
    await expect(reader.getByRole("alert")).toHaveText(message);
  }
  await file.setInputFiles(fixture(travelCertificatePdf({ product: "International Comprehensive Annual Multi-trip" })));
  await expect(reader.getByRole("alert")).toHaveText(t.errors["unsupported-multi-trip"]);
  const terminated = await page.evaluate(() => (window as Window & { travelStopped?: number }).travelStopped ?? 0);
  await file.setInputFiles(fixture(travelCertificatePdf({ oldIssue: true })));
  await expect(reader.getByRole("region", { name: t.review })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { travelStopped?: number }).travelStopped)).toBe(terminated + 1);
  await reader.getByRole("checkbox", { name: t.confirm, exact: true }).check();
  await reader.getByRole("button", { name: t.explain }).click();
  await expect(reader.getByRole("region", { name: t.result })).toContainText(t.delayUnverified);
});
