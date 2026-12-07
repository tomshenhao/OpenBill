import { describe, expect, test, vi } from "vitest";
import { checkContentsPremium, readContentsPolicy, resolveContentsField, type ContentsField } from "../src/domain/insurance/contents-policy.ts";
import { emptyContentsDiagnostic } from "../src/lib/contents-pdf-diagnostics.ts";
import { amiContentsCertificatePages, amiContentsLogoOnlyPages, amiContentsRenewalPages, amiContentsTimedRenewalPages, amiContentsWrappedDatePages, contentsLayout, contentsPrivateTokens } from "./fixtures/ami-contents-policy.ts";

function read(pages = amiContentsRenewalPages()) {
  const result = readContentsPolicy(contentsLayout(pages));
  if ("issue" in result) throw new Error("Expected a supported synthetic policy");
  return result.policy;
}

describe("AMI Contents documents", () => {
  test.each([["currency-certificate", 2], ["renewal-schedule", 1]] as const)(
    "identifies the reported %s heading with no selectable brand name",
    (kind, insurerPage) => {
      const pdf = contentsLayout(amiContentsLogoOnlyPages(kind)).map((items) => [...items].reverse());
      const result = readContentsPolicy(pdf);
      expect(result).toMatchObject({ policy: { kind, identity: { page: 1 }, fields: {
        brand: { value: "AMI", evidence: insurerPage === 1 ? [{ page: 1 }] : [{ page: 1 }, { page: insurerPage }] },
        insurer: { value: "IAG New Zealand Limited", evidence: [{ page: insurerPage }] },
      } } });
    },
  );
  test("identifies a split Certificate of Currency title, uses physical page evidence and omits personal identifiers", () => {
    const policy = read(amiContentsCertificatePages());
    expect(policy.kind).toBe("currency-certificate");
    expect(policy.identity).toMatchObject({ page: 1, document: { kind: "certificate" } });
    expect(policy.fields.brand).toMatchObject({ value: "AMI" });
    expect(policy.fields.insurer).toMatchObject({ value: "IAG New Zealand Limited" });
    expect(policy.fields.issueDate).toMatchObject({ value: "2034-03-07" });
    expect(policy.fields.startDate).toMatchObject({ value: "2033-06-08", evidence: [{ page: 1 }] });
    expect(policy.fields.endDate).toMatchObject({ value: "2034-06-08", evidence: [{ page: 1 }] });
    expect(policy.fields.sumInsured).toMatchObject({ value: "72653.00", evidence: [{ page: 1 }] });
    expect(policy.fields.propertyReference).toMatchObject({ value: "stated" });
    expect(policy.fields.insuredParties).toMatchObject({ value: "stated" });
    expect(policy.fields.totalPremium.status).toBe("not-found");
    for (const token of contentsPrivateTokens) expect(JSON.stringify(policy)).not.toContain(token);
  });

  test("reads renewal policy, dates, separate charges, declarations, excesses, wording and optional selections with page evidence", () => {
    const policy = read();
    expect(policy.kind).toBe("renewal-schedule");
    const expected: Partial<Record<ContentsField, [string, number]>> = {
      startDate: ["2034-06-17", 1], endDate: ["2035-06-17", 1], issueDate: ["2034-05-26", 1],
      sumInsured: ["82719.00", 1], coverLevel: ["plus", 1], wordingEdition: ["AMI1997/3 02/33", 1], wordingRequired: ["yes", 1],
      basePremium: ["518.62", 2], fireLevy: ["44.63", 2], gst: ["84.49", 2], totalPremium: ["647.74", 2], amountDue: ["672.84", 2],
      frequency: ["monthly", 2], dueDate: ["2034-06-12", 2], instalmentOptions: ["monthly,fortnightly,halfYearly", 2], instalmentAmount: ["56.07", 2],
      occupancy: ["owner", 3], propertyType: ["townhouseGroup", 3], storeys: ["2", 3], security: ["monitored", 3], awayContents: ["yes", 3],
      awayAmount: ["1349.00", 3], standardExcess: ["482.00", 3], additionalExcess: ["643.00", 3], methExcess: ["1876.00", 3],
      naturalHazardExcess: ["2973.00", 3], unoccupiedExcess: ["946.00", 3], lifestyle: ["yes", 4], aids: ["no", 4],
    };
    for (const [field, [value, page]] of Object.entries(expected)) {
      expect(policy.fields[field as ContentsField], field).toMatchObject({
        status: "explicit", value, evidence: [{ document: { id: "renewal-schedule", kind: "schedule" }, page }],
      });
    }
    expect(checkContentsPremium((field) => expected[field]?.[0])).toBe("matches");
    expect(checkContentsPremium((field) => field === "totalPremium" ? "672.84" : expected[field]?.[0])).toBe("mismatch");
    expect(checkContentsPremium((field) => field === "gst" ? undefined : expected[field]?.[0])).toBe("incomplete");
    expect(Object.keys(policy.fields)).not.toContain("paid");
  });

  test("reads timed policy dates and the inclusive premium total across the six-page schedule", () => {
    const { fields } = read(amiContentsTimedRenewalPages());
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2036-02-19", evidence: [{ page: 1 }, { page: 3 }] });
    expect(fields.endDate).toMatchObject({ status: "explicit", value: "2037-02-19", evidence: [{ page: 1 }, { page: 3 }] });
    expect(fields.issueDate).toMatchObject({ value: "2036-02-02", evidence: [{ page: 1 }] });
    expect(fields.dueDate).toMatchObject({ value: "2036-02-12", evidence: [{ page: 2 }] });
    expect(fields.totalPremium).toMatchObject({ status: "explicit", value: "647.74", evidence: [{ page: 2 }] });
    expect(fields.amountDue).toMatchObject({ status: "explicit", value: "672.84", evidence: [{ page: 2 }] });
    expect(checkContentsPremium((field) => {
      const fact = fields[field];
      return fact.status === "explicit" ? fact.value : undefined;
    })).toBe("matches");
  });

  test("reads date and time fragments under From and To without using a neighbouring notes date", () => {
    const pages = amiContentsTimedRenewalPages();
    pages[0].splice(5, 2);
    pages[2].splice(0, 1,
      "Period of Insurance",
      [[200, "From"], [395, "To"], [535, "Notes"]],
      [[200, "19 / 02 /"], [395, "19/02/2037"], [468, "24:00"], [535, "21/03/2037"]],
      [[200, "2036"], [235, "12:00 a . m."], [535, "22/03/2037"]],
    );
    const { fields } = read(pages);
    expect(fields.startDate).toMatchObject({ value: "2036-02-19", evidence: [{ page: 3 }] });
    expect(fields.endDate).toMatchObject({ value: "2037-02-19", evidence: [{ page: 3 }] });
  });

  test("reads wrapped and split coverage labels and values with evidence on both pages", () => {
    const { fields } = read(amiContentsWrappedDatePages());
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2036-02-19", evidence: [{ page: 1 }, { page: 3 }] });
    expect(fields.endDate).toMatchObject({ status: "explicit", value: "2037-02-19", evidence: [{ page: 1 }, { page: 3 }] });
    expect(fields.issueDate).toMatchObject({ value: "2036-02-02" });
    expect(fields.dueDate).toMatchObject({ value: "2036-02-12" });
  });

  test("uses the labelled period on page 3 when page 1 has no reliable values", () => {
    const pages = amiContentsWrappedDatePages();
    pages[0].splice(4, 3,
      [[42, "Policy start"], [230, "19 February 2036 or 20 February 2036"]],
      "Policy end",
    );
    const { fields } = read(pages);
    expect(fields.startDate).toMatchObject({ status: "explicit", value: "2036-02-19", evidence: [{ page: 3 }] });
    expect(fields.endDate).toMatchObject({ status: "explicit", value: "2037-02-19", evidence: [{ page: 3 }] });

    pages[2].splice(0, 5, "Notes", "From 19 February 2036", "To 19 February 2037");
    const unresolved = read(pages).fields;
    expect(unresolved.startDate).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(unresolved.endDate).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(resolveContentsField("endDate", unresolved.endDate, "2037-02-19"))
      .toEqual({ status: "user", value: "2037-02-19", evidence: [] });
  });

  test("associates a nearby time cell with an inline date after its policy label", () => {
    const pages = amiContentsTimedRenewalPages();
    pages[0].splice(3, 1);
    pages[0][4] = [[42, "Policy Start: 19 February 2036"], [234, "12 am"]];
    pages[2].shift();
    expect(read(pages).fields.startDate).toMatchObject({ value: "2036-02-19", evidence: [{ page: 1 }] });
  });

  test("leaves invalid or missing dates and total premiums unresolved", () => {
    const pages = amiContentsTimedRenewalPages();
    pages[0][5] = "Policy Start: 19 February 2036 at 13:00 am";
    pages[0][6] = "Policy End: midnight on 29 February 2037";
    pages[1][5] = [[42, "PREMIUM TOTAL (Incl. GST)"], [350, "$64.7.74"]];
    pages[2].splice(0, 1, "Notes", "Period of Insurance: 19 February 2036 to 19 February 2037");
    const invalid = read(pages).fields;
    expect(invalid.startDate).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(invalid.endDate).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(invalid.totalPremium).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    pages[0].splice(5, 2);
    pages[1].splice(5, 1);
    const missing = read(pages).fields;
    expect(missing.startDate.status).toBe("not-found");
    expect(missing.totalPremium.status).toBe("not-found");
    expect(missing.amountDue).toMatchObject({ status: "explicit", value: "672.84" });
    expect(checkContentsPremium((field) => {
      const fact = missing[field];
      return fact.status === "explicit" ? fact.value : undefined;
    })).toBe("incomplete");
  });

  test("keeps conflicting policy dates and premium totals with separate evidence until corrected", () => {
    const pages = amiContentsTimedRenewalPages();
    pages[2][0] = "Period of Insurance: 2036-02-20T00:00 to 19 February 2037 at midnight";
    pages[1].splice(6, 0, [[42, "Total premium"], [350, "$648.11"]]);
    const { fields } = read(pages);
    expect(fields.startDate).toMatchObject({ status: "conflicting", candidates: [
      { value: "2036-02-19", evidence: [{ page: 1 }] }, { value: "2036-02-20", evidence: [{ page: 3 }] },
    ] });
    expect(fields.totalPremium).toMatchObject({ status: "conflicting", candidates: [
      { value: "647.74", evidence: [{ page: 2 }] }, { value: "648.11", evidence: [{ page: 2 }] },
    ] });
    expect(resolveContentsField("startDate", fields.startDate, "2036-02-20"))
      .toEqual({ status: "user", value: "2036-02-20", evidence: [] });
    expect(resolveContentsField("totalPremium", fields.totalPremium, "647.74"))
      .toEqual({ status: "user", value: "647.74", evidence: [] });
  });

  test("differentiates blank cells, contradictory values, explicit Unknown and absent fields", () => {
    const pages = amiContentsRenewalPages();
    pages[1][2] = [[42, "Base premium"], [478, "$8,812.00"]];
    pages[0].push("Your contents cover", "Contents sum insured: NZD 92,724");
    pages[3][4] = [[42, "Excess-free spectacles, dentures and hearing aids"], [350, "UNKNOWN"]];
    const policy = read(pages);
    expect(policy.fields.basePremium).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    expect(policy.fields.sumInsured).toMatchObject({ status: "conflicting", candidates: [{ value: "82719.00" }, { value: "92724.00" }] });
    expect(policy.fields.aids).toMatchObject({ status: "explicit", value: "unknown" });
    expect(policy.fields.insuredParties.status).toBe("not-found");
    expect(resolveContentsField("sumInsured", policy.fields.sumInsured, "$62,296.50")).toEqual({ status: "user", value: "62296.50", evidence: [] });
    expect(resolveContentsField("sumInsured", policy.fields.sumInsured, "")).toEqual({ status: "cleared", evidence: [] });
    expect(resolveContentsField("sumInsured", policy.fields.sumInsured, "-3").status).toBe("invalid");
    expect(resolveContentsField("endDate", policy.fields.endDate, "2035-02-31").status).toBe("invalid");
    expect(resolveContentsField("instalmentOptions", policy.fields.instalmentOptions, "weekly,halfYearly"))
      .toEqual({ status: "user", value: "weekly,halfYearly", evidence: [] });
    expect(resolveContentsField("propertyReference", policy.fields.propertyReference, contentsPrivateTokens[1]).status).toBe("invalid");
  });

  test("leaves mixed columns, private free text and absent legal insurer and wording unresolved", () => {
    const pages = amiContentsRenewalPages();
    pages[0][8] = "Find your wording at www.ami.co.nz/policy-documents";
    pages[0][12] = "This document is not underwritten by IAG New Zealand Limited.";
    pages[1][3] = [[42, "Fire and Emergency Levy"], [350, "$37.25 or $91.55"]];
    pages[2][2] = [[42, "Who lives in the home?"], [350, contentsPrivateTokens[0]]];
    pages[2][11] = [[42, "Special excess"], [480, "$9,999.00"]];
    const policy = read(pages);
    expect(policy.fields.insurer.status).toBe("not-found");
    expect(policy.fields.wordingEdition.status).toBe("not-found");
    expect(policy.fields.fireLevy.status).toBe("unreadable");
    expect(policy.fields.occupancy.status).toBe("unreadable");
    expect(policy.fields.additionalExcess.status).toBe("unreadable");
    expect(policy.fields.methExcess).toMatchObject({ value: "1876.00" });
    expect(JSON.stringify(policy)).not.toContain(contentsPrivateTokens[0]);
  });

  test("preserves a titled product level and accepts an unqualified sum only in its contents cover section", () => {
    const pages = amiContentsRenewalPages();
    pages[0][0] = "AMI Contents Plus Insurance: Renewal Policy Schedule";
    pages[0][1] = "Renewal summary";
    pages[0][10] = [[42, "Sum insured"], [355, "NZD 82,719"]];
    pages[2].splice(2, 0, "Sum insured: NZD 90,000");
    const policy = read(pages);
    expect(policy.fields.product).toMatchObject({ value: "Contents Plus Insurance", evidence: [{ page: 1 }] });
    expect(policy.fields.sumInsured).toMatchObject({ status: "explicit", value: "82719.00" });
  });

  test.each([
    ["AMI", "Contents Insurance", "Policy Wording", "Certificate of Currency"],
    ["AMI", "Contents Insurance", "Tax Invoice", "Amount due: $700"],
    ["AMI", "Contents Insurance", "Receipt", "Total premium: $700"],
    ["AMI", "Contents Insurance", "Renewal Invitation", "Contents sum insured: $30,000"],
    ["AMI", "Home Insurance", "Certificate of Currency", "Home sum insured: $500,000"],
    ["State Insurance", "Contents Insurance", "Certificate of Currency", "IAG New Zealand Limited", "www.ami.co.nz/policy-documents"],
    ["AMI", "Contents Insurance", "Certificate of Currency", "Renewal Policy Schedule"],
    ["Your Contents Insurance", "Certificate of Currency", "State Insurance", "Insurer: IAG New Zealand Limited"],
    ["Your Contents Insurance", "Certificate of Currency", "Insurance provider: Fictional Cover", "Insurer: IAG New Zealand Limited", "ami.co.nz/policy-documents"],
    ["Your Contents Insurance", "Certificate of Currency", "Insurer: IAG New Zealand Limited", "IAG New Zealand Limited trading as State Insurance"],
    ["Policy Wording", "Your Contents Insurance", "Certificate of Currency", "Insurer: IAG New Zealand Limited"],
    ["Your renewal", "Home Insurance", "Policy Schedule", "Insurer: IAG New Zealand Limited"],
    ["Your renewal", "Contents Insurance", "Policy Schedule", "Certificate of Currency", "Insurer: IAG New Zealand Limited"],
  ].map((rows) => [rows] as const))("rejects unsupported or ambiguous headings %j", (rows) => {
    expect(readContentsPolicy(contentsLayout([rows]))).toEqual({ issue: "unsupported" });
  });

  test.each([
    ["Contents Insurance", "Certificate of Currency", "IAG New Zealand Limited"],
    ["Your Contents Insurance", "Certificate of Currency"],
    ["Your Contents Insurance", "Certificate of Currency", "IAG New Zealand Limited is not the insurer."],
    ["Your Contents Insurance", "Certificate of Currency", "IAG New Zealand Limited is mentioned for reference."],
    ["Contents Insurance", "Policy Schedule", "Insurer: IAG New Zealand Limited"],
  ].map((rows) => [rows] as const))("distinguishes insufficient evidence %j", (rows) => {
    expect(readContentsPolicy(contentsLayout([rows]))).toEqual({ issue: "insufficient-evidence" });
  });

  test("does not combine renewal heading lines from different pages or distant page regions", () => {
    expect(readContentsPolicy(contentsLayout([
      ["Your renewal", "Contents Insurance"],
      ["Policy Schedule", "Insurer: IAG New Zealand Limited"],
    ]))).toEqual({ issue: "insufficient-evidence" });
    const [page] = contentsLayout([["Your renewal", "Contents Insurance", "Policy Schedule", "Insurer: IAG New Zealand Limited"]]);
    page[2].transform[4] = 320;
    expect(readContentsPolicy([page])).toEqual({ issue: "insufficient-evidence" });
  });

  test.each([
    "IAG New Zealand Limited (IAG)",
    "Page 1 of 1 | IAG New Zealand Limited(IAG)",
    "IAG New Zealand Limited ( IAG ) | Page 1 of 1",
  ])("recognises a complete legal entity with bounded footer metadata: %s", (footer) => {
    const policy = read([["Your Contents Insurance", "Certificate of Currency", footer]]);
    expect(policy.fields.insurer).toMatchObject({ value: "IAG New Zealand Limited", evidence: [{ page: 1 }] });
  });

  test.each([
    ["Insurer: Example Insurance Limited", "Your Contents Insurance", "Certificate of Currency"],
    ["Your Home Insurance", "Certificate of Currency"],
    ["Your renewal", "Motor Insurance", "Policy Schedule"],
    ["Policy Wording", "Your Contents Insurance", "Certificate of Currency"],
  ].map((heading) => [heading] as const))("rejects a non-Contents or unsupported document even with a composite IAG footer %j", (heading) => {
    expect(readContentsPolicy(contentsLayout([[
      ...heading, [[42, "Page 1 of 1"], [300, "IAG New Zealand Limited (IAG)"]],
    ]]))).toEqual({ issue: "unsupported" });
  });

  test("does not turn an IAG mention in a split explanatory sentence into an insurer disclosure", () => {
    const result = readContentsPolicy(contentsLayout([["Your Contents Insurance", "Certificate of Currency",
      [[42, "For comparison with"], [220, "IAG New Zealand Limited (IAG)"], [460, "and other insurers"]],
    ]]));
    expect(result).toEqual({ issue: "insufficient-evidence" });
  });

  test("distinguishes excluded footer geometry from a classifier exception without returning text", () => {
    vi.stubEnv("NODE_ENV", "development");
    try {
      const [items] = contentsLayout([["Your Contents Insurance", "Certificate of Currency", "Insurer: IAG New Zealand Limited"]]);
      items[2].transform[5] = 36;
      items[2].transform[1] = 1;
      const trace = emptyContentsDiagnostic("insufficient-evidence").classifier;
      expect(readContentsPolicy([items], trace, (y) => y <= 100)).toEqual({ issue: "insufficient-evidence" });
      expect(trace).toMatchObject({ gate: "missing-iag-disclosure", invoked: true, page1FooterTextIncluded: false, page1FooterGeometryExcludedItems: 1 });
      items[0].transform = null as unknown as number[];
      expect(readContentsPolicy([items], trace, (y) => y <= 100)).toEqual({ issue: "classifier-error" });
      expect(trace.gate).toBe("classifier-exception");
      expect(JSON.stringify(trace)).not.toContain("IAG New Zealand Limited");
    } finally { vi.unstubAllEnvs(); }
  });
});
