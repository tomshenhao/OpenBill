import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { housePolicyPdfCopy } from "../../src/i18n/house-policy-pdf";
import { housePolicyExplanationCopy } from "../../src/i18n/house-policy-explanation";
import { amiAcceptanceLayoutPdf, amiAmendmentWithWrappedFieldsPdf, amiDenseLayoutPdf, amiDiagnosticEvidencePdf, amiFinalExtractionPdf, amiImageOnlyFixture, amiRemainingDiagnosticPdf, amiRemainingFieldsPdf, amiScheduleFixture, amiSixPageFixture, privateTokens } from "../fixtures/ami-house-schedule";
import { messages } from "../../src/i18n";

const selectedFile = (buffer: Buffer) => ({ name: "FICTIONAL-CUSTOMER-DO-NOT-KEEP.pdf", mimeType: "application/pdf", buffer });
const field = (region: Locator, label: string) => region.getByText(label, { exact: true }).and(region.locator("dt")).locator("..");

for (const locale of ["en", "zh"] as const) {
  const t = housePolicyPdfCopy[locale];
  const copy = housePolicyExplanationCopy[locale];
  const path = locale === "en" ? "/insurance/house/" : "/zh/insurance/house/";

  test(`${locale}: displays the beta scope and privacy-safe feedback links`, async ({ page, baseURL }) => {
    const origin = new URL(path, baseURL).origin;
    const external: string[] = [];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      external.push(url.origin);
      return route.abort();
    });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const reader = page.getByRole("region", { name: t.title });
    await expect(reader.getByText(t.supported, { exact: false })).toBeVisible();
    const feedback = reader.getByRole("region", { name: t.feedback.title });
    await expect(feedback).toContainText(t.feedback.details);
    await expect(feedback).toContainText(t.feedback.privacy);
    await expect(feedback).toContainText(t.feedback.public);
    await expect(feedback.getByRole("link", { name: t.feedback.issues })).toHaveAttribute("href", "https://github.com/tomshenhao/OpenBill/issues");
    await expect(feedback.getByRole("link", { name: t.feedback.email })).toHaveAttribute("href", "mailto:openbill.nz@gmail.com");
    await expect(feedback.locator("form, input, textarea")).toHaveCount(0);
    expect(external).toEqual([]);
  });

  test(`${locale}: review an amended schedule, correct a value and clear all temporary data`, async ({ page, context, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const requests: { url: string; method: string; body: string | null }[] = [];
    const logs: string[] = [];
    page.on("request", (request) => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
    page.on("console", (message) => logs.push(message.text()));
    page.on("pageerror", (error) => logs.push(error.message));
    const reader = page.getByRole("region", { name: t.title });
    const file = reader.getByLabel(t.file);
    const data = selectedFile(amiScheduleFixture({ amended: true, annual: false, replacement: true }));
    await file.setInputFiles(data);
    const preview = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.result });
    await expect(field(preview, t.document)).toContainText(t.amended);
    await expect(preview.getByRole("heading")).toBeFocused();
    await expect(file).toHaveValue("");
    await expect(field(preview, t.fields.annualPremium)).toContainText(t.missing);
    await expect(field(preview, t.fields.adjustedPremium)).toContainText(/0\.00/);
    await expect(field(preview, t.fields.homeSumInsured)).toContainText(t.page + " 2");
    await expect(field(preview, t.fields.homeSumInsured)).toContainText("764,321");
    await expect(result).toHaveCount(0);
    const explain = reader.getByRole("button", { name: t.explain });
    const check = reader.getByRole("checkbox", { name: t.check });
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    await expect(result.getByRole("heading", { name: t.result, exact: true })).toBeFocused();
    await expect(preview).toHaveCount(0);
    await expect(page.getByRole("region", { name: messages[locale].houseInsurance.enterPolicy })).toHaveCount(0);
    await expect(result.getByText(t.zeroAmendment, { exact: true })).toBeVisible();
    await expect(result.getByText(t.noAnnual, { exact: false })).toBeVisible();
    await expect(result.getByText(t.exclusions, { exact: true }).locator("..")).toContainText(t.wording);
    await expect(result.getByText(t.replacementNote, { exact: false })).toBeVisible();
    const property = result.getByRole("region", { name: copy.glance });
    await expect(field(property, t.fields.homeSumInsured)).toContainText("764,321");
    await expect(field(property, t.fields.homeSumInsured)).toContainText(copy.policyFact);
    const hazards = result.getByRole("region", { name: copy.hazards });
    await expect(field(hazards, t.fields.naturalHazards)).toContainText("221,000");
    await expect(hazards.getByText(t.hazardsNote, { exact: true }).locator("..")).not.toContainText(t.page);
    await expect(hazards.getByRole("link", { name: copy.nhc })).toHaveAttribute("referrerpolicy", "no-referrer");
    await expect(result).not.toContainText("985,321");
    const excess = result.getByRole("region", { name: copy.excess });
    await expect(field(property, t.fields.standardExcess)).toContainText("650.00");
    await expect(field(excess, t.fields.nonNhiExcess)).toContainText("5,100");
    await expect(field(excess, t.fields.methExcess)).toContainText("2,300");
    const benefits = result.getByRole("region", { name: copy.benefits });
    await expect(field(benefits, t.fields.excessFreeGlass)).toContainText(t.page + " 3");
    await expect(field(benefits, t.fields.excessFreeGlass)).toContainText(copy.selected);
    await expect(field(benefits, t.fields.excessFreeGlass)).toContainText(copy.benefitPurpose.excessFreeGlass);
    await expect(field(benefits, t.fields.heritage)).toContainText(t.values.No ?? "No");
    await expect(field(benefits, t.fields.heritage)).toContainText(copy.unselected);
    await expect(field(benefits, t.fields.matchingFloor)).toContainText(t.benefitUnknown);
    await expect(field(result, t.fields.paymentFrequency)).toContainText(t.values.Monthly ?? "Monthly");

    await reader.getByText(t.details, { exact: true }).click();
    const sum = reader.getByLabel(t.fields.homeSumInsured, { exact: true });
    await sum.fill("invalid");
    await expect(sum).toHaveAttribute("aria-invalid", "true");
    await expect(result).toHaveCount(0);
    await check.check();
    await expect(explain).toBeDisabled();
    await sum.fill("800010");
    await expect(check).not.toBeChecked();
    await check.check();
    await explain.click();
    await expect(field(property, t.fields.homeSumInsured)).toContainText("800,010");
    await expect(field(property, t.fields.homeSumInsured)).toContainText(t.edited);
    await expect(field(property, t.fields.homeSumInsured)).not.toContainText(t.page);
    for (const token of [...privateTokens, data.name]) await expect(reader).not.toContainText(token);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).include("#house-policy-reader").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);

    expect(requests.filter(({ url, method, body }) => {
      const target = new URL(url);
      return target.origin !== new URL(page.url()).origin || !/^\/(?:_next|_openbill)\//.test(target.pathname) || target.search || method !== "GET" || body;
    })).toEqual([]);
    expect(logs).toEqual([]);
    await expect(reader.getByText("Local AMI extraction diagnostics", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => performance.getEntriesByType("measure").some(({ name }) => name.startsWith("OpenBill house PDF:")))).toBe(false);
    expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length])).toEqual([0, 0, 0]);
    expect(await context.cookies()).toEqual([]);
    await expect(page).toHaveURL(path);
    await reader.getByRole("button", { name: t.clear }).click();
    await expect(preview).toHaveCount(0);
    await expect(result).toHaveCount(0);
    await expect(file).toBeFocused();
    await file.setInputFiles(data);
    await expect(preview).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
    await expect(preview).toHaveCount(0);
  });

  test(`${locale}: keyboard review links open the editor and unresolved fields drive the checklist`, async ({ page }) => {
    await page.goto(path);
    const reader = page.getByRole("region", { name: t.title });
    await reader.getByLabel(t.file).setInputFiles(selectedFile(amiScheduleFixture({ conflict: true })));
    const attention = reader.getByRole("region", { name: copy.important });
    const editSum = attention.getByRole("button", { name: `${copy.edit} ${t.fields.homeSumInsured}`, exact: true });
    await expect(editSum.locator("..")).toContainText(t.conflict);
    await expect(editSum.locator("..")).toContainText(t.page + " 2");
    await expect(editSum.locator("..")).toContainText(t.page + " 3");
    const details = reader.getByText(t.details, { exact: true }).locator("..");
    await expect(details).not.toHaveAttribute("open", "");
    await editSum.focus();
    await page.keyboard.press("Enter");
    const entry = reader.getByLabel(t.fields.homeSumInsured, { exact: true });
    await expect(entry).toBeFocused();
    await expect(details).toHaveAttribute("open", "");
    const check = reader.getByRole("checkbox", { name: t.check });
    const explain = reader.getByRole("button", { name: t.explain });
    await check.check();
    await explain.click();
    const result = reader.getByRole("region", { name: t.result });
    const checklist = result.getByRole("region", { name: t.questions });
    await expect(field(result, t.fields.homeSumInsured)).toContainText(copy.needsVerification);
    await expect(checklist).toContainText(t.fields.homeSumInsured);
    await expect(checklist).not.toContainText(copy.annualCheck);
    await expect(result.getByText(t.sumInsuredNote, { exact: true })).toBeVisible();
    await entry.fill("480000");
    await expect(attention.getByRole("button", { name: `${copy.edit} ${t.fields.homeSumInsured}`, exact: true })).toHaveCount(0);
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    await expect(field(result, t.fields.homeSumInsured)).toContainText(t.edited);
    await expect(field(result, t.fields.homeSumInsured)).not.toContainText(t.page);
    await expect(checklist).not.toContainText(t.fields.homeSumInsured);
  });
}

test("shows evidence for previously missed AMI values after confirmation", async ({ page }) => {
  const t = housePolicyPdfCopy.en;
  await page.goto("/insurance/house/");
  const reader = page.getByRole("region", { name: t.title });
  await expect(reader.getByText(t.intro, { exact: true })).toBeVisible();
  await expect(reader.getByText(t.supported, { exact: false })).toBeVisible();
  await reader.getByLabel(t.file).setInputFiles(selectedFile(amiAmendmentWithWrappedFieldsPdf()));
  await reader.getByRole("checkbox", { name: t.check }).check();
  await reader.getByRole("button", { name: t.explain }).click();
  const result = reader.getByRole("region", { name: t.result });
  for (const [key, value, sourcePage] of [
    ["startDate", "1 Jul 2026", 1], ["endDate", "1 Jul 2027", 1], ["amendmentDate", "27 Aug 2026", 1],
    ["propertyType", "Townhouse", 3], ["occupancy", "Owner occupied", 3], ["naturalHazards", "221,000.00", 3],
    ["specialHazardExcess", "9,500.00", 3], ["methExcess", "2,300.00", 3],
    ["excessFreeGlass", "Yes", 5], ["heritage", "No", 5],
  ] as const) {
    const item = field(result, t.fields[key]);
    await expect(item).toContainText(value);
    await expect(item).toContainText(t.page + " " + sourcePage);
  }
  await expect(field(result, t.fields.matchingFloor)).toContainText(t.benefitUnknown);
  await expect(field(result, t.fields.annualPremium)).toContainText(t.missing);
  await expect(result.getByText(t.zeroAmendment, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: messages.en.houseInsurance.enterPolicy, exact: true }).click();
  await expect(result).toHaveCount(0);
  await expect(page.getByRole("region", { name: messages.en.houseInsurance.enterPolicy })).toBeVisible();
  await page.getByRole("button", { name: t.upload, exact: true }).click();
  await expect(reader.getByRole("region", { name: t.review })).toHaveCount(0);
});

for (const locale of ["en", "zh"] as const) {
  test(`${locale}: keeps the four AMI answers and amounts in their own table columns`, async ({ page }) => {
    const t = housePolicyPdfCopy[locale];
    await page.goto(locale === "en" ? "/insurance/house/" : "/zh/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const result = reader.getByRole("region", { name: t.result });
    const file = reader.getByLabel(t.file);
    const explain = reader.getByRole("button", { name: t.explain });
    const check = reader.getByRole("checkbox", { name: t.check });
    await file.setInputFiles(selectedFile(amiFinalExtractionPdf()));
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    for (const [key, value, source] of [
      ["occupancy", "Owner lives in the home", 2],
      ["naturalHazards", `184,250.00 ${t.values["excluding GST"] ?? "excluding GST"}`, 4],
      ["nonNhiExcess", "4,325.00", 4], ["methExcess", "2,675.00", 4], ["specialExcess", "825.00", 4],
    ] as const) {
      const item = field(result, t.fields[key]);
      await expect(item).toContainText(t.values[value] ?? value);
      await expect(item).toContainText(t.page + " " + source);
    }
    await expect(field(result, t.fields.homeSumInsured)).toContainText("764,321.00");
    await expect(field(result, t.fields.excessFreeGlass)).toContainText(t.values.Yes ?? "Yes");

    await file.setInputFiles(selectedFile(amiFinalExtractionPdf(true)));
    await check.check();
    await explain.click();
    for (const key of ["occupancy", "naturalHazards", "nonNhiExcess", "methExcess"] as const) {
      await expect(field(result, t.fields[key])).toContainText(t.unreadable);
    }
    for (const note of ["177,000", "7,100", "1,900"]) await expect(result).not.toContainText(note);
  });

  test(`${locale}: reads the diagnostic-driven AMI layout and leaves blank table values unresolved`, async ({ page }) => {
    const t = housePolicyPdfCopy[locale];
    await page.goto(locale === "en" ? "/insurance/house/" : "/zh/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const result = reader.getByRole("region", { name: t.result });
    const file = reader.getByLabel(t.file);
    const explain = reader.getByRole("button", { name: t.explain });
    const check = reader.getByRole("checkbox", { name: t.check });
    await file.setInputFiles(selectedFile(amiDiagnosticEvidencePdf()));
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    for (const [key, value, pages] of [
      ["startDate", locale === "en" ? "17 Apr 2026" : "2026年4月17日", [1, 2]],
      ["endDate", locale === "en" ? "17 Apr 2027" : "2027年4月17日", [1]],
      ["amendmentDate", locale === "en" ? "2 Oct 2026" : "2026年10月2日", [1]],
      ["occupancy", "Owner lives in the home", [2]], ["naturalHazards", `300,000.00 ${t.values["excluding GST"] ?? "excluding GST"}`, [4]],
      ["nonNhiExcess", "5,000.00", [4]], ["methExcess", "2,500.00", [4]],
      ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]], ["heritage", "No", [4]],
    ] as const) {
      const item = field(result, t.fields[key]);
      await expect(item).toContainText(t.values[value] ?? value);
      for (const sourcePage of pages) await expect(item).toContainText(t.page + " " + sourcePage);
    }
    await expect(field(result, t.fields.homeSumInsured)).toContainText("764,321.00");
    await expect(result.getByText(t.fields.specialExcess, { exact: true })).toHaveCount(0);
    await expect(result.getByText(t.fields.lifestyleFencing, { exact: true })).toHaveCount(0);

    await file.setInputFiles(selectedFile(amiDiagnosticEvidencePdf(true)));
    await check.check();
    await explain.click();
    await expect(field(result, t.fields.naturalHazards)).toContainText(t.unreadable);
    await expect(field(result, t.fields.matchingFloor)).toContainText(t.benefitUnknown);
    await expect(result).not.toContainText("199,000");
  });

  test(`${locale}: resolves the four AMI fields in a headerless table and leaves blank cells editable`, async ({ page }) => {
    const t = housePolicyPdfCopy[locale];
    await page.goto(locale === "en" ? "/insurance/house/" : "/zh/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const result = reader.getByRole("region", { name: t.result });
    const file = reader.getByLabel(t.file);
    const check = reader.getByRole("checkbox", { name: t.check });
    const explain = reader.getByRole("button", { name: t.explain });
    await file.setInputFiles(selectedFile(amiRemainingDiagnosticPdf()));
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    for (const [key, value, pageNumber] of [
      ["occupancy", "You live in the home", 2], ["naturalHazards", "163,500.00", 4],
      ["nonNhiExcess", "4,175.00", 4], ["methExcess", "2,725.00", 4], ["specialExcess", "825.00", 4],
    ] as const) {
      await expect(field(result, t.fields[key])).toContainText(t.values[value] ?? value);
      await expect(field(result, t.fields[key])).toContainText(t.page + " " + pageNumber);
    }

    await file.setInputFiles(selectedFile(amiRemainingDiagnosticPdf(true)));
    const copy = housePolicyExplanationCopy[locale];
    const attention = reader.getByRole("region", { name: copy.important });
    await expect(attention.getByRole("button", { name: `${copy.edit} ${t.fields.naturalHazards}`, exact: true })).toBeVisible();
    await check.check();
    await explain.click();
    for (const key of ["occupancy", "naturalHazards", "nonNhiExcess", "methExcess"] as const) {
      await expect(field(result, t.fields[key])).toContainText(t.unreadable);
    }
    const hazards = result.getByRole("region", { name: copy.hazards });
    await expect(hazards).not.toContainText("300,000");
    await expect(result.getByRole("region", { name: t.questions })).toContainText(t.fields.naturalHazards);
    await reader.getByText(t.details, { exact: true }).click();
    await reader.getByLabel(t.fields.nonNhiExcess, { exact: true }).fill("4550");
    await expect(explain).toBeDisabled();
    await check.check();
    await explain.click();
    await expect(field(result, t.fields.nonNhiExcess)).toContainText(t.edited);
  });

  test(`${locale}: reads multiline values and uses only labelled amounts and YES or NO selections`, async ({ page }) => {
    const t = housePolicyPdfCopy[locale];
    await page.goto(locale === "en" ? "/insurance/house/" : "/zh/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const result = reader.getByRole("region", { name: t.result });
    await reader.getByLabel(t.file).setInputFiles(selectedFile(amiRemainingFieldsPdf()));
    await expect(reader.getByRole("region", { name: t.review })).toBeVisible();
    const explain = reader.getByRole("button", { name: t.explain });
    await expect(explain).toBeDisabled();
    await reader.getByRole("checkbox", { name: t.check }).check();
    await explain.click();
    for (const [key, value, pages] of [
      ["startDate", locale === "en" ? "23 May 2026" : "2026年5月23日", [1, 2]],
      ["amendmentDate", locale === "en" ? "9 Nov 2026" : "2026年11月9日", [1]],
      ["occupancy", "Owner lives in the home", [2]], ["naturalHazards", `300,000.00 ${t.values["excluding GST"] ?? "excluding GST"}`, [4]],
      ["specialHazardExcess", "4,750.00", [4]], ["methExcess", "2,450.00", [4]],
      ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]], ["heritage", t.benefitUnknown, [4]],
      ["nhiExcess", t.unreadable, [4]],
    ] as const) {
      const item = field(result, t.fields[key]);
      await expect(item).toContainText(t.values[value] ?? value);
      for (const sourcePage of pages) await expect(item).toContainText(t.page + " " + sourcePage);
    }
    await expect(result.getByText(t.fields.specialExcess, { exact: true })).toHaveCount(0);
    await expect(result.getByText(t.fields.lifestyleFencing, { exact: true })).toHaveCount(0);

    await reader.getByLabel(t.file).setInputFiles(selectedFile(amiRemainingFieldsPdf(false)));
    await reader.getByRole("checkbox", { name: t.check }).check();
    await explain.click();
    await expect(result.getByRole("region", { name: housePolicyExplanationCopy[locale].benefits })).toContainText(t.noBenefitSelections);
    await expect(result.getByText(t.fields.heritage, { exact: true })).toHaveCount(0);
    await expect(field(result, t.fields.nonNhiExcess)).toContainText(t.missing);
    await reader.getByText(t.details, { exact: true }).click();
    await reader.getByLabel(t.fields.startDate, { exact: true }).fill("2026-05-24");
    await reader.getByLabel(t.fields.amendmentDate, { exact: true }).fill("2026-11-10");
    await reader.getByLabel(t.fields.naturalHazards, { exact: true }).fill("310000");
    await reader.getByLabel(t.fields.nonNhiExcess, { exact: true }).fill("4567");
    await reader.getByLabel(t.fields.methExcess, { exact: true }).fill("2600");
    await reader.getByRole("button", { name: t.addBenefit }).click();
    await reader.getByLabel(t.fields.heritage, { exact: true }).selectOption("No");
    await expect(result).toHaveCount(0);
    await expect(explain).toBeDisabled();
    await reader.getByRole("checkbox", { name: t.check }).check();
    await explain.click();
    for (const key of ["startDate", "amendmentDate", "naturalHazards", "nonNhiExcess", "methExcess", "heritage"] as const) {
      await expect(field(result, t.fields[key])).toContainText(t.edited);
      await expect(field(result, t.fields[key])).not.toContainText(t.page + " ");
    }
  });

  test(`${locale}: reads the acceptance layout and retains every source page through confirmation`, async ({ page }) => {
    const t = housePolicyPdfCopy[locale];
    await page.goto(locale === "en" ? "/insurance/house/" : "/zh/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const preview = reader.getByRole("region", { name: t.review });
    const result = reader.getByRole("region", { name: t.result });
    await reader.getByLabel(t.file).setInputFiles(selectedFile(amiAcceptanceLayoutPdf()));
    await expect(field(preview, t.fields.startDate)).toContainText(t.extracted);
    await expect(result).toHaveCount(0);
    const explain = reader.getByRole("button", { name: t.explain });
    await expect(explain).toBeDisabled();
    await reader.getByRole("checkbox", { name: t.check }).check();
    await explain.click();
    for (const [key, value, pages] of [
      ["startDate", locale === "en" ? "17 Apr 2026" : "2026年4月17日", [1, 2]],
      ["amendmentDate", locale === "en" ? "2 Oct 2026" : "2026年10月2日", [1]],
      ["propertyType", "Townhouse, Terrace House or Duplex", [2]],
      ["occupancy", "Owner lives in the home", [2]], ["naturalHazards", `300,000.00 ${t.values["excluding GST"] ?? "excluding GST"}`, [4]],
      ["specialHazardExcess", "5,000.00", [4]], ["methExcess", "2,500.00", [4]],
      ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]], ["heritage", "No", [4]],
    ] as const) {
      const item = field(result, t.fields[key]);
      await expect(item).toContainText(t.values[value] ?? value);
      await expect(item).toContainText(t.confirmedValue);
      for (const sourcePage of pages) await expect(item).toContainText(t.page + " " + sourcePage);
    }
    await expect(result.getByText(t.fields.lifestyleFencing, { exact: true })).toHaveCount(0);
    await expect(field(result, t.fields.annualPremium)).toContainText(t.missing);
    await expect(result.getByText(t.zeroAmendment, { exact: true })).toBeVisible();
    await reader.getByText(t.details, { exact: true }).click();
    await expect(reader.getByLabel(t.fields.lifestyleFencing, { exact: true })).toHaveCount(0);
  });
}

test("recognises standard and amended six-page schedules after browser text extraction", async ({ page }) => {
  const t = housePolicyPdfCopy.en;
  await page.goto("/insurance/house/");
  const workerRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/_openbill/pdf.worker.mjs") workerRequests.push(request.method());
  });
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const preview = reader.getByRole("region", { name: t.review });
  const result = reader.getByRole("region", { name: t.result });
  for (const amended of [true, false]) {
    await file.setInputFiles(selectedFile(amiSixPageFixture(amended)));
    await expect(field(preview, t.document)).toContainText(amended ? t.amended : t.standard);
    await expect(field(preview, t.issuer)).toContainText(t.page + " 6");
    await expect(field(preview, t.brand)).toContainText(t.page + " 6");
    await expect(field(preview, t.fields.homeSumInsured)).toContainText(t.page + " 3");
    await expect(result).toHaveCount(0);
    const explain = reader.getByRole("button", { name: t.explain });
    await expect(explain).toBeDisabled();
    await reader.getByRole("checkbox", { name: t.check }).check();
    await explain.click();
    if (amended) await expect(result.getByText(t.zeroAmendment, { exact: true })).toBeVisible();
    else await expect(field(result, t.fields.annualPremium)).toContainText("1,876.42");
    for (const token of privateTokens) await expect(reader).not.toContainText(token);
  }
  expect(workerRequests).toContain("GET");
});

test("processes dense schedules, yields to the browser and recovers from the work limit", async ({ page }, info) => {
  const t = housePolicyPdfCopy.en;
  await page.goto("/insurance/house/");
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const preview = reader.getByRole("region", { name: t.review });
  const samples: number[] = [];
  for (const denseTitles of [false, true, false]) {
    const start = performance.now();
    await file.setInputFiles(selectedFile(amiDenseLayoutPdf(denseTitles)));
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    if (denseTitles) {
      await expect(reader.getByRole("alert")).toHaveText(t.errors.complexity, { timeout: 6_000 });
      await expect(preview).toHaveCount(0);
    } else {
      await expect(field(preview, t.fields.homeSumInsured)).toContainText("764,321.00", { timeout: 6_000 });
      await reader.getByRole("checkbox", { name: t.check }).check();
      await reader.getByRole("button", { name: t.explain }).click();
      const result = reader.getByRole("region", { name: t.result });
      await expect(field(result, t.fields.naturalHazards)).toContainText("300,000.00 excluding GST");
      await expect(field(result, t.fields.specialHazardExcess)).toContainText("5,000.00");
      await expect(field(result, t.fields.methExcess)).toContainText("2,500.00");
      await expect(field(result, t.fields.nhiExcess)).toContainText(t.unreadable);
      await expect(field(result, t.fields.excessFreeGlass)).toContainText("Yes");
      await expect(field(result, t.fields.matchingFloor)).toContainText("No");
    }
    samples.push(Math.round(performance.now() - start));
  }
  await info.attach("dense-schedule-run-ms", { body: JSON.stringify(samples), contentType: "application/json" });
});

test("keeps workflow controls responsive during a real PDF worker load and recovers from a worker error", async ({ page, context }, info) => {
  const t = housePolicyPdfCopy.en;
  await page.addInitScript(() => {
    const tasks: number[] = [];
    Object.assign(window, { houseLongTasks: tasks });
    if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
      new PerformanceObserver((list) => tasks.push(...list.getEntries().map(({ duration }) => Math.round(duration))))
        .observe({ type: "longtask" });
    }
  });
  let mode: "hold" | "fail" | "continue" = "hold";
  let release!: () => void;
  let workerRequested = false;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await context.route((url) => /\/turbopack-worker-[^/]+\.js$/.test(url.pathname), async (route) => {
    if (mode === "hold") {
      workerRequested = true;
      await gate;
    }
    if (mode === "fail") await route.abort();
    else await route.continue().catch(() => {});
  });
  try {
    await page.goto("/insurance/house/");
    const reader = page.getByRole("region", { name: t.title });
    const file = reader.getByLabel(t.file);
    const preview = reader.getByRole("region", { name: t.review });
    const manual = page.getByRole("button", { name: messages.en.houseInsurance.enterPolicy, exact: true });
    const manualForm = page.getByRole("region", { name: messages.en.houseInsurance.enterPolicy });
    const upload = page.getByRole("button", { name: t.upload, exact: true });
    await manual.click();
    await expect(manualForm).toBeVisible();
    await upload.click();

    const dense = selectedFile(amiDenseLayoutPdf());
    await file.setInputFiles(dense);
    await expect.poll(() => workerRequested, { timeout: 3_000 }).toBe(true);
    await expect(reader.getByRole("status")).toHaveText(t.loading);
    const switchedAt = performance.now();
    await manual.click({ timeout: 2_000 });
    await expect(manualForm).toBeVisible({ timeout: 2_000 });
    const switchMs = Math.round(performance.now() - switchedAt);
    await expect(preview).toHaveCount(0);
    mode = "continue";
    release();
    await expect.poll(() => page.workers().filter((worker) => /turbopack-worker|pdf\.worker\.mjs/.test(worker.url())).length).toBe(0);

    await upload.click();
    mode = "fail";
    await file.setInputFiles(dense);
    await expect(reader.getByRole("alert")).toHaveText(t.errors.invalid, { timeout: 4_000 });
    await expect(preview).toHaveCount(0);

    mode = "continue";
    const started = await page.evaluate(() => {
      (window as unknown as { houseLongTasks: number[] }).houseLongTasks.length = 0;
      return performance.now();
    });
    await file.setInputFiles(dense);
    await expect(field(preview, t.fields.homeSumInsured)).toContainText("764,321.00", { timeout: 6_000 });
    await expect.poll(() => page.workers().filter((worker) => /turbopack-worker|pdf\.worker\.mjs/.test(worker.url())).length).toBe(0);
    const metrics = await page.evaluate((start) => ({
      uploadMs: Math.round(performance.now() - start),
      longTasksMs: (window as unknown as { houseLongTasks: number[] }).houseLongTasks,
    }), started);
    await info.attach("worker-interaction-timing", { body: JSON.stringify({ switchMs, ...metrics }), contentType: "application/json" });
  } finally {
    release();
  }
});

type WorkerProbe = { hold: boolean; started: number; active: number; parsing: number; stopped: number };
type WorkerProbeWindow = Window & { houseWorkerProbe: WorkerProbe };

test("cancels, replaces, times out and retries without leaving workers active", async ({ page }) => {
  const t = housePolicyPdfCopy.en;
  await page.addInitScript(() => {
    const probe: WorkerProbe = { hold: true, started: 0, active: 0, parsing: 0, stopped: 0 };
    (window as unknown as WorkerProbeWindow).houseWorkerProbe = probe;
    const BrowserWorker = window.Worker;
    window.Worker = class extends BrowserWorker {
      private readonly analysis: boolean;
      private live = true;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.analysis = options?.name === "openbill-house-policy";
        probe.started++;
        probe.active++;
        if (this.analysis) probe.parsing++;
      }
      postMessage(message: unknown, transfer?: Transferable[] | StructuredSerializeOptions) {
        if (this.analysis && probe.hold) return;
        Reflect.apply(BrowserWorker.prototype.postMessage, this, transfer === undefined ? [message] : [message, transfer]);
      }
      terminate() {
        if (this.live) {
          this.live = false;
          probe.active--;
          probe.stopped++;
        }
        super.terminate();
      }
    };
  });
  await page.clock.install();
  await page.goto("/insurance/house/");
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const preview = reader.getByRole("region", { name: t.review });
  const config = () => page.evaluate(() => (window as unknown as WorkerProbeWindow).houseWorkerProbe);
  const upload = () => file.setInputFiles(selectedFile(amiDenseLayoutPdf()));

  await upload();
  await expect.poll(config).toMatchObject({ parsing: 1, active: 1 });
  await expect(reader.getByRole("status")).toHaveText(t.loading);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  await reader.getByRole("button", { name: t.cancel }).click();
  await expect(reader.getByRole("status")).toHaveText(t.cancelled);
  await expect(file).toBeFocused();
  await expect(preview).toHaveCount(0);
  await expect.poll(config).toMatchObject({ active: 0 });

  await upload();
  await expect.poll(config).toMatchObject({ parsing: 2, active: 1 });
  await page.clock.fastForward(10_000);
  await expect(reader.getByRole("alert")).toHaveText(t.errors.timeout);
  await expect.poll(config).toMatchObject({ active: 0 });

  await upload();
  await expect.poll(config).toMatchObject({ parsing: 3, active: 1 });
  await page.evaluate(() => { (window as unknown as WorkerProbeWindow).houseWorkerProbe.hold = false; });
  await file.setInputFiles(selectedFile(amiSixPageFixture(false)));
  await expect(field(preview, t.document)).toContainText(t.standard);
  const counts = await config();
  expect(counts).toMatchObject({ active: 0, parsing: 4 });
  expect(counts.started).toBe(counts.stopped);
});

test("unfamiliar documents and non-text pages fall back to manual review, and conflicting values stay unresolved", async ({ page }) => {
  const t = housePolicyPdfCopy.en;
  await page.goto("/insurance/house/");
  const reader = page.getByRole("region", { name: t.title });
  const file = reader.getByLabel(t.file);
  const preview = reader.getByRole("region", { name: t.review });
  const result = reader.getByRole("region", { name: t.result });
  for (const [buffer, reason] of [
    [amiScheduleFixture({ unsupported: "renewal" }), t.errors["unsupported-document"]],
    [amiScheduleFixture({ unsupported: "contents" }), t.errors["unsupported-category"]],
    [amiScheduleFixture({ unsupported: "car" }), t.errors["unsupported-category"]],
    [amiScheduleFixture({ unsupported: "travel" }), t.errors["unsupported-category"]],
    [amiScheduleFixture({ unsupported: "wording" }), t.errors["unsupported-document"]],
    [amiScheduleFixture({ unsupported: "other brand" }), t.errors.unsupported],
    [amiScheduleFixture({ unsupported: "ambiguous" }), t.errors["ambiguous-document"]],
    [amiImageOnlyFixture(), t.errors.image],
    [Buffer.from("fictional invalid PDF"), t.errors.invalid],
  ] as const) {
    await file.setInputFiles(selectedFile(buffer));
    await expect(reader.getByRole("alert")).toHaveText(reason);
    await expect(preview).toHaveCount(0);
    await expect(result).toHaveCount(0);
    for (const token of privateTokens) await expect(reader.getByRole("alert")).not.toContainText(token);
  }
  await reader.getByRole("button", { name: t.manual }).click();
  await expect(page.getByRole("region", { name: messages.en.houseInsurance.enterPolicy })).toBeVisible();
  await page.getByRole("button", { name: t.upload, exact: true }).click();
  await file.setInputFiles(selectedFile(amiScheduleFixture({ conflict: true, layout: "stacked" })));
  const sum = field(preview, t.fields.homeSumInsured);
  await expect(sum).toContainText(t.conflict);
  await expect(sum).toContainText(t.page + " 2");
  await expect(sum).toContainText(t.page + " 3");
  await file.setInputFiles(selectedFile(amiScheduleFixture({ badPeriod: true, layout: "inline" })));
  await expect(reader.getByRole("alert")).toHaveText(t.periodInvalid);
  await reader.getByRole("checkbox", { name: t.check }).check();
  await expect(reader.getByRole("button", { name: t.explain })).toBeDisabled();
  await page.goto("/");
  await page.goBack();
  await expect(preview).toHaveCount(0);
  await expect(result).toHaveCount(0);
});
