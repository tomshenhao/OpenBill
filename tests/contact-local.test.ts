import { describe, expect, it } from "vitest";
import { parseLocalEiep14aSnapshot, parseEiep14a } from "../tools/electricity/adapters/eiep14a.ts";
import { calculateLocalBase, localBandAt, readContactSnapshot, selectLocalBase, type LocalScope } from "../tools/electricity/contact-local.ts";
import { comparisonBundleSchema } from "../src/domain/electricity/comparison.ts";

const fixture = () => ({
  FileType: "PRCSCHD", Version: 1.1, UtilType: "E", FileStatus: "I", Sender: "CTCT", RunDateTime: "2026-11-05T02:56:24Z",
  Retailers: [{
    TraderId: "CTCT", RetailerId: "CTCT", RetailerBrandName: "SYNTHETIC ONLY",
    Schedules: [{ ScheduleId: "DAY", DaylightSavings: 1, StartTime: "07:00", EndTime: "21:00" },
      { ScheduleId: "MORNING", DaylightSavings: 1, StartTime: "00:00", EndTime: "07:00" },
      { ScheduleId: "EVENING", DaylightSavings: 1, StartTime: "21:00", EndTime: "24:00" }],
    Attributes: [{ AttributeId: "AMI", Attribute: "METER_TYPE_AMI" }, { AttributeId: "PROMO", Attribute: "SIGNON_BONUS" },
      { AttributeId: "BUNDLE", Attribute: "BUNDLED_OTHER", Description: "Broadband connection required" }],
    TariffTypes: [{ TariffTypeId: "FIXED", FixedVariable: "F", Unit: "Day", Description: "Fixture fixed" },
      { TariffTypeId: "ANYTIME", FixedVariable: "V", Unit: "KWH", FlowDirection: "X", Description: "Fixture usage", "RCC-POA": [["UN", 24]] },
      { TariffTypeId: "DAY", FixedVariable: "V", Unit: "KWH", FlowDirection: "X", Description: "Fixture day", ScheduleIds: ["DAY"] },
      { TariffTypeId: "NIGHT", FixedVariable: "V", Unit: "KWH", FlowDirection: "X", Description: "Fixture night", ScheduleIds: ["MORNING", "EVENING"] },
      { TariffTypeId: "SOLAR", FixedVariable: "V", Unit: "KWH", FlowDirection: "I", Description: "Fixture generation" },
      { TariffTypeId: "LEVY", FixedVariable: "V", Unit: "KWH", FlowDirection: "X", Description: "Electricity Authority Levy" }],
    TariffRegions: [{ TariffRegionId: "LOCAL", Networks: [{ Network: "TEST", NSP: ["SYNTHETIC_NSP"], DistributorPriceCategory: ["TEST_CATEGORY"], DistributorLossCategory: ["TEST_LOSS"] }] }],
    CustomerGroups: [{ CustomerGroup: "Domestic - residential", Plans: [
      { PlanId: "SYNTHETIC_FLAT", Description: "Fixture flat", StartDate: "2026-01-01", EndDate: "2026-12-31", CloseDate: "2026-11-15", LowFixedCharge: "Y", AttributeIds: ["PROMO"], Tariffs: [
        { TariffTypeId: "FIXED", TariffRegionId: "LOCAL", Rate: 0.625 },
        { TariffTypeId: "ANYTIME", TariffRegionId: "LOCAL", Rate: 0.275 },
        { TariffTypeId: "SOLAR", TariffRegionId: "LOCAL", Rate: -0.125 },
        { TariffTypeId: "LEVY", Rate: 0.001 },
      ] },
      { PlanId: "SYNTHETIC_TOU", Description: "Fixture time of use", StartDate: "2026-01-01", LowFixedCharge: "N", AttributeIds: ["AMI", "BUNDLE"], Tariffs: [
        { TariffTypeId: "FIXED", TariffRegionId: "LOCAL", Rate: 1.8 },
        { TariffTypeId: "DAY", TariffRegionId: "LOCAL", Rate: 0.333333 },
        { TariffTypeId: "NIGHT", TariffRegionId: "LOCAL", Rate: 0 },
      ] },
    ] }],
  }],
});
const scope: LocalScope = { network: "test", category: "test_category", nsp: "synthetic_nsp", lossCategory: "test_loss", lowFixed: "Y", registers: [["UN", 24]], customer: "new" };
const period = { start: "2026-11-01", end: "2026-11-30", kwh: "200", promotions: "exclude" as const };
const source = (input = fixture()) => readContactSnapshot(JSON.stringify(input));

describe("local Contact EIEP14A validation", () => {
  it("retains signed generation and Contact schedule encodings without weakening the importer", () => {
    const { snapshot, retailer, group } = source();
    expect(retailer.schedules[0]).toMatchObject({ daylightsavings: "1", daytype: null, month: null });
    expect(group.plans[0].tariffs[2].rate).toBe(-0.125);
    expect(() => parseEiep14a(fixture())).toThrow();
    expect(comparisonBundleSchema.safeParse(snapshot).success).toBe(false);
    expect(() => parseLocalEiep14aSnapshot('{"Retailers":[],"retailers":[]}')).toThrow(/Duplicate/);
    expect(() => parseLocalEiep14aSnapshot(JSON.stringify(fixture()).replace("0.275", "0.275000000000001"))).toThrow(/precision|decimal/);
    expect(() => source({ ...fixture(), Sender: "TEST" })).toThrow(/CTCT/);
  });

  it.each(["tariff", "region", "schedule", "attribute", "negative consumption"])("rejects invalid %s data", (field) => {
    const input = fixture();
    const retailer = input.Retailers[0];
    const plan = retailer.CustomerGroups[0].Plans[0];
    if (field === "tariff") plan.Tariffs[0].TariffTypeId = "MISSING";
    if (field === "region") plan.Tariffs[0].TariffRegionId = "MISSING";
    if (field === "schedule") retailer.TariffTypes.find((type) => type.TariffTypeId === "DAY")!.ScheduleIds = ["MISSING"];
    if (field === "attribute") plan.AttributeIds = ["MISSING"];
    if (field === "negative consumption") plan.Tariffs[1].Rate = -0.01;
    expect(() => source(input)).toThrow();
  });

  it("matches network, category, NSP, loss category, register and low-fixed status", () => {
    const { retailer, group } = source();
    const select = (input: LocalScope) => selectLocalBase(retailer, group, group.plans[0], input);
    expect(select(scope)).toMatchObject({ status: "Local base rates", levyNzd: 0.001, bands: [{ id: "ANYTIME" }] });
    for (const incompatible of [{ network: "OTHER" }, { category: "OTHER" }, { nsp: undefined }, { lossCategory: "OTHER" },
      { registers: [["CN", 8]] as LocalScope["registers"] }, { lowFixed: "N" as const }]) {
      expect(select({ ...scope, ...incompatible }).status).toBe("Not calculable");
    }
  });

  it("checks fixed, usage, levy and GST against independently calculated cents", () => {
    const { retailer, group } = source();
    const calculate = (input: Parameters<typeof calculateLocalBase>[4] = period, selectedScope = scope) => calculateLocalBase(retailer, group, group.plans[0], selectedScope, input);
    // 30 × 0.625 + 200 × 0.275 + 200 × 0.001 = 73.95. GST rounds to 11.09.
    expect(calculate()).toMatchObject({ days: 30, charges: { fixed: 1875n, subtotalCents: 7395n, gstCents: 1109n, totalCents: 8504n } });
    expect(calculate({ ...period, promotions: "include" })).toMatchObject({ status: "Not calculable", reason: expect.stringContaining("promotion") });
    const closed = { ...period, start: "2026-11-16", end: "2026-11-30" };
    expect(calculate(closed).status).toBe("Not calculable");
    expect(calculate(closed, { ...scope, customer: "existing" }).status).toBe("Local electricity base cost");
    expect(calculate({ ...period, end: "2026-12-31" }).status).toBe("Not calculable");
  });

  it("requires smart and bundle eligibility plus complete, explicit TOU allocations", () => {
    const { retailer, group } = source();
    const touScope: LocalScope = { ...scope, lowFixed: "N", communicatingSmartMeter: true, broadband: true };
    const calculate = (allocation?: Record<string, string>, selectedScope = touScope) => calculateLocalBase(retailer, group, group.plans[1], selectedScope, { ...period, allocation });
    expect(calculate().status).toBe("Not calculable");
    expect(calculate({ DAY: "180", NIGHT: "0" }).status).toBe("Not calculable");
    expect(calculate({ DAY: "180", NIGHT: "20" }, { ...touScope, communicatingSmartMeter: false })).toMatchObject({ reason: expect.stringContaining("smart meter") });
    expect(calculate({ DAY: "180", NIGHT: "20" }, { ...touScope, broadband: false })).toMatchObject({ reason: expect.stringContaining("bundle") });
    // 30 × 1.80 + round(180 × 0.333333, 2) + 20 × 0 = 114.00 before 17.10 GST.
    expect(calculate({ DAY: "180", NIGHT: "20" })).toMatchObject({ charges: { totalCents: 13110n } });
    const selected = selectLocalBase(retailer, group, group.plans[1], touScope);
    if (selected.status === "Not calculable") throw new Error(selected.reason);
    expect(localBandAt(selected.bands, new Date("2026-11-16T07:59:00Z"))).toBe("DAY");
    expect(localBandAt(selected.bands, new Date("2026-11-16T08:00:00Z"))).toBe("NIGHT");
    expect(localBandAt(selected.bands, new Date("2026-06-15T08:00:00Z"))).toBe("DAY");
    expect(localBandAt(selected.bands, new Date("2026-06-15T09:00:00Z"))).toBe("NIGHT");
  });
});
