import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { calculateLocalBase, type LocalScope } from "../../tools/electricity/contact-local.ts";
import { loadRetailerCsv } from "../../tools/electricity/retailer-csv-local.ts";

const expectationsPath = ".local-data/task010-7-expected.json";
type Scenario = { brand: "mercury" | "globug"; plan: string; category: string; total: number; allocation: Record<string, string>; fixed: number; usage: Record<string, number>; levy: number | null; gst: number; subtotal: number; expected: number };
const scenarios = (): Scenario[] => JSON.parse(readFileSync(expectationsPath, "utf8")).cases;
const period = { start: "2026-11-25", end: "2026-12-24", promotions: "exclude" as const };

test.describe("private Mercury and GLOBUG snapshots", () => {
  test.skip(!existsSync(expectationsPath), "Requires ignored independent expectations and private CSV files");

  test("checks 84 independent totals and all charge lines", async () => {
    const sources = { mercury: await loadRetailerCsv("TRUS"), globug: await loadRetailerCsv("GBUG") };
    expect(sources.mercury.records).toBe(52151);
    expect(sources.globug.snapshot.filestatus).toBe("R");
    const comparisons = scenarios();
    expect(comparisons).toHaveLength(84);
    for (const row of comparisons) {
      const { retailer, group } = sources[row.brand];
      const plan = group.plans.find((plan) => plan.planid === row.plan)!;
      const scope: LocalScope = { network: "UNET", nsp: "ALB0331UNET", category: row.category, lowFixed: row.category === "WRHLU" ? "Y" : "N", registers: [["UN", 24]], customer: "existing", prepaidMeter: true, measuredReads: true, communicatingSmartMeter: true, confirmedPlan: plan.planid };
      const allocation = Object.fromEntries(Object.entries(row.allocation).map(([id, kwh]) => [id.toUpperCase(), kwh]));
      const result = calculateLocalBase(retailer, group, plan, scope, { ...period, kwh: String(row.total), allocation });
      const label = `${row.brand} ${row.plan} ${row.total} invented kWh`;
      expect(result.status, label).toBe("Local electricity base cost");
      if (result.status !== "Local electricity base cost") throw Error(result.reason);
      const { charges } = result;
      const compareLines = charges.usageLines.map((line) => Number(line.cents)).sort((a, b) => a - b).join() === Object.values(row.usage).sort((a, b) => a - b).join();
      expect(compareLines && Number(charges.fixed) === row.fixed && Number(charges.gstCents) === row.gst &&
        Number(charges.subtotalCents) === row.subtotal && Number(charges.totalCents) === row.expected &&
        (charges.adjustmentLines[0] ? Number(charges.adjustmentLines[0].cents) : null) === row.levy, label).toBe(true);
    }
  });

  test("compares a chosen Mercury flat variant and blocks unconfirmed or date-incompatible profiles", async ({ page }) => {
    await page.goto("/pricing-lab/");
    await page.getByLabel("Supplier").selectOption("mercury");
    await page.getByRole("button", { name: "Update plans" }).click();
    await expect(page.getByText(/Select and confirm an existing Mercury plan variant/).first()).toBeVisible();
    await page.getByLabel("Plan variant").selectOption("TRUS-EAKN-A1S-DS0-A1");
    await page.getByLabel("Assume the selected plan is already on the account").check();
    await page.getByLabel("Assume measured consumption and no estimated reads").check();
    await page.getByLabel("Show Contact Basic alongside a compatible Mercury flat-rate plan").check();
    await page.getByLabel("Monthly usage (kWh)").fill("200");
    await page.getByRole("button", { name: "Compare plans" }).click();
    const flat = page.getByRole("article", { name: /TRUS-EAKN-A1S-DS0-A1/ });
    const expected = scenarios().find((row) => row.plan === "TRUS-EAKN-A1S-DS0-A1" && row.total === 200)!.expected;
    expect(Number(await flat.locator("[data-cost]").getAttribute("data-cost")) === expected).toBe(true);
    await expect(page.getByRole("article", { name: "Contact Energy · Basic" }).locator("[data-cost]")).toHaveCount(1);
    await page.getByLabel("Billing window start").fill("2026-01-01");
    await page.getByRole("button", { name: "Compare plans" }).click();
    await expect(flat).toContainText("Rate dates are unresolved or change within the period");
  });

  test("requires a communicating meter and explicit Mercury time-of-use allocations", async ({ page }) => {
    await page.goto("/pricing-lab/");
    await page.getByLabel("Supplier").selectOption("mercury");
    await page.getByRole("button", { name: "Update plans" }).click();
    await page.getByLabel("Plan variant").selectOption("TRUS-EAKN-G1S-DS0-A1");
    await page.getByLabel("Assume the selected plan is already on the account").check();
    await page.getByLabel("Assume measured consumption and no estimated reads").check();
    await page.getByLabel("Monthly usage (kWh)").fill("200");
    await page.getByRole("button", { name: "Compare plans" }).click();
    const card = page.getByRole("article", { name: /TRUS-EAKN-G1S-DS0-A1/ });
    await expect(card).toContainText("Eligible communicating smart meter required");
    await page.getByLabel("Assume an eligible communicating smart meter").check();
    await page.getByRole("button", { name: "Compare plans" }).click();
    await expect(card).toContainText("allocations must add up");
    for (const input of await page.locator("input[data-start]").all()) await input.fill("0");
    await page.locator('input[data-start="0"]').fill("100");
    await page.locator('input[data-start="420"]').fill("100");
    await page.getByRole("button", { name: "Compare plans" }).click();
    const expected = scenarios().find((row) => row.plan === "TRUS-EAKN-G1S-DS0-A1" && row.total === 200)!.expected;
    expect(Number(await card.locator("[data-cost]").getAttribute("data-cost")) === expected).toBe(true);
  });

  test("calculates GLOBUG only for an existing prepaid profile", async ({ page }) => {
    await page.goto("/pricing-lab/");
    await page.getByLabel("Supplier").selectOption("globug");
    await page.getByRole("button", { name: "Update plans" }).click();
    await expect(page.getByRole("article", { name: /GBUG-S/ })).toContainText("new applications are paused");
    await page.getByLabel("Assume the selected plan is already on the account").check();
    await page.getByLabel("Monthly usage (kWh)").fill("200");
    await page.getByRole("button", { name: "Compare plans" }).click();
    await expect(page.getByRole("article", { name: /GBUG-S/ })).toContainText("prepay meter required");
    await page.getByLabel("Assume an existing prepaid account with a prepay meter").check();
    await page.getByRole("button", { name: "Compare plans" }).click();
    const card = page.getByRole("article", { name: /GBUG-S/ });
    const expected = scenarios().find((row) => row.plan === "GBUG-S" && row.total === 200)!.expected;
    expect(Number(await card.locator("[data-cost]").getAttribute("data-cost")) === expected).toBe(true);
    await expect(card.getByRole("row", { name: "Electricity Authority levy" })).toHaveCount(0);
  });
});
