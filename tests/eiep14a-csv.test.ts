import { describe, expect, it } from "vitest";
import { readCsvRows, readEiep14aCsv } from "../tools/electricity/adapters/eiep14a-csv.ts";
import { calculateLocalBase, localBandAt, selectLocalBase, type LocalScope } from "../tools/electricity/contact-local.ts";

function synthetic(rows: string[], status = "I") {
  return [`HDR,PRCSCHD,1.0,TEST,TEST,ANY,2026-11-25T05:36:17Z,,6fccbd2f-bea3-4b06-a55e-33cc0ce37c88,${rows.length + 1},E,${status}`, ...rows].join("\r\n");
}

const flat = ["RETAILER,TEST,TEST,Synthetic fixture", "ATTRIBUTE,Starts,TARIFF_START_DATE,2026-01-12,,,", "TARIFFTYPE,DAILY,Daily,F,Day,,, ,", "TARIFFTYPE,USE,Anytime,V,kWh,X,UN-24,,", "TARIFFTYPE,EXPORT,Export,V,kWh,I,UN-24,,",
  "TARIFFREGION,REGION,Test", "NETWORK,TEST,SYNTH,TESTCASE,", "CUSTOMER,Residential,", "PLAN,PLAN,Flat,2026-01-01,,,N,",
  "TARIFF,Fixed,REGION,DAILY,1.50,Starts", "TARIFF,Usage,REGION,USE,0.25,Starts", "TARIFF,Solar,REGION,EXPORT,-0.17,Starts"];
const scope: LocalScope = { network: "TEST", category: "TESTCASE", nsp: "SYNTH", lowFixed: "N", registers: [["UN", 24]], customer: "existing" };
const month = { start: "2026-11-25", end: "2026-12-24", kwh: "200", promotions: "exclude" as const };

describe("local EIEP14A v1.0 CSV", () => {
  it("uses CSV quoting and counts logical records with embedded line breaks", () => {
    expect(readCsvRows('one,"two, ""quoted""\r\nlines"\r\n')).toEqual([["one", 'two, "quoted"\r\nlines']]);
    expect(() => readCsvRows('one,"bad"tail')).toThrow(/quoting/);
    expect(() => readEiep14aCsv(synthetic(flat).replace(",13,E,I", ",12,E,I"))).toThrow(/record count/);
    expect(readEiep14aCsv(synthetic(flat, "R")).snapshot.filestatus).toBe("R");
    expect(readEiep14aCsv(synthetic(flat, "X")).snapshot.filestatus).toBe("X");
    expect(() => readEiep14aCsv(synthetic(flat).replace("REGION,USE", "MISSING,USE"))).toThrow(/Unknown tariff region/);
    expect(() => readEiep14aCsv(synthetic(flat).replace("0.25,Starts", "0.2500007,Starts"))).toThrow();
    expect(() => readEiep14aCsv(synthetic(flat).replace("CUSTOMER,Residential,", "NETWORK,TEST,SYNTH,TESTCASE,").replace("PLAN,PLAN", "NOT_A_PLAN,PLAN"))).toThrow(/Invalid CSV/);
  });

  it("matches the exact scope, keeps signed export separate and checks rate dates", () => {
    const [retailer] = readEiep14aCsv(synthetic(flat)).snapshot.retailers;
    const [group] = retailer.customergroups;
    const [plan] = group.plans;
    expect(plan.tariffs.at(-1)?.rate).toBe(-0.17);
    expect(calculateLocalBase(retailer, group, plan, scope, month)).toMatchObject({ charges: { fixed: 4500n, gstCents: 1425n, totalCents: 10925n } });
    expect(calculateLocalBase(retailer, group, plan, { ...scope, category: "OTHER" }, month)).toMatchObject({ status: "Not calculable" });
    expect(calculateLocalBase(retailer, group, plan, scope, { ...month, start: "2026-01-01", end: "2026-01-30" })).toMatchObject({ reason: expect.stringContaining("rate dates") });
    const malformed = readEiep14aCsv(synthetic(flat.map((r) => r.includes(",Anytime,") ? r.replace("UN-24", "UN-24 WE") : r)));
    const [unresolved] = malformed.snapshot.retailers;
    expect(malformed.snapshot.retailers[0].tarifftypes[1]).toMatchObject({ unresolvedrcc: ["WE"] });
    expect(selectLocalBase(unresolved, unresolved.customergroups[0], unresolved.customergroups[0].plans[0], scope, month)).toMatchObject({ reason: "incomplete register availability code" });
  });

  it("checks explicit time allocations, seasonal selection and NZ local clock changes", () => {
    const rows = flat.filter((row) => !row.includes(",USE,") && !row.startsWith("TARIFFTYPE,USE"));
    rows.splice(2, 0, "SCHEDULE,WIN,1,00:00,24:00,,MAY JUN JUL AUG SEP", "SCHEDULE,NIGHT,1,00:00,07:00,,OCT NOV DEC JAN FEB MAR APR", "SCHEDULE,DAY,1,07:00,24:00,,OCT NOV DEC JAN FEB MAR APR");
    rows.splice(5, 0, ...["WIN", "NIGHT", "DAY"].map((id) => `TARIFFTYPE,${id},${id},V,kWh,X,UN-24,${id},`));
    rows.push("TARIFF,Winter,REGION,WIN,0.25,Starts", "TARIFF,Night,REGION,NIGHT,0.10,Starts", "TARIFF,Day,REGION,DAY,0.30,Starts");
    const [retailer] = readEiep14aCsv(synthetic(rows)).snapshot.retailers;
    const [group] = retailer.customergroups, [plan] = group.plans;
    const selection = selectLocalBase(retailer, group, plan, scope, month);
    if (selection.status !== "Local base rates") throw Error(selection.reason);
    expect(localBandAt(selection.bands, new Date("2026-11-25T17:59:00Z"))).toBe("NIGHT");
    expect(localBandAt(selection.bands, new Date("2026-11-25T18:00:00Z"))).toBe("DAY");
    expect(calculateLocalBase(retailer, group, plan, scope, month)).toMatchObject({ reason: expect.stringContaining("explicit kWh") });
    expect(calculateLocalBase(retailer, group, plan, scope, { ...month, allocation: { DAY: "100", NIGHT: "100" } })).toMatchObject({ charges: { totalCents: 9775n } });
    expect(calculateLocalBase(retailer, group, plan, scope, { ...month, start: "2026-06-01", end: "2026-06-30", allocation: { WIN: "200" } })).toMatchObject({ charges: { totalCents: 10925n } });
    expect(calculateLocalBase(retailer, group, plan, scope, { ...month, start: "2026-04-25", end: "2026-05-24" })).toMatchObject({ reason: expect.stringContaining("seasonal") });
  });
});
