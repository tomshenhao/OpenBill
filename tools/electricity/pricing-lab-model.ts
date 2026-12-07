import { calculateLocalBase, localBandBoundaries, localBandForWallTime, localWeekdays, planHasLocalNetwork, readContactSnapshot, selectLocalBase, type LocalScope } from "./contact-local.ts";
import { kwhInput, kwhToMilli } from "../../src/domain/electricity/bill.ts";
import { readLocalPricingSource } from "./local-pricing-source.ts";
import { loadRetailerCsv } from "./retailer-csv-local.ts";

export const contactSnapshotPath = ".local-data/incoming/eiep14a_inmarket_20261105.json";
export const pricingSuppliers = {
  contact: { name: "Contact Energy", load: async () => readContactSnapshot(new TextDecoder("utf-8", { fatal: true }).decode(await readLocalPricingSource(contactSnapshotPath))) },
  mercury: { name: "Mercury", load: () => loadRetailerCsv("TRUS") },
  globug: { name: "GLOBUG", load: () => loadRetailerCsv("GBUG") },
};
export type PricingSupplier = keyof typeof pricingSuppliers;
export const isPricingSupplier = (id: string | null): id is PricingSupplier => id !== null && Object.hasOwn(pricingSuppliers, id);
export const pricingRegions = { northShore: { network: "UNET", nsp: "ALB0331UNET", categories: { N: ["WRHSU", "WRNSU"], Y: ["WRHLU", "WRNLU"] } } } as const;
export const loadPricingSource = pricingSuppliers.contact.load;
type Source = Awaited<ReturnType<typeof loadPricingSource>>;
type Selected = Extract<ReturnType<typeof selectLocalBase>, { status: "Local base rates" }>;
type Weekday = typeof localWeekdays[number];
type Window = { id: string; days: Weekday[]; start: number; end: number; bands: (string | undefined)[] };

function comparisonWindows(selections: (Selected | undefined)[]) {
  const bands = selections.flatMap((selection) => selection?.bands ?? []);
  if (bands.every((band) => !band.schedules.length)) return [];
  const marks = localBandBoundaries(bands);
  const windows = new Map<string, Window>();
  for (const day of localWeekdays) {
    for (let i = 1; i < marks.length; i++) {
      const start = marks[i - 1], end = marks[i];
      const bandIds = selections.map((selection) => selection && localBandForWallTime(selection.bands, day, start));
      const key = JSON.stringify([start, end, bandIds]);
      const previous = windows.get(key);
      if (previous) previous.days.push(day);
      else windows.set(key, { id: `w${windows.size}`, start, end, days: [day], bands: bandIds });
    }
  }
  return [...windows.values()];
}

const decimalKwh = (milli: bigint) => `${milli / 1000n}.${String(milli % 1000n).padStart(3, "0")}`;

export function compareLocalPrices(source: Source, input: URLSearchParams, supplier: PricingSupplier = "contact", contact?: Source) {
  const action = input.get("action");
  const example = supplier === "contact" && action === "example";
  const lowFixed = !example && input.get("user") === "Y" ? "Y" : "N";
  const { network, nsp, categories } = pricingRegions.northShore;
  const availableCategories: readonly string[] = supplier === "contact" ? categories[lowFixed] : [categories[lowFixed][0]];
  const requested = input.get("category") ?? "";
  const adjusted = !!requested && !availableCategories.includes(requested);
  const category = !example && availableCategories.includes(requested) ? requested : availableCategories[0];
  const smart = example || input.get("smart") === "yes";
  const broadband = !example && input.get("broadband") === "yes";
  const kwh = example ? "200" : (input.get("kwh") ?? "").slice(0, 16);
  const existing = input.get("existing") === "yes";
  const measured = input.get("measured") === "yes";
  const prepaid = input.get("prepaid") === "yes";
  const compareContact = supplier === "mercury" && input.get("compare-contact") === "yes";
  const confirmedPlan = (input.get("plan") ?? "").slice(0, 32);
  const scope: LocalScope = { network, nsp, category, lowFixed, registers: [["UN", 24]], communicatingSmartMeter: smart, broadband,
    customer: supplier !== "contact" && existing ? "existing" : "new", measuredReads: measured, prepaidMeter: prepaid, confirmedPlan };
  const startDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(source.snapshot.rundatetime!));
  const requestedDate = input.get("start") ?? "";
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? new Date(`${requestedDate}T00:00:00Z`) : null;
  const start = !example && parsedDate && Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === requestedDate &&
    requestedDate >= "2000-01-01" && requestedDate <= startDay ? requestedDate : startDay;
  const endDate = new Date(`${start}T00:00:00Z`);
  endDate.setUTCDate(endDate.getUTCDate() + 29);
  const end = endDate.toISOString().slice(0, 10);
  const period = { start, end };
  const plans = source.group.plans.filter((plan) => plan.lowfixedcharge === lowFixed && (supplier === "contact" || planHasLocalNetwork(source.retailer, plan, scope)));
  const choices = plans.map((plan) => selectLocalBase(source.retailer, source.group, plan, scope, period));
  const windows = comparisonWindows(choices.map((choice) => choice.status === "Local base rates" ? choice : undefined));
  const formContext = `${supplier}:${category}:${smart}:${broadband}:${existing}:${prepaid}:${confirmedPlan}:${start}`;
  const allocationValues = windows.map(({ id, days, start }) => example ?
    (days.includes("TUE") && start === 7 * 60 ? "160" : days.includes("MON") && start === 21 * 60 ? "40" : "0") :
    input.get("context") === formContext ? (input.get(id) ?? "").slice(0, 16) : "");
  const calculating = (action === "calculate" && !adjusted) || example;
  const validUsage = kwhInput.safeParse(kwh).success;
  const allocationValuesValid = allocationValues.every((value) => kwhInput.safeParse(value).success);
  const allocationMatches = allocationValuesValid && validUsage && allocationValues.reduce((sum, value) => sum + kwhToMilli(value), 0n) === kwhToMilli(kwh);
  const results = plans.map((plan, index) => {
    const choice = choices[index];
    const name = supplier === "contact" ? plan.description.split("_")[0] : `${plan.description} · ${plan.planid}`;
    if (choice.status === "Not calculable") return { name, reason: choice.reason };
    const timed = choice.bands.some((band) => band.schedules.length);
    if (!calculating || !validUsage) return { name, choice };
    if (timed && !allocationMatches) return { name, choice, reason: "explicit kWh required for every rate band" };
    const quantities = new Map(choice.bands.map((band) => [band.id, 0n]));
    if (timed) windows.forEach((window, i) => {
      const band = window.bands[index]!;
      quantities.set(band, quantities.get(band)! + kwhToMilli(allocationValues[i]));
    });
    const allocation = timed ? Object.fromEntries([...quantities].map(([band, amount]) => [band, decimalKwh(amount)])) : undefined;
    if (!timed) quantities.set(choice.bands[0].id, kwhToMilli(kwh));
    const cost = calculateLocalBase(source.retailer, source.group, plan, scope, { start, end, kwh, allocation, promotions: "exclude" });
    return cost.status === "Not calculable" ? { name, choice, reason: cost.reason } : { name, choice, cost, quantities };
  });
  const mercuryPlan = plans.findIndex((plan) => plan.planid === confirmedPlan);
  const mercuryResult = results[mercuryPlan];
  if (compareContact && contact && mercuryResult?.cost && mercuryResult.choice?.bands.every((band) => !band.schedules.length)) {
    const basic = contact.group.plans.find((plan) => plan.lowfixedcharge === lowFixed && plan.description.startsWith("Basic_"));
    if (basic) {
      const name = "Contact Energy · Basic";
      const choice = selectLocalBase(contact.retailer, contact.group, basic, scope, period);
      const contactStart = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(contact.snapshot.rundatetime!));
      if (start < contactStart) results.push({ name, reason: "comparison period starts before the Contact snapshot" });
      else if (choice.status === "Local base rates" && choice.bands.length === 1 && !choice.bands[0].schedules.length) {
        const cost = calculateLocalBase(contact.retailer, contact.group, basic, scope, { ...period, kwh, promotions: "exclude" });
        if (cost.status === "Local electricity base cost") results.push({ name, choice, cost, quantities: new Map([[choice.bands[0].id, kwhToMilli(kwh)]]) });
        else results.push({ name, reason: cost.reason });
      }
    }
  } else if (compareContact) results.push({ name: "Contact Energy · Basic", reason: "comparison requires a calculable Mercury flat-rate variant for the same scenario" });
  return { supplier, category, availableCategories, lowFixed, smart, broadband, existing, measured, prepaid, compareContact, confirmedPlan,
    plans, kwh, start, startDay, end, formContext, windows, allocationValues, calculating, validUsage, adjusted, results };
}
