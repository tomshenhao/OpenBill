import { createHash } from "node:crypto";
import { calculateLocalBase, localBandAt, readContactSnapshot, selectLocalBase, type LocalScope } from "./contact-local.ts";
import { readLocalPricingSource } from "./local-pricing-source.ts";

// A fixed diagnostic exercise with invented usage, no filesystem writes and no network access.
async function run() {
  const bytes = await readLocalPricingSource(process.argv[2] ?? "");
  const { snapshot, retailer, group } = readContactSnapshot(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const planCount = retailer.customergroups.reduce((sum, customer) => sum + customer.plans.length, 0);
  const tariffCount = retailer.customergroups.flatMap((customer) => customer.plans).reduce((sum, plan) => sum + plan.tariffs.length, 0);
  console.log(JSON.stringify({ sha256: createHash("sha256").update(bytes).digest("hex"), run: snapshot.rundatetime, groups: retailer.customergroups.length,
    plans: planCount, tariffs: tariffCount, regions: retailer.tariffregions.length, types: retailer.tarifftypes.length, schedules: retailer.schedules.length,
    residentialPlans: group.plans.length, residentialTariffs: group.plans.reduce((sum, plan) => sum + plan.tariffs.length, 0) }));

  const scopes = [
    { category: "WRHSU", lowFixed: "N" }, { category: "WRHLU", lowFixed: "Y" },
    { category: "WRNSU", lowFixed: "N" }, { category: "WRNLU", lowFixed: "Y" },
  ] as const;
  const usageCases = [[200, 160, 40], [500, 400, 100], [800, 650, 150], [1200, 1050, 150]];
  const paidExample = new Date("2026-11-10T00:00:00Z"); // Tue 13:00 NZDT
  const bandExamples = [new Date("2026-11-09T09:00:00Z"), new Date("2026-11-14T00:00:00Z")]; // Mon 22:00 and Sat 13:00 NZDT
  const period = { start: "2026-11-05", end: "2026-12-04", promotions: "exclude" as const };
  for (const plan of group.plans) {
    for (const { category, lowFixed } of scopes) {
      if (plan.lowfixedcharge !== lowFixed) continue;
      const scope: LocalScope = { network: "UNET", category, nsp: "ALB0331UNET", lowFixed,
        registers: [["UN", 24]], communicatingSmartMeter: category.startsWith("WRH"), broadband: false, customer: "new" };
      const selection = selectLocalBase(retailer, group, plan, scope);
      if (selection.status === "Not calculable") {
        console.log(JSON.stringify({ plan: plan.planid, category, ...selection }));
        continue;
      }
      const { bands } = selection;
      const paidBand = localBandAt(bands, paidExample);
      const alternate = bandExamples.map((timestamp) => localBandAt(bands, timestamp)).find((band) => band && band !== paidBand);
      const rows = usageCases.map(([total, paid, less]) => {
        const allocation = bands.length === 2 && paidBand && alternate ? { [paidBand]: String(paid), [alternate]: String(less) } : undefined;
        const result = calculateLocalBase(retailer, group, plan, scope, { ...period, kwh: String(total), allocation });
        return result.status === "Not calculable" ? { total, ...result } : { total, cents: Number(result.charges.totalCents) };
      });
      console.log(JSON.stringify({ plan: plan.planid, category, promotionsExcluded: selection.promotions,
        dailyNzd: selection.fixedNzd, levyNzd: selection.levyNzd, bandRates: Object.fromEntries(bands.map((b) => [b.id, b.nzd])), paidBand, alternate, rows }));
    }
  }
}

if (process.env.NODE_ENV === "production") {
  console.error("The Contact pilot is for local development.");
  process.exitCode = 1;
} else {
  run().catch(() => { console.error("Local Contact validation failed. Check the ignored input path and snapshot format."); process.exitCode = 1; });
}
