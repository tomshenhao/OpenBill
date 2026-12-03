import { describe, expect, it } from "vitest";
import { readHouseSchedule, reviewValue } from "@/domain/insurance/house-schedule";
import { createScheduleDiagnostics } from "@/domain/insurance/house-schedule-diagnostics";
import { amiAcceptanceLayout, amiAmendmentWithWrappedFields, amiDenseLayout, amiDiagnosticEvidenceLayout, amiFinalExtractionLayout, amiRemainingDiagnosticLayout, amiRemainingFieldsLayout, amiSchedulePages, amiSixPageSchedule, privateTokens } from "./fixtures/ami-house-schedule";

type FixtureRow = string | readonly (readonly [number, string, number?, number?])[];
function positioned(pages: FixtureRow[][]) {
  return pages.map((rows) => rows.flatMap((row, index) => (typeof row === "string" ? [[45, row] as const] : row)
    .map(([x, str, size = 12, baselineOffset = 0]) => ({ str, width: str.length * (size / 2.4), transform: [size, 0, 0, size, x, 750 - index * 16 + baselineOffset] }))).reverse());
}

function extractHouseSchedule(pages: ReturnType<typeof positioned>) {
  const result = readHouseSchedule(pages);
  if ("issue" in result) throw new Error(result.issue);
  return result.schedule;
}

describe("AMI house schedule extraction", () => {
  it("reads the occupancy answer and the four-to-six-line amount layout by their own source positions", () => {
    const { probe, report } = createScheduleDiagnostics();
    const result = readHouseSchedule(positioned(amiRemainingDiagnosticLayout()), undefined, probe);
    if ("issue" in result) throw new Error(result.issue);
    const { fields } = result.schedule;
    for (const [field, value, page] of [
      ["occupancy", "You live in the home", 2], ["naturalHazards", "163500.00 excluding GST", 4],
      ["nonNhiExcess", "4175.00", 4], ["methExcess", "2725.00", 4],
      ["standardExcess", "735.00", 4], ["specialExcess", "825.00", 4],
    ] as const) {
      expect(fields[field]).toMatchObject({ status: "explicit", value, evidence: [{ page }] });
    }
    expect(fields.hazardExcess.status).toBe("not-found");
    expect(report(result).fields.find(({ field }) => field === "occupancy")?.pages).toEqual(expect.arrayContaining([
      expect.objectContaining({ page: 2, samples: expect.arrayContaining([
        expect.objectContaining({ reason: "accepted", position: expect.objectContaining({ rowOffset: 0, horizontalOffset: 168 }) }),
      ]) }),
    ]));
  });

  it("leaves the reconstructed fields unresolved when the only answers are examples or in a notes column", () => {
    const { fields } = extractHouseSchedule(positioned(amiRemainingDiagnosticLayout(true)));
    expect(fields.occupancy).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    for (const field of ["naturalHazards", "nonNhiExcess", "methExcess"] as const) {
      expect(fields[field]).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    }
    expect(fields.hazardExcess.status).toBe("not-found");
  });

  it.each(["one anchor", "misaligned anchors", "example column"] as const)("does not infer an amount lane with %s", (layout) => {
    const pages = amiRemainingDiagnosticLayout();
    if (layout === "example column") {
      pages[3].splice(2, 0, [[45, "Cover"], [307, "Example"]]);
    } else {
      pages[3][4] = [[45, "Voluntary excess"], [390, "$120"], [451, "Per event"]];
      if (layout === "one anchor") pages[3].splice(4, 1);
    }
    const { fields } = extractHouseSchedule(positioned(pages));
    for (const field of ["naturalHazards", "nonNhiExcess", "methExcess"] as const) {
      expect(fields[field]).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    }
  });

  it("uses the declared columns for split currency, wrapped labels and offset values", () => {
    const { probe, report } = createScheduleDiagnostics();
    const result = readHouseSchedule(positioned(amiFinalExtractionLayout()), undefined, probe);
    if ("issue" in result) throw new Error(result.issue);
    for (const [field, value, page, rowOffset] of [
      ["occupancy", "Owner lives in the home", 2, 1], ["naturalHazards", "184250.00 excluding GST", 4, 0],
      ["nonNhiExcess", "4325.00", 4, 1], ["methExcess", "2675.00", 4, 2],
    ] as const) {
      expect(result.schedule.fields[field]).toMatchObject({ status: "explicit", value, evidence: [{ page }] });
      expect(report(result).fields.find((entry) => entry.field === field)?.pages).toEqual(expect.arrayContaining([
        expect.objectContaining({ page, samples: expect.arrayContaining([
          expect.objectContaining({ reason: "accepted", position: expect.objectContaining({ rowOffset }) }),
        ]) }),
      ]));
    }
    expect(result.schedule.fields.specialExcess).toMatchObject({ status: "explicit", value: "825.00", evidence: [{ page: 4 }] });
    expect(result.schedule.fields.hazardExcess.status).toBe("not-found");
    expect(result.schedule.fields.homeSumInsured).toMatchObject({ value: "764321.00" });
  });

  it("leaves all four blank cells unresolved beside plausible notes and an independent excess", () => {
    const { fields } = extractHouseSchedule(positioned(amiFinalExtractionLayout(true)));
    for (const [key, page] of [["occupancy", 2], ["naturalHazards", 4], ["nonNhiExcess", 4], ["methExcess", 4]] as const) {
      expect(fields[key]).toMatchObject({ status: "unreadable", evidence: [{ page }] });
    }
    expect(fields.specialExcess).toMatchObject({ status: "explicit", value: "825.00" });
  });

  it("keeps competing amounts in a confirmed value column unresolved", () => {
    const pages = amiFinalExtractionLayout();
    pages[3][3] = [[45, "NHCover (excluding GST)"], [300, "$184,250"], [375, "$205,450"], [445, "$177,000"]];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.naturalHazards).toMatchObject({ status: "conflicting", candidates: [
      { value: "184250.00 excluding GST", evidence: [{ page: 4 }] }, { value: "205450.00 excluding GST", evidence: [{ page: 4 }] },
    ] });
    pages[3][2] = [[45, "Cover and excess"], [325, "Amount (NZD)"], [445, "Description"]];
    pages[3][3] = [[45, "NHCover (excluding GST)"], [325, "$184,250"], [433, "$177,000"]];
    expect(extractHouseSchedule(positioned(pages)).fields.naturalHazards).toMatchObject({
      status: "explicit", value: "184250.00 excluding GST", evidence: [{ page: 4 }],
    });
  });

  it("rejects foreign currency and an offset value equally close to the next label", () => {
    const pages = amiFinalExtractionLayout();
    pages[3][3] = [[45, "NHCover (excluding GST)"], [300, "USD $"], [358, "184,250"], [445, "$177,000"]];
    const methValue = pages[3].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "$2,675"));
    pages[3][methValue] = [[62, "Excess"], [310, "$2,675", 12, -8]];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.naturalHazards.status).toBe("unreadable");
    expect(fields.methExcess.status).toBe("unreadable");
    expect(fields.specialExcess).toMatchObject({ value: "825.00" });
  });

  it("reads the diagnostic-driven layout, keeping evidence on physical pages", () => {
    const pages = amiDiagnosticEvidenceLayout();
    const firstLine = pages[3].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "Non - NHI Act Property"));
    pages[3][firstLine] = [[45, "Non‑NHI Act Property"], [310, "$5,000"]];
    const diagnostics = createScheduleDiagnostics();
    const result = readHouseSchedule(positioned(pages), undefined, diagnostics.probe);
    if ("issue" in result) throw new Error(result.issue);
    const { fields } = result.schedule;
    for (const [field, value, pages] of [
      ["startDate", "2026-04-17", [1, 2]], ["endDate", "2027-04-17", [1]], ["amendmentDate", "2026-10-02", [1]],
      ["issueDate", "2026-10-05", [1]], ["occupancy", "Owner lives in the home", [2]],
      ["naturalHazards", "300000.00 excluding GST", [4]], ["homeSumInsured", "764321.00", [2]],
      ["nonNhiExcess", "5000.00", [4]], ["methExcess", "2500.00", [4]],
      ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]], ["heritage", "No", [4]],
    ] as const) {
      const actual = fields[field];
      expect(actual).toMatchObject({ status: "explicit", value });
      if (actual.status !== "explicit") throw new Error(field);
      expect([...new Set(actual.evidence.map(({ page }) => page))]).toEqual(pages);
    }
    expect(fields.lifestyleFencing.status).toBe("not-found");
    expect(fields.specialExcess.status).toBe("not-found");
    expect(fields.hazardExcess.status).toBe("not-found");
    expect(diagnostics.report(result).fields.find(({ field }) => field === "startDate")?.pages).toEqual(expect.arrayContaining([
      expect.objectContaining({ page: 2, samples: expect.arrayContaining([
        { reason: "accepted", type: "date", position: { rowOffset: 0, horizontalOffset: 168 } },
      ]) }),
    ]));
    expect(JSON.stringify(fields.amendmentDate)).not.toContain("See the schedule below");
  });

  it("keeps a blank cover amount and a blank benefit unresolved beside misleading notes", () => {
    const { fields } = extractHouseSchedule(positioned(amiDiagnosticEvidenceLayout(true)));
    expect(fields.naturalHazards).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    expect(fields.matchingFloor).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    expect(fields.lifestyleFencing.status).toBe("not-found");
  });

  it("does not infer a cover amount or benefit from unlabelled columns", () => {
    const pages = amiDiagnosticEvidenceLayout(true);
    pages[3][2] = [[45, "Cover and excess"], [310, "Example"], [445, "Description"]];
    pages[3][3] = [[45, "NHCover (excluding GST)"], [310, "$188,000"]];
    const header = pages[3].indexOf("Your home optional benefits") + 1;
    pages[3][header] = [[45, "Benefit"], [430, "Notes"]];
    const diagnostics = createScheduleDiagnostics();
    const result = readHouseSchedule(positioned(pages), undefined, diagnostics.probe);
    if ("issue" in result) throw new Error(result.issue);
    const { fields } = result.schedule;
    expect(fields.naturalHazards.status).toBe("unreadable");
    expect(fields.excessFreeGlass.status).toBe("unreadable");
    expect(fields.heritage.status).toBe("unreadable");
    const cover = diagnostics.report(result).fields.find(({ field }) => field === "naturalHazards");
    expect(cover?.pages[0].reasons["amount-column-unconfirmed"]).toBeGreaterThan(0);
  });

  it("leaves competing dates unresolved and never reads a date from later prose or the issue footer", () => {
    const pages = amiDiagnosticEvidenceLayout();
    pages[1][2] = [[45, "Policy start date"], [213, "From 18 April 2026. Please check this date."]];
    const amendment = "This document is your amended Policy Schedule effective from ";
    const signalled = pages[0].findIndex((row) => typeof row === "string" && row.startsWith(amendment));
    for (const value of ["2 October 2026 or 3 October 2026.", "the notified date. Issued on 5 October 2026.",
      "2 October 2026. 3 October 2026", "2 October 2026. Or 3 October 2026"]) {
      pages[0][signalled] = amendment + value;
      const { fields } = extractHouseSchedule(positioned(pages));
      expect(fields.startDate).toMatchObject({ status: "conflicting", candidates: [
        { value: "2026-04-17", evidence: [{ page: 1 }, { page: 1 }] }, { value: "2026-04-18", evidence: [{ page: 2 }] },
      ] });
      expect(fields.amendmentDate.status).toBe("unreadable");
      expect(fields.issueDate).toMatchObject({ value: "2026-10-05" });
    }
  });

  it("reports metadata-only parser decisions without changing the result", () => {
    const pages = amiRemainingFieldsLayout();
    const continuation = pages[1].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "the home"));
    pages[1][continuation] = [[210, "Unavailable fixture text"], [450, "As declared"]];
    const input = positioned(pages);
    const diagnostics = createScheduleDiagnostics();
    const result = readHouseSchedule(input, undefined, diagnostics.probe);
    expect(result).toEqual(readHouseSchedule(input));
    const report = diagnostics.report(result);
    expect(report.pages).toHaveLength(6);
    expect(report.fields.find(({ field }) => field === "startDate")).toMatchObject({ status: "explicit", pages: expect.arrayContaining([
      expect.objectContaining({ page: 1, labelDetected: true, reasons: expect.objectContaining({ accepted: expect.any(Number) }) }),
    ]) });
    expect(report.fields.find(({ field }) => field === "occupancy")).toMatchObject({ status: "unreadable", pages: [
      { page: 2, rawLabel: true, layoutLabel: true, labelDetected: true, reasons: { "format-rejected": expect.any(Number) } },
    ] });
    expect(report.fields.find(({ field }) => field === "heritage")).toMatchObject({ status: "unreadable", pages: expect.arrayContaining([
      expect.objectContaining({ page: 4, samples: expect.arrayContaining([
        expect.objectContaining({ position: expect.objectContaining({ rowOffset: 0 }), reason: "outside-value-column", type: "yes-no" }),
      ]) }),
    ]) });
    expect(report.fields.find(({ field }) => field === "lifestyleFencing")).toMatchObject({ status: "not-found", pages: [
      { page: 5, rawLabel: true, layoutLabel: true, labelDetected: false, reasons: { "section-excluded": expect.any(Number) } },
    ] });
    const exported = JSON.stringify(report);
    for (const token of [...privateTokens, "Unavailable fixture text", "23 May 2026", "4,750", "300,000", "Declared occupancy", "YES", "NO"]) {
      expect(exported).not.toContain(token);
    }
  });

  it("reads stacked values and the labelled amounts and selections with their physical pages", () => {
    const { fields } = extractHouseSchedule(positioned(amiRemainingFieldsLayout()));
    for (const [field, value, pages] of [
      ["startDate", "2026-05-23", [1, 2]], ["endDate", "2027-05-23", [1]],
      ["amendmentDate", "2026-11-09", [1]], ["occupancy", "Owner lives in the home", [2]],
      ["naturalHazards", "300000.00 excluding GST", [4]], ["specialHazardExcess", "4750.00", [4]],
      ["methExcess", "2450.00", [4]], ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]],
      ["standardExcess", "650.00", [4]], ["adjustedPremium", "0.00", [1]],
    ] as const) {
      const fact = fields[field];
      expect(fact).toMatchObject({ status: "explicit", value });
      if (fact.status !== "explicit") throw new Error(field);
      expect([...new Set(fact.evidence.map(({ page }) => page))]).toEqual(pages);
    }
    expect(fields.heritage).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    expect(fields.nhiExcess).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    expect(fields.specialExcess.status).toBe("not-found");
    expect(fields.lifestyleFencing.status).toBe("not-found");
    expect(fields.annualPremium.status).toBe("not-found");
  });

  it("does not borrow a labelled excess or a nearby date when the selected amount or date is absent", () => {
    const pages = amiRemainingFieldsLayout();
    pages[3][2] = [[45, "Cover and excess"], [310, "Amount (NZD)"], [414, "Example"], [530, "Description"]];
    pages[3][3] = [[45, "NHCover"], [414, "$188,000"]];
    const nh = pages[3].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "NHCover excess"));
    pages[3][nh] = [[45, "NHCover excess"], [310, "$945"]];
    const from = pages[0].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "23"));
    pages[0][from] = [[356, "23 May 2027"]];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.naturalHazards).toMatchObject({ status: "unreadable", evidence: [{ page: 4, excerpt: "NHCover" }] });
    expect(fields.nhiExcess).toMatchObject({ status: "explicit", value: "945.00", evidence: [{ page: 4 }] });
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2026-05-23", evidence: [{ page: 2 }] });
  });

  it("does not attach the next labelled row's year to a partial start date", () => {
    const pages = amiRemainingFieldsLayout();
    pages[1][3] = [[45, "Reference year"], [210, "2026"]];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2026-05-23", evidence: [{ page: 1 }] });
  });

  it("bounds dense title combinations and still reads a busy six-page schedule", () => {
    expect(readHouseSchedule(positioned(amiDenseLayout(true)))).toEqual({ issue: "complexity" });
    const { fields } = extractHouseSchedule(positioned(amiDenseLayout()));
    expect(fields.nhiExcess).toMatchObject({ status: "unreadable", evidence: [{ page: 4 }] });
    expect(fields.naturalHazards).toMatchObject({ status: "explicit", value: "300000.00 excluding GST", evidence: [{ page: 4 }] });
    expect(fields.matchingFloor).toMatchObject({ status: "explicit", value: "No", evidence: [{ page: 4 }] });
  });

  it("reads the six-page acceptance layout with exact evidence pages", () => {
    const schedule = extractHouseSchedule(positioned(amiAcceptanceLayout()));
    expect(schedule).toMatchObject({ amended: true, title: { page: 1 }, brand: { page: 6 }, issuer: { page: 6 } });
    for (const [key, value, pages] of [
      ["startDate", "2026-04-17", [1, 2]], ["endDate", "2027-04-17", [1, 2]],
      ["amendmentDate", "2026-10-02", [1]], ["issueDate", "2026-10-02", [1]],
      ["propertyType", "Townhouse, Terrace House or Duplex", [2]],
      ["occupancy", "Owner lives in the home", [2]], ["product", "Home Plus", [2]],
      ["homeSumInsured", "764321.00", [2]], ["settlement", "Sum insured replacement", [2]],
      ["standardExcess", "650.00", [4]], ["naturalHazards", "300000.00 excluding GST", [4]],
      ["specialHazardExcess", "5000.00", [4]], ["methExcess", "2500.00", [4]],
      ["excessFreeGlass", "Yes", [4]], ["matchingFloor", "No", [4]], ["heritage", "No", [4]],
      ["adjustedPremium", "0.00", [1]],
    ] as const) {
      const fact = schedule.fields[key];
      expect(fact).toMatchObject({ status: "explicit", value });
      if (fact.status !== "explicit") throw new Error(key);
      expect([...new Set(fact.evidence.map(({ page }) => page))]).toEqual(pages);
    }
    expect(schedule.fields.specialExcess.status).toBe("not-found");
    expect(schedule.fields.lifestyleFencing.status).toBe("not-found");
    expect(schedule.fields.annualPremium.status).toBe("not-found");
  });

  it("keeps a blank NHCover value unresolved when a labelled description contains a sample amount", () => {
    const pages = amiAcceptanceLayout();
    pages[3] = [
      "Excesses",
      [[45, "Policy item"], [290, "Amount"], [455, "Description"]],
      [[45, "NHCover"], [455, "$400,000"]],
      [[45, "Methamphetamine contamination excess"], [290, "$2,500"], [455, "$1,000"]],
      [[45, "Special excess"], [290, "$750"]],
    ];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.naturalHazards).toMatchObject({ status: "unreadable", evidence: [{ page: 4, excerpt: "NHCover" }] });
    expect(fields.methExcess).toMatchObject({ status: "explicit", value: "2500.00" });
    expect(fields.specialExcess).toMatchObject({ status: "explicit", value: "750.00" });
  });

  it("retains label evidence for an unreadable selection and both pages for conflicting dates", () => {
    const pages = amiAcceptanceLayout();
    const date = pages[1].findIndex((row) => row === "Policy start date");
    pages[1][date + 1] = [[92, "18 April 2026"]];
    const floor = pages[3].findIndex((row) => typeof row !== "string" && row.some(([, text]) => text === "Matching floor coverings"));
    pages[3][floor] = [[45, "Matching floor coverings"], [345, "Unclear"], [445, "YES"]];
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.matchingFloor).toMatchObject({ status: "unreadable", evidence: [{ page: 4, excerpt: "Matching floor coverings" }] });
    expect(fields.startDate).toMatchObject({ status: "conflicting", candidates: [
      { value: "2026-04-17", evidence: [{ page: 1 }] }, { value: "2026-04-18", evidence: [{ page: 2 }] },
    ] });
    expect(fields.lifestyleFencing.status).toBe("not-found");
  });

  it("reads anchored dates, wrapped property and excess labels and the selected benefit column", () => {
    const { fields } = extractHouseSchedule(positioned(amiAmendmentWithWrappedFields()));
    expect(fields).toMatchObject({
      startDate: { status: "explicit", value: "2026-07-01", evidence: [{ page: 1 }] },
      endDate: { status: "explicit", value: "2027-07-01", evidence: [{ page: 1 }] },
      amendmentDate: { status: "explicit", value: "2026-08-27", evidence: [{ page: 1 }] },
      annualPremium: { status: "not-found" },
      adjustedPremium: { status: "explicit", value: "0.00", evidence: [{ page: 1 }] },
      propertyType: { status: "explicit", value: "Townhouse", evidence: [{ page: 3 }] },
      occupancy: { status: "explicit", value: "Owner occupied", evidence: [{ page: 3 }] },
      homeSumInsured: { status: "explicit", value: "764321.00", evidence: [{ page: 3 }] },
      naturalHazards: { status: "explicit", value: "221000.00", evidence: [{ page: 3 }] },
      standardExcess: { status: "explicit", value: "650.00", evidence: [{ page: 3 }] },
      specialHazardExcess: { status: "explicit", value: "9500.00", evidence: [{ page: 3 }] },
      methExcess: { status: "explicit", value: "2300.00", evidence: [{ page: 3 }] },
      excessFreeGlass: { status: "explicit", value: "Yes", evidence: [{ page: 5 }] },
      heritage: { status: "explicit", value: "No", evidence: [{ page: 5 }] },
      matchingFloor: { status: "unreadable", evidence: [{ page: 5 }] },
    });
  });

  it("reads From and To columns only beside a policy-period heading", () => {
    const pages = amiAmendmentWithWrappedFields();
    const start = pages[0].indexOf("Period of");
    pages[0].splice(start, 2, "Period of insurance", [[160, "From"], [370, "To"]], [[370, "1 July 2027"], [160, "1 July 2026"]]);
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2026-07-01", evidence: [{ page: 1, excerpt: "Period of insurance · From · 1 July 2026" }] });
    expect(fields.endDate).toMatchObject({ status: "explicit", value: "2027-07-01", evidence: [{ page: 1, excerpt: "Period of insurance · To · 1 July 2027" }] });
    pages[0][start] = "Payment dates";
    const unlabelled = extractHouseSchedule(positioned(pages)).fields;
    expect(unlabelled.startDate.status).toBe("not-found");
    expect(unlabelled.endDate.status).toBe("not-found");
  });

  it("does not use the To date as the From date when nearby columns have an empty cell", () => {
    const pages = amiAmendmentWithWrappedFields();
    const start = pages[0].indexOf("Period of");
    pages[0].splice(start, 2, "Period of insurance", [[160, "From"], [197, "To"]], [[197, "1 July 2027"]]);
    const { fields } = extractHouseSchedule(positioned(pages));
    expect(fields.startDate).toMatchObject({ status: "unreadable", evidence: [{ page: 1, excerpt: "Period of insurance" }] });
    expect(fields.endDate).toMatchObject({ status: "explicit", value: "2027-07-01" });
  });

  it.each(["columns", "stacked", "inline"] as const)("binds allowed values to visual rows and real physical pages in %s layouts", (layout) => {
    const schedule = extractHouseSchedule(positioned(amiSchedulePages({ layout })))!;
    expect(schedule.amended).toBe(false);
    expect(schedule.issuer).toMatchObject({ page: 1, excerpt: "IAG New Zealand Limited (IAG)" });
    expect(schedule.fields).toMatchObject({
      issueDate: { status: "explicit", value: "2026-06-20" },
      startDate: { status: "explicit", value: "2026-07-01" },
      endDate: { status: "explicit", value: "2027-07-01" },
      annualPremium: { status: "explicit", value: "1876.42", evidence: [{ page: 1, excerpt: "Annual premium · $1,876.42" }] },
      paymentFrequency: { status: "explicit", value: "Monthly" },
      floorArea: { status: "explicit", value: "184" },
      occupancy: { status: "explicit", value: "Owner occupied" },
      homeSumInsured: { status: "explicit", value: "764321.00", evidence: [{ page: 2, excerpt: "Home sum insured · $764,321.00" }] },
      naturalHazards: { status: "explicit", value: "221000.00" },
      settlement: { status: "explicit", value: "Sum insured replacement" },
      standardExcess: { status: "explicit", value: "650.00" },
      nonNhiExcess: { status: "explicit", value: "5100.00" },
      methExcess: { status: "explicit", value: "2300.00" },
      voluntaryExcess: { status: "explicit", value: "125.00" },
      excessFreeGlass: { status: "explicit", value: "Yes", evidence: [{ page: 3 }] },
      heritage: { status: "explicit", value: "No" },
      matchingFloor: { status: "unreadable", evidence: [{ page: 3 }] },
      lifestyleFencing: { status: "not-found" },
    });
    expect(schedule.conditions.excessFreeGlass).toMatchObject({ status: "explicit", value: "Subject to policy wording", evidence: [{ page: 3 }] });
    for (const token of privateTokens) expect(JSON.stringify(schedule)).not.toContain(token);
  });

  it("keeps adjusted and actual annual premiums distinct on amended schedules", () => {
    const zero = extractHouseSchedule(positioned(amiSchedulePages({ amended: true, annual: false })))!;
    expect(zero.amended).toBe(true);
    expect(zero.title.excerpt).toBe("Your amended Home Insurance Policy Schedule");
    expect(zero.fields.annualPremium.status).toBe("not-found");
    expect(zero.fields.adjustedPremium).toMatchObject({ status: "explicit", value: "0.00" });
    const charged = extractHouseSchedule(positioned(amiSchedulePages({ amended: true, adjustment: "$86.00" })))!;
    expect(charged.fields.annualPremium).toMatchObject({ status: "explicit", value: "1876.42" });
    expect(charged.fields.amendmentAmount).toMatchObject({ status: "explicit", value: "86.00" });
    expect(charged.fields.amendmentDate).toMatchObject({ status: "explicit", value: "2026-08-27" });
  });

  it("keeps an absent figure unresolved and conflicting evidence attached to its original page", () => {
    const missing = extractHouseSchedule(positioned(amiSchedulePages({ sum: false, annual: false, replacement: true })))!;
    expect(missing.fields.homeSumInsured.status).toBe("not-found");
    expect(missing.fields.annualPremium.status).toBe("not-found");
    expect(missing.fields.settlement).toMatchObject({ status: "explicit", value: "Replacement" });
    const conflict = extractHouseSchedule(positioned(amiSchedulePages({ conflict: true })))!;
    expect(conflict.fields.homeSumInsured).toMatchObject({ status: "conflicting", candidates: [
      { value: "764321.00", evidence: [{ page: 2 }] }, { value: "435000.00", evidence: [{ page: 3 }] },
    ] });
  });

  it.each([
    ["renewal", "unsupported-document"], ["ambiguous", "ambiguous-document"], ["contents", "unsupported-category"],
    ["car", "unsupported-category"], ["travel", "unsupported-category"], ["wording", "unsupported-document"],
    ["invoice", "unsupported-document"], ["other brand", "unsupported"],
  ] as const)("rejects %s content with a privacy-safe category", (unsupported, issue) => {
    expect(readHouseSchedule(positioned(amiSchedulePages({ unsupported })))).toEqual({ issue });
  });

  it.each([true, false])("recognises a six-page schedule with split identity, fields and footers (amended %s)", (amended) => {
    const pages = amiSixPageSchedule(amended);
    const schedule = extractHouseSchedule(positioned(pages));
    expect(schedule).toMatchObject({ amended, title: { page: 1 }, issuer: { page: 6 }, brand: { page: 6 } });
    expect(schedule.fields.homeSumInsured).toMatchObject({ status: "explicit", value: "764321.00", evidence: [{ page: 3 }] });
    expect(schedule.fields.naturalHazards).toMatchObject({ status: "explicit", value: "221000.00", evidence: [{ page: 3 }] });
    expect(schedule.fields.heritage).toMatchObject({ status: "explicit", value: "No", evidence: [{ page: 5 }] });
    expect(schedule.fields.settlement).toMatchObject({ status: "explicit", value: "Sum insured replacement" });
    expect(schedule.fields.standardExcess).toMatchObject({ status: "explicit", value: "650.00" });
    expect(schedule.fields.nonNhiExcess).toMatchObject({ status: "explicit", value: "5100.00" });
    expect(schedule.fields.annualPremium.status).toBe(amended ? "not-found" : "explicit");
    expect(schedule.fields.adjustedPremium.status).toBe(amended ? "explicit" : "not-found");
    for (const token of privateTokens) expect(JSON.stringify(schedule)).not.toContain(token);
  });

  it("recognises an explicit amendment declaration next to a neutral schedule title without retaining its date", () => {
    const pages = amiSixPageSchedule();
    pages[0].shift();
    const schedule = extractHouseSchedule(positioned(pages));
    expect(schedule).toMatchObject({ amended: true, amendment: {
      page: 1, excerpt: "This document is your amended Policy Schedule effective from",
    } });
  });

  it("requires a genuine AMI brand marker alongside IAG and rejects a competing top-level title", () => {
    const pages = amiSixPageSchedule();
    pages[0] = pages[0].filter((row) => typeof row !== "string" || !row.startsWith("Thank you"));
    pages[5][0] = "ami.co.nz.example.test/policy-documents";
    expect(readHouseSchedule(positioned(pages))).toEqual({ issue: "unsupported" });
    pages[5][0] = "ami.co.nz/policy-documents";
    pages[1].unshift("Home Insurance Renewal Notice");
    expect(readHouseSchedule(positioned(pages))).toEqual({ issue: "ambiguous-document" });
  });

  it("rejects invalid dates, currency, settlement descriptions and unconfirmed benefit language", () => {
    expect(reviewValue("issueDate", "29/02/2026")).toBeUndefined();
    expect(reviewValue("issueDate", "29 February 2028")).toBe("2028-02-29");
    expect(reviewValue("annualPremium", "$1,00")).toBeUndefined();
    expect(reviewValue("annualPremium", "USD 1,299.25")).toBeUndefined();
    expect(reviewValue("adjustedPremium", "-$20.34")).toBe("-20.34");
    expect(reviewValue("settlement", "Replacement costs are covered")).toBeUndefined();
    expect(reviewValue("heritage", "Available for purchase")).toBeUndefined();
  });
});
