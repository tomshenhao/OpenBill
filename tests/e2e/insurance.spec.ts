import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { insuranceModules, insuranceRoutes, insuranceSources } from "../../src/config/insurance";
import { languageTags, messages } from "../../src/i18n";

async function checkLayout(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations).toEqual([]);
}

for (const locale of ["en", "zh"] as const) {
  const alternate = locale === "en" ? "zh" : "en";
  const copy = messages[locale];
  const t = copy.insurance;
  const home = locale === "en" ? "/" : "/zh/";

  test(`${locale}: insurance directory links to the six guides`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    expect((await page.goto(insuranceRoutes[locale]))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
    await expect(page.locator("html")).toHaveAttribute("lang", languageTags[locale]);
    const main = page.getByRole("main");
    await expect(main.getByText(t.directoryNote, { exact: true })).toBeVisible();
    await expect(main.getByRole("region", { name: t.knowledge.explore }).getByRole("link")).toHaveCount(6);
    for (const guide of insuranceModules) {
      const link = main.getByRole("link", { name: t.modules[guide.id].title, exact: true });
      await expect(link).toHaveAttribute("href", guide.route[locale]);
      await expect(link).toHaveAccessibleDescription(t.modules[guide.id].summary);
    }
    const reader = main.getByRole("region", { name: t.knowledge.reader.title });
    await expect(reader.getByRole("link", { name: t.knowledge.reader.open })).toHaveAttribute("href", insuranceModules[0].route[locale] + "#house-policy-reader");
    await expect(reader.locator("button, input")).toHaveCount(0);
    await expect(main.locator('form, input[type="file"], textarea')).toHaveCount(0);
    await expect(main.getByRole("region", { name: t.knowledge.glossary.title }).locator("dt")).toHaveCount(21);
    await checkLayout(page);
    const language = page.getByRole("banner").getByRole("link", { name: copy.otherLanguage });
    await language.click();
    await expect(page).toHaveURL(insuranceRoutes[alternate]);
    await page.goto(insuranceRoutes[locale]);
    await page.getByRole("banner").getByRole("link", { name: copy.home, exact: true }).click();
    await expect(page).toHaveURL(home);
    await page.goto(insuranceRoutes[locale]);
    await page.getByRole("banner").getByRole("link", { name: "OpenBill", exact: true }).click();
    await expect(page).toHaveURL(home);
  });

  test(`${locale}: compact provider rows expand and filter locally`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(insuranceRoutes[locale]);
    const { providers: labels } = t.knowledge;
    const directory = page.getByRole("region", { name: labels.title });
    const headings = directory.getByRole("heading", { level: 3 });
    await expect(headings).toHaveText([
      "AA Insurance", "AIA New Zealand", "AMI Insurance", "Chubb Life", "Cover-More", "Fidelity Life", "nib", "NZI",
      "Partners Life", "Southern Cross Health Insurance", "Southern Cross Travel Insurance", "State Insurance",
      "Tower Insurance", "Vero",
    ]);
    const row = (brand: string) => directory.getByRole("listitem").filter({
      has: page.getByRole("heading", { level: 3, name: brand, exact: true }),
    });
    const aa = row("AA Insurance");
    const nameBox = await aa.getByRole("heading", { level: 3 }).boundingBox();
    const websiteBox = await aa.getByRole("link", { name: labels.website }).boundingBox();
    expect(nameBox).not.toBeNull();
    expect(websiteBox).not.toBeNull();
    if (isMobile) {
      expect(websiteBox!.y).toBeGreaterThan(nameBox!.y + nameBox!.height);
    } else {
      const nameCentre = nameBox!.y + nameBox!.height / 2;
      expect(nameCentre).toBeGreaterThan(websiteBox!.y);
      expect(nameCentre).toBeLessThan(websiteBox!.y + websiteBox!.height);
    }

    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const search = directory.getByRole("searchbox", { name: labels.name });
    const category = directory.getByLabel(labels.category);
    await search.fill("  STATE  ");
    await expect(headings).toHaveText(["State Insurance"]);
    const state = row("State Insurance");
    const details = state.getByRole("button", { name: `${labels.details} State Insurance` });
    await expect(details).toHaveAttribute("aria-expanded", "false");
    await expect(state.getByText("IAG New Zealand Limited", { exact: true })).toBeHidden();
    await expect(state.getByRole("link", { name: labels.website })).toHaveAttribute("href", "https://www.state.co.nz/");
    await details.focus();
    await page.keyboard.press("Enter");
    await expect(details).toHaveAttribute("aria-expanded", "true");
    await expect(state.getByText("IAG New Zealand Limited", { exact: true })).toBeVisible();
    await expect(state.getByText("Zurich Australian Insurance Limited", { exact: true })).toBeVisible();
    await expect(state.getByText("Cover-More (NZ) Ltd", { exact: true })).toBeVisible();
    await expect(state.getByRole("heading", { level: 4, name: t.modules.travel.title })).toBeVisible();
    await expect(state.getByRole("link", { name: labels.productAndInsurer })).toHaveAttribute("href", "https://www.state.co.nz/travel-insurance");
    await expect(state.getByRole("link", { name: labels.register })).toHaveAttribute("href", insuranceSources.rbnz);
    await expect(state.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    await checkLayout(page);
    await details.click();
    await expect(details).toHaveAttribute("aria-expanded", "false");
    await expect(state.getByText("Cover-More (NZ) Ltd", { exact: true })).toBeHidden();

    await search.fill("Zurich");
    await category.selectOption("travel");
    await expect(headings).toHaveText(["AMI Insurance", "Cover-More", "State Insurance"]);
    await category.selectOption("health");
    await expect(directory.getByRole("status")).toHaveText(labels.empty);
    await search.fill("");
    await expect(headings).toHaveText(["AIA New Zealand", "nib", "Partners Life", "Southern Cross Health Insurance"]);
    const southernCross = row("Southern Cross Health Insurance");
    await southernCross.getByRole("button", { name: `${labels.details} Southern Cross Health Insurance` }).click();
    await expect(southernCross.getByText("Southern Cross Medical Care Society", { exact: true })).toBeVisible();
    await expect(southernCross.getByText(labels.distributionLabel, { exact: false })).toHaveCount(0);
    expect(requests).toEqual([]);
    await expect(page).toHaveURL(insuranceRoutes[locale]);
  });

  for (const guide of insuranceModules) {
    // House now has its own interactive test suite.
    if (guide.id === "house") continue;
    test(`${locale}: ${guide.id} has its own guidance, sources and navigation`, async ({ page, isMobile }) => {
      if (isMobile) await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(insuranceRoutes[locale]);
      const card = page.getByRole("main").getByRole("link", { name: t.modules[guide.id].title, exact: true });
      await card.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(guide.route[locale]);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.modules[guide.id].title);
      await expect(page).toHaveTitle(`${t.modules[guide.id].title} | OpenBill`);
      const main = page.getByRole("main");
      for (const heading of [t.coverHeading, t.termsHeading, t.reviewHeading]) {
        await expect(main.getByRole("region", { name: heading }).getByRole("listitem").first()).toBeVisible();
      }
      for (const heading of [t.knowledge.exclusions, t.knowledge.cost, t.knowledge.glossary.title]) {
        await expect(main.getByRole("region", { name: heading })).toBeVisible();
      }
      await expect(main.getByRole("region", { name: t.plannedHeading })).toContainText(t.modules[guide.id].planned);
      const sources = main.getByRole("region", { name: t.sourcesHeading });
      await expect(sources.getByRole("link")).toHaveCount(guide.sources.length);
      for (const source of guide.sources) {
        const link = sources.getByRole("link", { name: t.sources[source], exact: true });
        await expect(link).toHaveAttribute("href", insuranceSources[source]);
        await expect(link).toHaveAttribute("rel", "noreferrer");
      }
      const hasPdfReader = guide.id === "contents" || guide.id === "travel" || guide.id === "car";
      await expect(page.locator('input[type="file"]')).toHaveCount(hasPdfReader ? 1 : 0);
      await expect(page.locator('form, input:not([type="file"]), select, textarea')).toHaveCount(0);
      await checkLayout(page);
      const header = page.getByRole("banner");
      await expect(header.getByRole("link", { name: "OpenBill" })).toHaveAttribute("href", home);
      await expect(header.getByRole("link", { name: copy.home, exact: true })).toHaveAttribute("href", home);
      const language = header.getByRole("link", { name: copy.otherLanguage });
      await expect(language).toHaveAttribute("hreflang", languageTags[alternate]);
      await language.click();
      await expect(page).toHaveURL(guide.route[alternate]);
      await expect(page.locator("html")).toHaveAttribute("lang", languageTags[alternate]);
      await page.getByRole("main").getByRole("link", { name: messages[alternate].insurance.back }).click();
      await expect(page).toHaveURL(insuranceRoutes[alternate]);
    });
  }
}
