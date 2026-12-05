import { describe, expect, it } from "vitest";
import { checkTravelPremium, readTravelCertificate, resolveTravelField, travelDelayStatus, travelMoneyFields, travelValue } from "@/domain/insurance/travel-certificate";
import { sctiExtractionPages, sctiFieldAssociationPages, sctiFinalAcceptancePages, sctiFinalCompatibilityPages, sctiOffsetTablePages, sctiSectionReconstructionPages, separatedSctiPages, travelCertificatePages, travelPrivateTokens, travelTextItems } from "./fixtures/scti-travel-certificate";

const read = (pages: ReturnType<typeof travelCertificatePages>) => readTravelCertificate(travelTextItems(pages));
function certificate(pages = travelCertificatePages()) {
  const result = read(pages);
  if ("issue" in result) throw new Error(result.issue);
  return result.certificate;
}

describe("SCTI travel certificate", () => {
  it.each([true, false])("identifies separated product, trip and agent cues with endorsement=%s", (endorsement) => {
    const policy = certificate(separatedSctiPages({ endorsement }));
    expect(policy.identity).toMatchObject({ page: 1, document: { kind: "certificate" } });
    for (const [field, page] of [["journeyStart", 1], ["insuranceStart", 1], ["standardExcess", 1], ["cancellation", 2],
      ["cancellationLimit", 2], ["medicalReference", 2], ["paidPremium", 2], ["travellers", 2]] as const) {
      expect(policy.fields[field]).toMatchObject({ status: "explicit", evidence: [{ page }] });
    }
    expect(policy.delay?.identity.page).toBe(endorsement ? 3 : undefined);
    if (endorsement) expect(policy.delay?.terms.registration?.page).toBe(4);
    for (const token of travelPrivateTokens) expect(JSON.stringify(policy)).not.toContain(token);
  });

  it("allows aligned wrapped title, an inline policy type, and issuing-agent value on a separate baseline", () => {
    const pages = separatedSctiPages();
    pages[0].splice(0, 1, [[42, "Certificate of"]], [[43, "Insurance"]]);
    pages[0].splice(5, 2, "Policy type: Single-Trip", "Issuing agent", "Southern Cross Travel Insurance");
    expect(certificate(pages).identity.page).toBe(1);
  });

  it("matches policy type and issuing agent under their respective table headers", () => {
    const pages = separatedSctiPages();
    pages[0].splice(4, 2, [[42, "Policy type:"], [260, "Issuing agent:"]],
      [[42, "Single Trip"], [260, "Southern Cross Travel Insurance"]]);
    expect(certificate(pages).identity.page).toBe(1);
  });

  it("rejoins spaced PDF text items within each identity label before looking for its value", () => {
    const pages = separatedSctiPages();
    pages[0][4] = [[42, "Policy"], [84, "type"], [305, "Single Trip"]];
    pages[0][5] = [[42, "Issuing"], [89, "agent"], [305, "Southern Cross Travel Insurance"]];
    expect(certificate(pages).identity.page).toBe(1);
  });

  it.each([
    { row: 0, replacement: "Insurance quote", issue: "certificate-title" },
    { row: 1, replacement: "Summary for your domestic trip.", issue: "certificate-product" },
    { row: 4, replacement: "Single Trip is only an example here.", issue: "certificate-trip-type" },
    { row: 5, replacement: "Contact Southern Cross Travel Insurance for more information.", issue: "certificate-brand" },
    { row: 5, replacement: "Issuing agent: Southern Cross Health Insurance", issue: "certificate-brand" },
    { row: 4, replacement: "Policy type: Annual Multi-trip", issue: "unsupported-multi-trip" },
  ] as const)("reports $issue when a required certificate signal is missing or unsupported", ({ row, replacement, issue }) => {
    const pages = separatedSctiPages();
    pages[0][row] = replacement;
    expect(read(pages)).toEqual({ issue });
  });

  it("rejects conflicting typed trip and issuer signals and unrelated certificate-like pages", () => {
    const trips = separatedSctiPages();
    trips[0].splice(6, 0, "Policy type: Annual Multi-trip");
    expect(read(trips)).toEqual({ issue: "ambiguous" });
    const agents = separatedSctiPages();
    agents[0].splice(6, 0, "Issuing agent: Southern Cross Health Insurance");
    expect(read(agents)).toEqual({ issue: "ambiguous" });
    const pages = separatedSctiPages();
    pages[0].splice(3, 1);
    pages[0] = pages[0].slice(0, 5);
    expect(read(pages)).toEqual({ issue: "certificate-details" });
  });

  it("extracts the five-page certificate and endorsement while keeping the trip and coverage periods separate", () => {
    const result = certificate(travelCertificatePages({ attachedWording: true, medical: true }));
    expect(result.identity).toMatchObject({ page: 1, document: { kind: "certificate" } });
    expect(result.insurer).toMatchObject({ page: 1, excerpt: "Southern Cross Benefits Limited" });
    expect(result.attachedWording).toMatchObject({ page: 6, document: { kind: "wording" } });
    for (const [key, value, page] of [
      ["destinations", "Japan; Singapore", 1], ["journeyStart", "2026-12-08", 1], ["journeyEnd", "2026-12-20", 1],
      ["insuranceStart", "2026-08-04", 1], ["insuranceEnd", "2026-12-21", 1], ["issueDate", "2026-08-04", 1],
      ["standardExcess", "175.00", 1], ["travellers", "2", 2], ["basePremium", "190.00", 2], ["optionalPremium", "30.00", 2],
      ["specifiedPremium", "0.00", 2], ["medicalPremium", "0.00", 2], ["gst", "33.00", 2], ["paidPremium", "253.00", 2],
      ["cancellation", "selected", 1], ["cancellationLimit", "6300.00", 1], ["snow", "not-selected", 1], ["motorbike", "selected", 1],
      ["specifiedItems", "not-selected", 1], ["medicalReference", "referenced", 1],
    ] as const) expect(result.fields[key]).toMatchObject({ status: "explicit", value, evidence: [{ page }] });
    expect(result.fields.paidPremium).toMatchObject({ evidence: [{ document: { kind: "premium-statement" } }] });
    expect(result.fields.cruise).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(result.fields.rentalExcess.status).toBe("not-found");
    expect(travelDelayStatus(result, "2026-08-04")).toBe("matched");
    for (const [key, page] of [["trigger", 3], ["voucher", 3], ["registration", 4], ["flightLimit", 4], ["travellerLimit", 4],
      ["voucherCap", 4], ["window", 4], ["redemption", 4], ["exclusions", 5], ["additional", 3]] as const) {
      expect(result.delay?.terms[key]).toMatchObject({ page, document: { kind: "endorsement" } });
    }
    for (const marker of travelPrivateTokens) expect(JSON.stringify(result)).not.toContain(marker);
  });

  it("reads the separated certificate tables and preserves the source of each fact", () => {
    const policy = certificate(sctiExtractionPages());
    for (const [key, value, page] of [
      ["destinations", "China; Spain", 1], ["journeyStart", "2026-12-21", 1], ["journeyEnd", "2027-01-16", 1],
      ["insuranceStart", "2026-10-14", 1], ["insuranceEnd", "2027-01-16", 1], ["travellers", "3", 1],
      ["standardExcess", "200.00", 1], ["basePremium", "431.26", 2], ["cancellationPremium", "136.53", 2],
      ["paidPremium", "567.79", 2], ["gst", "0.00", 2], ["cancellation", "selected", 2], ["cancellationLimit", "12000.00", 2],
      ["specifiedItems", "not-selected", 2], ["motorbike", "not-selected", 2], ["snow", "not-selected", 2], ["cruise", "not-selected", 2],
      ["medicalReference", "referenced", 2],
    ] as const) {
      expect(policy.fields[key]).toMatchObject({ status: "explicit", value, evidence: expect.arrayContaining([expect.objectContaining({ page })]) });
      const fact = policy.fields[key];
      if (fact.status === "explicit") expect(fact.evidence.every((reference) => reference.page === page)).toBe(true);
    }
    expect(policy.fields.paidPremium).toMatchObject({ evidence: [{ document: { kind: "premium-statement" } }] });
    expect(policy.fields.issueDate.status).toBe("not-found");
    expect(policy.fields.medicalPremium.status).toBe("not-found");
    expect(policy.delay).toMatchObject({ effectiveDate: "2026-07-01", identity: { page: 3 }, edition: { page: 3 }, underlyingPolicy: { page: 3 } });
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
    for (const [term, page] of [["trigger", 3], ["voucher", 3], ["registration", 4], ["flightLimit", 4], ["travellerLimit", 4],
      ["voucherCap", 4], ["exclusions", 5]] as const) expect(policy.delay?.terms[term]).toMatchObject({ page, document: { kind: "endorsement" } });
    const get = (key: typeof travelMoneyFields[number]) => {
      const value = policy.fields[key];
      return value.status === "explicit" ? value.value : undefined;
    };
    const complete = { hasSource: !!policy.premiumBreakdown, unresolved: false };
    expect(checkTravelPremium(get, undefined, undefined, complete)).toBe("matches");
    expect(checkTravelPremium((key) => key === "paidPremium" ? "577.84" : get(key), undefined, undefined, complete)).toBe("mismatch");
    expect(checkTravelPremium(get, undefined, undefined, { ...complete, unresolved: true })).toBe("unverified");
    for (const marker of [...travelPrivateTokens, "FICTIONAL PERSON MIRO", "15/05/1989", "07/03/2011"]) {
      expect(JSON.stringify(policy)).not.toContain(marker);
    }
  });

  it("reads offset value baselines, a late continuation heading and right-aligned premium cells", () => {
    const policy = certificate(sctiOffsetTablePages());
    for (const [key, value, page] of [
      ["destinations", "China; Spain", 1], ["journeyStart", "2026-12-21", 1], ["journeyEnd", "2027-01-16", 1],
      ["insuranceStart", "2026-10-14", 1], ["insuranceEnd", "2027-01-16", 1], ["travellers", "3", 1],
      ["standardExcess", "200.00", 1], ["basePremium", "431.26", 2], ["cancellationPremium", "136.53", 2],
      ["paidPremium", "567.79", 2], ["gst", "0.00", 2], ["cancellationLimit", "12000.00", 2],
      ["snow", "not-selected", 2], ["medicalReference", "referenced", 2],
    ] as const) {
      expect(policy.fields[key]).toMatchObject({ status: "explicit", value, evidence: expect.arrayContaining([expect.objectContaining({ page })]) });
      const fact = policy.fields[key];
      if (fact.status === "explicit") expect(fact.evidence.every((reference) => reference.page === page)).toBe(true);
    }
    expect(policy.fields.issueDate.status).toBe("not-found");
    for (const term of ["registration", "flightLimit", "travellerLimit", "voucherCap"] as const) {
      expect(policy.delay?.terms[term]).toMatchObject({ page: 4, document: { kind: "endorsement" } });
    }
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
  });

  it("keeps a tied offset cell unresolved and refuses a late invoice heading without corroborating rows", () => {
    const pages = sctiOffsetTablePages();
    const row = pages[0].findIndex((entry) => Array.isArray(entry) && entry[0]?.[1] === "Journey start date");
    expect(row).toBeGreaterThan(-1);
    pages[0][row] = [[42, "Journey start date"], [300, "21/12/2026", 12, -8]];
    pages[1] = [...Array.from({ length: 13 }, () => "Fictional continuation information."), "Premium details:", "Base premium: NZD 431.26"];
    const policy = certificate(pages);
    expect(policy.fields.journeyStart.status).toBe("unreadable");
    expect(policy.fields.basePremium.status).toBe("not-found");
  });

  it("reconstructs the SCTI captions and section families before matching fields", () => {
    const policy = certificate(sctiSectionReconstructionPages());
    for (const [key, value, page] of [
      ["destinations", "China; Spain", 1], ["journeyStart", "2026-12-21", 1], ["journeyEnd", "2027-01-16", 1],
      ["insuranceStart", "2026-10-14", 1], ["insuranceEnd", "2027-01-16", 1], ["travellers", "3", 1], ["standardExcess", "200.00", 1],
      ["basePremium", "431.26", 2], ["cancellationPremium", "136.53", 2], ["totalPremium", "567.79", 2],
      ["paidPremium", "567.79", 2], ["gst", "0.00", 2], ["cancellationLimit", "12000.00", 2], ["cancellation", "selected", 2],
      ["specifiedItems", "not-selected", 2], ["motorbike", "not-selected", 2], ["snow", "not-selected", 2], ["cruise", "not-selected", 2],
      ["medicalReference", "referenced", 2],
    ] as const) {
      expect(policy.fields[key], key).toMatchObject({ status: "explicit", value, evidence: expect.arrayContaining([expect.objectContaining({ page })]) });
      const fact = policy.fields[key];
      if (fact.status === "explicit") expect(fact.evidence.every((reference) => reference.page === page)).toBe(true);
    }
    expect(policy.fields.issueDate.status).toBe("not-found");
    for (const [term, page] of [["trigger", 3], ["voucher", 3], ["registration", 4], ["flightLimit", 4], ["travellerLimit", 5],
      ["voucherCap", 5]] as const) expect(policy.delay?.terms[term], term).toMatchObject({ page });
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
  });

  it("recovers the six outstanding SCTI fields and reconciles only the premium charges", () => {
    const policy = certificate(sctiFinalAcceptancePages());
    for (const [key, value, page] of [
      ["travellers", "3", 1], ["basePremium", "431.26", 2], ["cancellationPremium", "136.53", 2],
      ["cancellationLimit", "12000.00", 2], ["specifiedItems", "not-selected", 2], ["medicalReference", "referenced", 2],
      ["totalPremium", "567.79", 2], ["paidPremium", "567.79", 2], ["gst", "0.00", 2],
    ] as const) {
      expect(policy.fields[key], key).toMatchObject({ status: "explicit", value, evidence: [expect.objectContaining({ page })] });
    }
    expect(checkTravelPremium((key) => {
      const fact = policy.fields[key];
      return fact.status === "explicit" ? fact.value : undefined;
    }, undefined, undefined, { hasSource: !!policy.premiumBreakdown, unresolved: false })).toBe("matches");
    for (const [term, page] of [["trigger", 3], ["voucher", 3], ["window", 4], ["redemption", 4],
      ["flightLimit", 4], ["travellerLimit", 5], ["voucherCap", 5]] as const) expect(policy.delay?.terms[term], term).toMatchObject({ page });
    expect(policy.delay?.terms.registration).toBeUndefined();
    expect(policy.fields.issueDate.status).toBe("not-found");
    expect(policy.insurer).toBeUndefined();
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
    for (const token of [...travelPrivateTokens, "FICTIONAL PERSON MIRO", "17/02/1984", "22/05/1988", "14/07/2012"]) {
      expect(JSON.stringify(policy)).not.toContain(token);
    }
  });

  it("leaves missing or ambiguous cells unresolved without borrowing nearby values", () => {
    const pages = sctiFinalAcceptancePages();
    pages[0].splice(-4, 1, [[48, travelPrivateTokens[0]]]);
    pages[0].push("An endorsement issued by Southern Cross Benefits Limited.");
    pages[1][2] = "Check your listed items.";
    pages[1][5] = [[42, "Cancelling or changing your journey"], [248, "Selected"], [501, "NZD 12,000"]];
    pages[1][12] = "Generic assessment information.";
    pages[1][13] = "A medical assessment may be needed.";
    pages[1][16] = [[42, "International Comprehensive Single Trip"], [471, "NZD 431.26"]];
    pages[1][17] = [[42, "Cancellation/change additional premium"], [471, "NZD 136.53"]];
    const policy = certificate(pages);
    for (const key of ["travellers", "basePremium", "cancellationPremium", "cancellationLimit", "specifiedItems", "medicalReference"] as const) {
      expect(policy.fields[key], key).toMatchObject({ status: "unreadable" });
    }
    expect(policy.insurer).toBeUndefined();
    expect(resolveTravelField("medicalReference", policy.fields.medicalReference, "referenced")).toEqual({
      value: "referenced", evidence: [], entered: true,
    });
  });

  it("does not count a birth date equidistant between traveller rows", () => {
    const pages = sctiFinalAcceptancePages();
    pages[0].splice(-4, 1, [[48, travelPrivateTokens[0]], [383, "17/02/1984", 12, -8]]);
    expect(certificate(pages).fields.travellers.status).toBe("unreadable");
  });

  it("links wrapped premium rows, selected cover and distinct notice cells without a printed traveller count", () => {
    const policy = certificate(sctiFieldAssociationPages());
    for (const [key, value, page] of [
      ["travellers", "3", 1], ["basePremium", "431.26", 2], ["cancellationPremium", "136.53", 2],
      ["cancellation", "selected", 2], ["cancellationLimit", "12000.00", 2], ["paidPremium", "567.79", 2],
      ["gst", "0.00", 2], ["specifiedItems", "not-selected", 2], ["medicalReference", "referenced", 2],
    ] as const) expect(policy.fields[key], key).toMatchObject({ status: "explicit", value, evidence: [expect.objectContaining({ page })] });
    expect(checkTravelPremium((key) => {
      const field = policy.fields[key];
      return field.status === "explicit" ? field.value : undefined;
    }, undefined, undefined, { hasSource: !!policy.premiumBreakdown, unresolved: false })).toBe("matches");
    expect(policy.delay).toMatchObject({ terms: { registration: { page: 4 }, window: { page: 3 } } });
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
    expect(JSON.stringify(policy)).not.toMatch(/Pounamu|Fictional Rimu|Fictional Tawa/);
  });

  it("does not count repeat traveller entries and keeps ambiguous name-only repeats unresolved", () => {
    const named = sctiFieldAssociationPages();
    named[0].splice(-1, 0, [[49, "Fictional Pounamu"]]);
    expect(certificate(named).fields.travellers.status).toBe("unreadable");
    const structured = sctiFinalAcceptancePages();
    structured[0].splice(-1, 0, structured[0].at(-2)!);
    expect(certificate(structured).fields.travellers).toMatchObject({ status: "explicit", value: "3" });
    const prose = sctiFieldAssociationPages();
    prose[0].splice(-1, 0, [[49, "Please check the policy"]]);
    expect(certificate(prose).fields.travellers.status).toBe("unreadable");
  });

  it("keeps a generic cover limit apart from selection and leaves blank cells unresolved", () => {
    const pages = sctiFieldAssociationPages();
    pages[1][4] = [[42, "Cover or option"], [335, "Cover limit"], [505, "Notes"]];
    pages[1][2] = "";
    // An explicit amount in a generic limit column does not describe an optional selection.
    const policy = certificate(pages);
    expect(policy.fields.cancellationLimit).toMatchObject({ status: "explicit", value: "12000.00" });
    expect(policy.fields.cancellation.status).toBe("unreadable");
    expect(policy.fields.specifiedItems.status).toBe("unreadable");
    pages[1][4] = [[42, "Cover or option"], [335, "Your cover"], [505, "Notes"]];
    pages[1][5] = [[42, "Cancelling or changing your journey"], [505, "NZD 12,000"]];
    pages[1][12] = [[430, "A medical assessment may be required."]];
    expect(certificate(pages).fields.cancellationLimit.status).toBe("unreadable");
    expect(certificate(pages).fields.cancellation.status).toBe("unreadable");
    expect(certificate(pages).fields.medicalReference.status).toBe("unreadable");
  });

  it("keeps the registration deadline unresolved when the wording gives only a benefit window or another cutoff", () => {
    const pages = sctiFieldAssociationPages();
    pages[3].splice(9, 2, "Register eligible flights no later than 12 hours before scheduled departure.");
    const terms = certificate(pages).delay?.terms;
    expect(terms?.registration).toBeUndefined();
    expect(terms?.window?.page).toBe(3);
    expect(certificate(sctiFieldAssociationPages(false)).delay?.terms.registration).toBeUndefined();
    const columns = sctiFieldAssociationPages(false);
    columns[3][10] = [[43, "during the eligible registration period."], [420, "At least 24 hours before scheduled departure."]];
    expect(certificate(columns).delay?.terms.registration).toBeUndefined();
    columns[3].splice(9, 2, "Registration is not required at least 24 hours before scheduled departure.");
    expect(certificate(columns).delay?.terms.registration).toBeUndefined();
  });

  it("associates labelled traveller cards, a chosen cancellation limit and premium-column amounts", () => {
    const policy = certificate(sctiFinalCompatibilityPages());
    for (const [key, value, page] of [
      ["travellers", "3", 1], ["basePremium", "421.15", 2], ["cancellationPremium", "117.70", 2],
      ["cancellation", "selected", 2], ["cancellationLimit", "9500.00", 2], ["paidPremium", "538.85", 2],
      ["gst", "0.00", 2], ["specifiedItems", "not-selected", 2], ["medicalReference", "referenced", 2],
    ] as const) expect(policy.fields[key], key).toMatchObject({ status: "explicit", value, evidence: [expect.objectContaining({ page })] });
    for (const field of ["basePremium", "cancellationPremium"] as const) {
      expect(policy.fields[field]).toMatchObject({ evidence: [{ document: { kind: "premium-statement" } }] });
    }
    expect(checkTravelPremium((key) => {
      const field = policy.fields[key];
      return field.status === "explicit" ? field.value : undefined;
    }, undefined, undefined, { hasSource: !!policy.premiumBreakdown, unresolved: false })).toBe("matches");
    expect(policy.fields.issueDate.status).toBe("not-found");
    expect(travelDelayStatus(policy, undefined)).toBe("unverified");
    expect(JSON.stringify(policy)).not.toMatch(/Pounamu|Fictional Rimu|Fictional Tawa|Fictional note/);
  });

  it("leaves incomplete cards, bare cancellation amounts, blank notices and missing premium cells unresolved", () => {
    const pages = sctiFinalCompatibilityPages();
    pages[0][pages[0].length - 4] = [[45, "Name"]];
    pages[1][3] = [[462, "None added"]];
    pages[1][5] = [[42, "Cancelling or changing your journey"], [325, "NZD 9,500"]];
    pages[1][12] = [[462, "Your Medical Assessment"]];
    pages[1][13] = [[462, "was sent in a separate document."]];
    pages[1][16] = [[42, "International Comprehensive"], [490, "NZD 421.15"]];
    pages[1][17] = [[42, "Cancelling or changing your journey", 10], [490, "NZD 117.70"]];
    const policy = certificate(pages);
    for (const key of ["travellers", "basePremium", "cancellationPremium", "cancellation", "specifiedItems", "medicalReference"] as const) {
      expect(policy.fields[key], key).toMatchObject({ status: "unreadable" });
    }
    expect(policy.fields.cancellationLimit.status).toBe("not-found");
    expect(policy.fields.paidPremium).toMatchObject({ status: "explicit", value: "538.85" });
  });

  it("separates unreadable counts, unclassified sections, filtered labels and benefit-period evidence", () => {
    const pages = sctiSectionReconstructionPages();
    pages[0].splice(-2, 0, [[61, "Fictional unrelated heading"], [185, "Fictional"]]);
    pages[1] = ["Fictional continuation", "How to reach us", "Base premium: NZD 999.99"];
    pages[3] = ["Conditions and limitations", "Register eligible flights with the insurer.",
      "Benefit period: the 24 hours before scheduled departure."];
    const items = travelTextItems(pages);
    items[0].push({ str: "Issue date", width: 28, transform: [0, 12, -12, 0, 42, 410] });
    const result = readTravelCertificate(items);
    if ("issue" in result) throw new Error(result.issue);
    const { certificate: policy } = result;
    expect(policy.fields.travellers.status).toBe("unreadable");
    expect(policy.coverageGaps).toMatchObject({ issueDate: "incomplete", basePremium: "unclassified-section" });
    expect(resolveTravelField("issueDate", policy.fields.issueDate, undefined, undefined, policy.coverageGaps?.issueDate)).toMatchObject({ status: "incomplete" });
    expect(policy.delay?.terms.registration).toBeUndefined();
    expect(policy.delay?.terms.window?.page).toBe(4);
  });

  it("keeps blank value cells, unrelated amount columns, missing medical text and conflicting dates unresolved", () => {
    const pages = sctiExtractionPages();
    const excess = pages[0].findIndex((row) => Array.isArray(row) && row[0][1] === "Standard excess:");
    pages[0].splice(excess, 1, [[42, "Field"], [300, "Value"], [465, "Notes"]],
      [[42, "Standard excess:"], [465, "NZD 999.00"]], [[42, "Journey end date"], [300, "17 January 2027"]]);
    pages[1][3] = [[42, "Cancelling or changing"], [245, "Selected"], [495, "NZD 136.53"]];
    pages[1][8] = [[42, "Cruise"]];
    pages[1].splice(9, 2);
    pages[1].push("General policy information", "Rental vehicle excess cover: Yes");
    const policy = certificate(pages);
    expect(policy.fields.standardExcess).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(policy.fields.journeyEnd).toMatchObject({ status: "conflicting", candidates: [{ value: "2027-01-16" }, { value: "2027-01-17" }] });
    expect(policy.fields.cancellationLimit).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    expect(policy.fields.cancellationPremium).toMatchObject({ status: "explicit", value: "136.53" });
    expect(policy.fields.cruise).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    expect(policy.fields.snow).toMatchObject({ status: "explicit", value: "not-selected" });
    expect(policy.fields.medicalReference.status).toBe("not-found");
    expect(resolveTravelField("rentalExcess", policy.fields.rentalExcess, undefined, policy.unsupported?.rentalExcess)).toMatchObject({
      status: "unsupported-section", evidence: [{ page: 2 }],
    });
  });

  it("recognises an attached endorsement even when its underlying policy or effective edition is unresolved", () => {
    const pages = sctiExtractionPages();
    pages[2] = pages[2].filter((row) => typeof row !== "string" || !/^(?:Underlying policy|Effective date)/.test(row));
    const policy = certificate(pages);
    expect(policy.delay?.identity.page).toBe(3);
    expect(policy.delay?.terms.voucher?.page).toBe(3);
    expect(policy.delay?.effectiveDate).toBeUndefined();
    expect(policy.delay?.underlyingPolicy).toBeUndefined();
    expect(travelDelayStatus(policy, "2026-10-14")).toBe("unverified");
  });

  it("recognises a Unicode dash between explicitly labelled insurance dates", () => {
    const pages = sctiExtractionPages();
    const row = pages[0].findIndex((entry) => Array.isArray(entry) && entry[0][1] === "Insurance start and end dates");
    pages[0][row] = [[42, "Insurance start and end dates"], [300, "14/10/2026 – 16/01/2027"]];
    expect(certificate(pages).fields.insuranceEnd).toMatchObject({ status: "explicit", value: "2027-01-16" });
  });

  it("distinguishes genuinely conflicting amounts and never treats a quote or balance as payment", () => {
    const conflict = certificate(travelCertificatePages({ conflicts: true }));
    expect(conflict.fields.paidPremium).toMatchObject({ status: "conflicting",
      candidates: [{ value: "253.00", evidence: [{ page: 2 }] }, { value: "280.00", evidence: [{ page: 2 }] }] });
    expect(resolveTravelField("paidPremium", conflict.fields.paidPremium, "NZD $253.00")).toEqual({
      value: "253.00", entered: true, evidence: [],
    });
    expect(resolveTravelField("paidPremium", conflict.fields.paidPremium, "260.00")).toEqual({ value: "260.00", entered: true, evidence: [] });
    const unpaid = certificate(travelCertificatePages({ paid: false }));
    expect(unpaid.fields.paidPremium.status).toBe("not-found");
    expect(unpaid.fields.quotedPremium).toMatchObject({ status: "explicit", value: "253.00", evidence: [{ page: 2 }] });
    expect(unpaid.fields.outstanding).toMatchObject({ status: "explicit", value: "253.00", evidence: [{ page: 2 }] });
  });

  it("ignores example amounts in a notes column and leaves unsupported options unresolved", () => {
    const pages = travelCertificatePages();
    pages[1].splice(7, 0, [[42, "Description"], [264, "Amount"], [435, "Notes"]]);
    const paid = pages[1].findIndex((row) => typeof row === "string" && row.startsWith("Total premium paid"));
    pages[1][paid] = [[42, "Total premium paid"], [435, "$999.00"]];
    pages[0].push("Base policy benefits", "Cruise cover: YES", "Rental vehicle excess cover: YES");
    const result = certificate(pages);
    expect(result.fields.paidPremium).toMatchObject({ status: "unreadable", evidence: [{ page: 2 }] });
    expect(result.fields.cruise.status).toBe("unreadable");
    expect(result.fields.rentalExcess.status).toBe("not-found");
  });

  it("recognises a labelled premium when PDF text items have merged the label and amount", () => {
    const pages = travelCertificatePages();
    pages[1][11] = "Pre-existing condition additional premium NZD $0.00";
    expect(certificate(pages).fields.medicalPremium).toMatchObject({ status: "explicit", value: "0.00", evidence: [{ page: 2 }] });
  });

  it("checks only complete premium arithmetic with explicit GST treatment", () => {
    const { fields } = certificate();
    const get = (key: typeof travelMoneyFields[number]) => {
      const field = fields[key];
      return field.status === "explicit" ? field.value : undefined;
    };
    expect(checkTravelPremium(get, "included", "excluded")).toBe("matches");
    expect(checkTravelPremium((key) => key === "gst" ? "34.00" : get(key), "included", "excluded")).toBe("mismatch");
    expect(checkTravelPremium(get, "included")).toBe("unverified");
    expect(checkTravelPremium((key) => key === "specifiedPremium" ? undefined : get(key), "included", "excluded")).toBe("unverified");
  });

  it("leaves missing, extra or mismatched endorsement editions unresolved", () => {
    expect(travelDelayStatus(certificate(travelCertificatePages({ endorsement: false })), "2026-08-04")).toBe("missing");
    expect(travelDelayStatus(certificate(travelCertificatePages({ oldIssue: true })), "2026-06-28")).toBe("unverified");
    expect(travelDelayStatus(certificate(), undefined)).toBe("unverified");
    const pages = travelCertificatePages();
    pages[2][3] = "Effective from 1 July 2027";
    expect(travelDelayStatus(certificate(pages), "2027-08-04")).toBe("unverified");
  });

  it("validates manual values and reconciles entered components with a known tax treatment", () => {
    const { fields } = certificate();
    for (const [key, draft] of [
      ["travellers", "100"], ["travellers", "0"], ["basePremium", "-1"], ["basePremium", "2.345"],
      ["cancellationLimit", "100000000"], ["journeyStart", "31/02/2026"], ["cancellation", "maybe"], ["medicalReference", "medical notes"],
    ] as const) expect(resolveTravelField(key, fields[key], draft), key).toEqual({ status: "invalid", evidence: [] });
    expect(resolveTravelField("travellers", fields.travellers, "99")).toEqual({ value: "99", entered: true, evidence: [] });
    expect(resolveTravelField("basePremium", fields.basePremium, "421.1")).toEqual({ value: "421.10", entered: true, evidence: [] });
    expect(resolveTravelField("paidPremium", fields.paidPremium, "253")).toEqual({ value: "253.00", entered: true, evidence: [] });
    expect(resolveTravelField("specifiedItems", fields.specifiedItems, "not-selected")).toEqual({
      value: "not-selected", entered: true, evidence: [],
    });
    expect(resolveTravelField("cancellation", fields.cancellation, "not-selected")).toEqual({
      value: "not-selected", entered: true, evidence: [],
    });
    const amounts: Partial<Record<typeof travelMoneyFields[number], string>> = {
      basePremium: "421.15", cancellationPremium: "117.70", paidPremium: "538.85", gst: "0.00",
    };
    const entered = { hasSource: false, hasEnteredComponents: true, unresolved: false };
    expect(checkTravelPremium((key) => amounts[key], undefined, undefined, entered)).toBe("matches");
    expect(checkTravelPremium((key) => key === "paidPremium" ? "540.00" : amounts[key], undefined, undefined, entered)).toBe("mismatch");
    expect(checkTravelPremium((key) => key === "gst" ? undefined : amounts[key], undefined, undefined, entered)).toBe("unverified");
  });

  it("distinguishes standalone medical, wording, endorsement and unsupported products", () => {
    const pages = travelCertificatePages({ attachedWording: true, medical: true });
    expect(read(pages.slice(2, 5))).toEqual({ issue: "endorsement-only" });
    expect(read([pages[5]])).toEqual({ issue: "unsupported-wording" });
    expect(read([pages[6]])).toEqual({ issue: "unsupported-medical" });
    expect(read(travelCertificatePages({ product: "International Comprehensive Annual Multi-trip" }))).toEqual({ issue: "unsupported-multi-trip" });
    expect(read([["Southern Cross Health Insurance", "Certificate of Insurance", "International Comprehensive Single Trip"]])).toEqual({ issue: "unsupported" });
    expect(read([...pages.slice(0, 5), pages[0]])).toEqual({ issue: "ambiguous" });
  });

  it("validates strict NZ dates, approved destinations and named selections in manual corrections", () => {
    expect(travelValue("journeyStart", "2/12/2026")).toBe("2026-12-02");
    expect(travelValue("journeyStart", "5 December 2026")).toBe("2026-12-05");
    expect(travelValue("journeyStart", "31/02/2026")).toBeUndefined();
    expect(travelValue("destinations", "Japan and USA")).toBe("Japan; United States");
    expect(travelValue("destinations", travelPrivateTokens[4])).toBeUndefined();
    expect(travelValue("cruise", "available")).toBeUndefined();
    expect(travelValue("totalPremium", "USD $50")).toBeUndefined();
  });
});
