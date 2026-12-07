import { kwhInput } from "../../src/domain/electricity/bill.ts";
import { reviewElectricityBill } from "../../src/domain/electricity/bill-review.ts";
import { billingPeriod } from "../../src/domain/electricity/billing-period.ts";
import { chargeInNanoNzd, roundNanoNzdToCents } from "../../src/domain/electricity/money.ts";
import { parseLocalEiep14aSnapshot } from "./adapters/eiep14a.ts";

type Snapshot = ReturnType<typeof parseLocalEiep14aSnapshot>;
type Retailer = Snapshot["retailers"][number];
type Group = Retailer["customergroups"][number];
type Plan = Group["plans"][number];
type TariffType = Retailer["tarifftypes"][number];
type Schedule = Retailer["schedules"][number];
type Region = Retailer["tariffregions"][number];

export type LocalScope = {
  network: string;
  category: string;
  nsp?: string;
  lossCategory?: string;
  lowFixed: "Y" | "N";
  registers: [string, number][];
  communicatingSmartMeter?: boolean;
  broadband?: boolean;
  customer: "new" | "existing";
  measuredReads?: boolean;
  prepaidMeter?: boolean;
  confirmedPlan?: string;
};

type LocalPeriod = {
  start: string;
  end: string;
  kwh: string;
  allocation?: Record<string, string>;
  promotions: "exclude" | "include";
};

const key = (id: string) => id.toUpperCase();
const keys = (ids: string[]) => ids.map(key);
const contains = (ids: string[], id: string) => keys(ids).includes(key(id));
const notCalculable = (reason: string) => ({ status: "Not calculable" as const, reason });
const lookup = <T>(rows: T[], getId: (row: T) => string) => new Map(rows.map((row) => [key(getId(row)), row]));

export function readContactSnapshot(text: string) {
  const snapshot = parseLocalEiep14aSnapshot(text);
  const [retailer] = snapshot.retailers;
  if (snapshot.filetype !== "PRCSCHD" || snapshot.version !== 1.1 || snapshot.sender?.toUpperCase() !== "CTCT" ||
    snapshot.utiltype !== "E" || snapshot.filestatus !== "I" || !snapshot.rundatetime || snapshot.retailers.length !== 1 ||
    retailer.retailerid?.toUpperCase() !== "CTCT" || retailer.traderid?.toUpperCase() !== "CTCT" ||
    (snapshot.extractdatetime && Date.parse(snapshot.extractdatetime) > Date.parse(snapshot.rundatetime))) {
    throw new Error("Expected one CTCT initial electricity pricing snapshot with a valid header");
  }
  const groups = retailer.customergroups.filter((group) => group.customergroup?.trim().toLowerCase() === "domestic - residential");
  if (groups.length !== 1) throw new Error("Expected one Domestic - residential customer group");
  return { snapshot, retailer, group: groups[0] };
}

// A missing scope input must not discard a potentially applicable charge.
function matchRegion(region: Region, scope: LocalScope) {
  if (!region.networks.length) return "matches";
  let unresolved = false;
  for (const row of region.networks) {
    if (row.network && key(row.network) !== key(scope.network)) continue;
    if (row.distributorpricecategory.length && !contains(row.distributorpricecategory, scope.category)) continue;
    if (row.nsp.length && scope.nsp && !contains(row.nsp, scope.nsp)) continue;
    if (row.distributorlosscategory.length && scope.lossCategory && !contains(row.distributorlosscategory, scope.lossCategory)) continue;
    if ((!row.network) || (row.nsp.length && !scope.nsp) || (row.distributorlosscategory.length && !scope.lossCategory)) unresolved = true;
    else return "matches";
  }
  return unresolved ? "unresolved" : "outside";
}

export function planHasLocalNetwork(retailer: Retailer, plan: Plan, scope: LocalScope) {
  const regions = lookup(retailer.tariffregions, (region) => region.tariffregionid);
  return plan.tariffs.some((tariff) => tariff.tariffregionid && matchRegion(regions.get(key(tariff.tariffregionid))!, scope) !== "outside");
}

export const localWeekdays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
const minuteOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const localClock = new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const supportsSchedule = (s: Schedule) => (!s.daylightsavings || s.daylightsavings === "1") &&
  (!s.daytype || ["ANY", "WD", "WE"].includes(s.daytype) || s.daytype.split(" ").every((day) => localWeekdays.some((weekday) => weekday === day)));

function withinSchedule(s: Schedule, day: string, minute: number) {
  const dayType = s.daytype ?? "ANY";
  const weekend = day === "SAT" || day === "SUN";
  const dayMatches = dayType === "ANY" || (dayType === "WD" && !weekend) || (dayType === "WE" && weekend) || dayType.split(" ").includes(day);
  return dayMatches && (!s.starttime || (minute >= minuteOfDay(s.starttime) && minute < minuteOfDay(s.endtime!)));
}

type Band = { id: string; description: string; schedules: Schedule[]; nzd: number };
const bandMatches = (band: Band, day: string, minute: number) => !band.schedules.length || band.schedules.some((s) => withinSchedule(s, day, minute));

export function localBandForWallTime(bands: Band[], day: string, minute: number) {
  const matching = bands.filter((band) => bandMatches(band, day, minute));
  return matching.length === 1 ? matching[0].id : undefined;
}

export function localBandBoundaries(bands: Band[]) {
  return [...new Set([0, 1440, ...bands.flatMap((band) => band.schedules.flatMap((s) => s.starttime ?
    [minuteOfDay(s.starttime), minuteOfDay(s.endtime!)] : []))])].sort((a, b) => a - b);
}

export function localBandAt(bands: Band[], timestamp: Date) {
  const parts = localClock.formatToParts(timestamp);
  const day = parts.find((p) => p.type === "weekday")!.value.toUpperCase().slice(0, 3);
  const minute = Number(parts.find((p) => p.type === "hour")!.value) * 60 + Number(parts.find((p) => p.type === "minute")!.value);
  return localBandForWallTime(bands, day, minute);
}

function coversWeek(bands: Band[]) {
  const boundaries = localBandBoundaries(bands).slice(0, -1);
  return localWeekdays.every((day) => boundaries.every((minute) => localBandForWallTime(bands, day, minute) !== undefined));
}

const monthCodes = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
const mercuryOptionalOffers = new Set("150ELECETF HALFSIESMBPERIOD HALFSIESBBPERIOD OPENTERMELEC 150ELEC HALFSIESBBTC 150ELECTC SYCTC HALFSIESMBTC SYCETF DUALFUELDISC SYC HALFSIESBBDISC HALFSIESMB MYCREWARDS SYCPERIOD HALFSIESMBDISC 150ELECPERIOD OPENTERMRLPG HALFSIESBB".split(" "));

export function selectLocalBase(retailer: Retailer, group: Group, plan: Plan, scope: LocalScope, period?: Pick<LocalPeriod, "start" | "end">) {
  if (period && (!plan.startdate || period.start < plan.startdate || (plan.enddate && period.end > plan.enddate) ||
    (scope.customer === "new" && plan.closedate && period.start > plan.closedate))) return notCalculable("period is outside confirmed plan dates");
  if (!scope.network.trim() || !scope.category.trim()) return notCalculable("network and distributor category required");
  if (scope.lowFixed !== plan.lowfixedcharge) return notCalculable("low/standard category mismatch");
  const regions = lookup(retailer.tariffregions, (r) => r.tariffregionid);
  const types = lookup(retailer.tarifftypes, (t) => t.tarifftypeid);
  const schedules = lookup(retailer.schedules, (s) => s.scheduleid);
  const attributes = lookup(retailer.attributes, (a) => a.attributeid);
  const mercury = retailer.retailerid?.toUpperCase() === "TRUS";
  const globug = retailer.retailerid?.toUpperCase() === "GBUG";
  const dated = (ids: string[]) => ids.map((id) => attributes.get(key(id))!).filter((a) => /^(TARIFF_START_DATE|TARIFF_END_DATE|TARIFF_CLOSE_DATE)$/i.test(a.attribute ?? ""));
  const appliesToRegister = (type: TariffType) => !type["rcc-poa"].length || type["rcc-poa"].some(([code, hours]) =>
    scope.registers.some(([given, available]) => key(given) === key(code) && available === hours));
  const components = plan.tariffs.map((row) => ({ row, type: types.get(key(row.tarifftypeid))! }))
    .filter(({ type }) => type.flowdirection !== "I" && appliesToRegister(type))
    .map((component) => ({ ...component, region: component.row.tariffregionid ? matchRegion(regions.get(key(component.row.tariffregionid))!, scope) : "matches" }));
  if (components.some((component) => component.region === "unresolved")) return notCalculable("NSP, network or loss category required");
  const regional = components.filter((component) => component.region === "matches");
  if (!regional.length) return notCalculable("no matching network, category and consumption register");
  if (mercury && (scope.customer !== "existing" || scope.confirmedPlan !== plan.planid)) return notCalculable("select and confirm an existing Mercury plan variant");
  if (globug && scope.customer === "new") return notCalculable("GLOBUG new applications are paused");
  if (regional.some(({ type }) => "unresolvedrcc" in type && Array.isArray(type.unresolvedrcc) && type.unresolvedrcc.length)) return notCalculable("incomplete register availability code");
  let crossesDates = false;
  const matching = regional.filter(({ row, type }) => {
    const dates = dated([...type.attributeids, ...row.attributeids]);
    if (!dates.length) return true;
    if (!period || dates.some((date) => !date.datevalue)) { crossesDates = true; return false; }
    for (const date of dates) {
      const boundary = date.datevalue!;
      const starts = date.attribute!.toUpperCase() === "TARIFF_START_DATE";
      if (date.attribute!.toUpperCase() === "TARIFF_CLOSE_DATE" && scope.customer !== "new") continue;
      if (starts ? period.end < boundary : period.start > boundary) return false;
      if (starts ? period.start < boundary : period.end > boundary) crossesDates = true;
    }
    return true;
  });
  if (crossesDates) return notCalculable("rate dates are unresolved or change within the period");
  if (scope.registers.length !== 1) return notCalculable("one confirmed consumption register required for this pilot");
  const groupConditions = group.attributeids.filter((id) => !mercury || !mercuryOptionalOffers.has(key(id)));
  const conditionIds = new Set(keys([...groupConditions, ...plan.attributeids, ...matching.flatMap(({ row, type }) => [...type.attributeids, ...row.attributeids])]));
  const conditions = [...conditionIds].map((id) => attributes.get(id)!);
  for (const condition of conditions) {
    switch (condition.attribute?.toUpperCase()) {
      case "URL": case "TERMS_AND_CONDITIONS": case "SIGNON_BONUS": break;
      case "TARIFF_START_DATE": case "TARIFF_END_DATE": case "TARIFF_CLOSE_DATE":
        if (!condition.datevalue || !matching.some(({ row, type }) => [...row.attributeids, ...type.attributeids].some((id) => key(id) === key(condition.attributeid))) ||
          [...group.attributeids, ...plan.attributeids].some((id) => key(id) === key(condition.attributeid))) return notCalculable("rate dates are unresolved or change within the period");
        break;
      case "PREPAID_ONLY": case "METER_TYPE_PP":
        if (!globug || !scope.prepaidMeter || scope.customer !== "existing") return notCalculable("existing prepaid account and prepay meter required");
        break;
      case "RECONNECTION_FEE":
        if (!globug || !condition.numvalue || condition.textvalue !== "$" || !condition.description?.includes("GST")) return notCalculable("reconnection fee treatment unresolved");
        break;
      case "ANZSIC":
        if (condition.textvalue !== "1" && condition.textvalue !== "000000") return notCalculable("residential eligibility unresolved");
        break;
      case "METER_TYPE_AMI":
        if (scope.communicatingSmartMeter !== true) return notCalculable("eligible communicating smart meter required");
        break;
      case "BUNDLED_OTHER":
        if (condition.description !== "Broadband connection required" || scope.broadband !== true) return notCalculable("bundle eligibility unresolved");
        break;
      default: return notCalculable("unresolved charge or eligibility attribute");
    }
  }
  const estimated = ({ type }: typeof matching[number]) => mercury && type.description.trim().toUpperCase() === "ESTIMATED UNITS" && type.fixedvariable === "F" &&
    type.unit?.toUpperCase() === "KWH" && !type["rcc-poa"].length && !type.scheduleids.length;
  if (matching.some(estimated) && !scope.measuredReads) return notCalculable("confirm measured consumption or resolve the estimated-units charge");
  if (matching.some(({ row }) => row.rate < 0)) return notCalculable("negative non-generation rate requires review");
  const isLevy = ({ row, type }: typeof matching[number]) => (mercury || !row.tariffregionid) && !type.scheduleids.length && !type["rcc-poa"].length &&
    type.unit?.toUpperCase() === "KWH" && type.flowdirection === "X" && type.description.trim().toUpperCase() === "ELECTRICITY AUTHORITY LEVY";
  const levies = matching.filter(isLevy);
  if (levies.length > 1) return notCalculable("overlapping levy rates");
  const fixed = matching.filter((component) => component.type.fixedvariable === "F" && !estimated(component) && !isLevy(component));
  const variable = matching.filter((component) => component.type.fixedvariable === "V" && !isLevy(component));
  if (fixed.some(({ type }) => type.unit?.toUpperCase() !== "DAY")) return notCalculable("unsupported fixed-charge unit or market fee");
  if (fixed.length !== 1 || !variable.length) return notCalculable("missing or overlapping fixed and usage rates");
  if (fixed[0].type.unit?.toUpperCase() !== "DAY" || fixed[0].type.scheduleids.length || fixed[0].type["rcc-poa"].length ||
    (fixed[0].type.flowdirection && !((mercury || globug) && fixed[0].type.flowdirection === "X")) || variable.some(({ type }) => type.unit?.toUpperCase() !== "KWH" || type.flowdirection !== "X")) {
    return notCalculable("unsupported unit, direction or fixed-charge condition");
  }
  const suppliedBands = variable.map(({ row, type }) => ({ id: key(type.tarifftypeid), description: type.description, nzd: row.rate, schedules: type.scheduleids.map((id) => schedules.get(key(id))!) }));
  const periodDates = period && billingPeriod(period.start, period.end);
  const months = new Set<number>();
  if (periodDates) for (let day = periodDates.from; day <= periodDates.to; day += 86400_000) months.add(new Date(day).getUTCMonth());
  const applies = (s: Schedule) => !s.month || s.month === "ANY" || monthCodes.every((code) => s.month!.split(" ").includes(code)) ||
    (months.size > 0 && [...months].every((month) => s.month!.split(" ").includes(monthCodes[month])));
  if (suppliedBands.some((band) => band.schedules.some((s) => !applies(s) && (!months.size || [...months].some((month) => s.month!.split(" ").includes(monthCodes[month])))))) return notCalculable("seasonal periods require separate month allocations");
  const bands = suppliedBands.filter((band) => !band.schedules.length || band.schedules.some(applies)).map((band) => ({ ...band, schedules: band.schedules.filter(applies) }));
  if (bands.some((band) => band.schedules.some((s) => !supportsSchedule(s)))) return notCalculable("unsupported holiday, seasonal or fixed-offset schedule");
  if (new Set(bands.map((band) => band.id)).size !== bands.length || !coversWeek(bands)) return notCalculable("usage coverage overlaps or has gaps");
  return { status: "Local base rates" as const, fixedNzd: fixed[0].row.rate, levyNzd: levies[0]?.row.rate, bands,
    promotions: conditions.filter((a) => a.attribute?.toUpperCase() === "SIGNON_BONUS").length + group.attributeids.length - groupConditions.length };
}

export function calculateLocalBase(retailer: Retailer, group: Group, plan: Plan, scope: LocalScope, period: LocalPeriod) {
  const dates = billingPeriod(period.start, period.end);
  if (!dates) return notCalculable("period is outside confirmed plan dates");
  const selected = selectLocalBase(retailer, group, plan, scope, period);
  if (selected.status === "Not calculable") return selected;
  if (period.promotions === "include" && selected.promotions) return notCalculable("promotion eligibility, stacking and duration unverified");
  if (dates.days > 31) return notCalculable("snapshot does not establish rates for a longer period");
  const { bands } = selected;
  if (!kwhInput.safeParse(period.kwh).success) return notCalculable("invalid total usage");
  const allocation = period.allocation ?? (bands.length === 1 && !bands[0].schedules.length ? { [bands[0].id]: period.kwh } : undefined);
  if (!allocation || Object.keys(allocation).length !== bands.length || bands.some((band) =>
    !Object.hasOwn(allocation, band.id) || !kwhInput.safeParse(allocation[band.id]).success)) return notCalculable("explicit kWh required for every rate band");
  const dailyNzd = selected.fixedNzd.toFixed(6);
  const usage = bands.map((band) => ({ kind: "other" as const, kwh: allocation[band.id], cents: (band.nzd * 100).toFixed(4) }));
  const adjustments = [];
  if (selected.levyNzd !== undefined) {
    const cents = roundNanoNzdToCents(chargeInNanoNzd({ amount: selected.levyNzd.toFixed(6), currency: "NZD", unit: "NZD/kWh" }, { amount: period.kwh, unit: "kWh" }));
    adjustments.push({ kind: "fee" as const, amount: `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}` });
  }
  const result = reviewElectricityBill({ days: String(dates.days), kwh: period.kwh, dailyNzd,
    gst: "exclusive", totalNzd: "", usage, adjustments });
  if (!result.charges) return notCalculable("invalid rates, usage or allocation total");
  return { status: "Local electricity base cost" as const, days: dates.days, charges: result.charges };
}
