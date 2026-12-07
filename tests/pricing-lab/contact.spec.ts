import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { contactSnapshotPath } from "../../tools/electricity/pricing-lab-model.ts";

const expectedPath = ".local-data/contact-0105-expected.json";
type ExpectedScope = { name: string; id: string; category: string; checks: { total: number; expected: number }[] };
const expectedScopes = (): ExpectedScope[] => JSON.parse(readFileSync(expectedPath, "utf8")).expected;

test("refuses non-loopback authority, cross-origin form submission and raw snapshot routes", async ({ request }) => {
  expect((await request.get("/pricing-lab/", { headers: { Host: "unexpected.example:3116" } })).status()).toBe(403);
  expect((await request.get("/pricing-lab/", { headers: { "Sec-Fetch-Site": "cross-site" } })).status()).toBe(403);
  expect((await request.post("/pricing-lab/", { headers: { Origin: "http://unexpected.example" }, form: { supplier: "contact" } })).status()).toBe(403);
  expect((await request.get(`/${contactSnapshotPath}`)).status()).toBe(404);
  expect((await request.get("/api/pricing-lab/")).status()).toBe(404);
});

test.describe("local Contact file and independent Task 010.5 expectations", () => {
  test.skip(!existsSync(contactSnapshotPath) || !existsSync(expectedPath), "Needs the ignored Task 010.5 source and independent expectation file");

  test("rechecks all 40 original independently computed cases", () => {
    const output = execFileSync(process.execPath, ["tools/electricity/contact-local-pilot.ts", contactSnapshotPath], { encoding: "utf8" });
    const rows = output.trim().split(/\r?\n/).slice(1).map((line) => JSON.parse(line));
    const expected = expectedScopes();
    expect(expected).toHaveLength(10);
    let matches = 0;
    for (const scope of expected) {
      const row = rows.find((row) => row.plan === scope.id && row.category === scope.category);
      for (const check of scope.checks) {
        const actual = row?.rows?.find((result: { total: number }) => result.total === check.total)?.cents;
        expect(actual === check.expected, `${scope.name} ${scope.category} at ${check.total} invented kWh`).toBe(true);
        matches++;
      }
    }
    expect(matches).toBe(40);
  });

  test("manually enters usage and one shared schedule and checks the resulting costs", async ({ page, baseURL }) => {
    let externalRequest = false;
    page.on("request", (request) => { if (!request.url().startsWith(`${baseURL}/`)) externalRequest = true; });
    await page.goto("/pricing-lab/");
    await expect(page.getByLabel("Supplier")).toHaveValue("contact");
    await expect(page.getByLabel("Region")).toHaveValue("northShore");
    await page.getByLabel("Monthly usage (kWh)").fill("200");
    await page.getByLabel("Assume an eligible communicating smart meter").check();
    await page.getByRole("button", { name: "Update plans" }).click();
    await page.getByRole("button", { name: "Compare plans" }).click();
    await expect(page.getByRole("article", { name: "Good Charge", exact: true })).toContainText("allocations must add up");
    for (const input of await page.locator("input[data-start]").all()) await input.fill("0");
    await page.locator('input[data-days*="TUE"][data-start="420"]').fill("160");
    await page.locator('input[data-days*="MON"][data-start="1260"]').fill("40");
    await page.getByRole("button", { name: "Compare plans" }).click();
    for (const name of ["Basic", "Good Charge", "Good Nights (Mon-Fri)"]) {
      const expected = expectedScopes().find((scope) => scope.name === name && scope.category === "WRHSU")?.checks[0];
      const card = page.getByRole("article", { name, exact: true });
      await expect(card.locator("[data-cost]")).toHaveCount(1);
      expect(Number(await card.locator("[data-cost]").getAttribute("data-cost")) === expected?.expected, `${name} matches independent arithmetic`).toBe(true);
    }
    const weekend = page.getByRole("article", { name: "Good Weekends", exact: true });
    await expect(weekend.getByRole("row", { name: /Free Saturday/ })).toContainText("0 kWh");
    await expect(page.getByRole("article", { name: "Broadband Bundle", exact: true })).toContainText("Bundle eligibility unresolved");
    await expect(page.getByRole("article", { name: "Basic", exact: true })).toContainText("Electricity Authority levy");
    expect(externalRequest).toBe(false);
    expect(page.url()).toBe(`${baseURL}/pricing-lab/`);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, ""]);
    await page.getByLabel("User category").selectOption("Y");
    await page.getByRole("button", { name: "Update plans" }).click();
    await expect(page.getByLabel("Network pricing category")).toHaveValue("WRHLU");
    await expect(page.locator('input[data-days*="MON"][data-start="1260"]')).toHaveValue("");
  });

  test("opens the working example in the bilingual interface", async ({ page }) => {
    await page.goto("/zh/pricing-lab/");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans-NZ");
    await page.getByRole("button", { name: "载入 200 千瓦时示例" }).click();
    await expect(page.locator("[data-cost]")).toHaveCount(4);
    await expect(page.getByRole("article", { name: "Broadband Bundle" })).toContainText("宽带组合资格尚未确认");
  });
});
