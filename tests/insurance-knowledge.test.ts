import { describe, expect, expectTypeOf, it } from "vitest";
import { guideTerms, insuranceGlossary } from "@/config/insurance-glossary";
import { insuranceModules, insuranceSources } from "@/config/insurance";
import { insuranceProviders } from "@/data/insurance/providers";
import { filterProviders } from "@/domain/insurance/directory";
import type { PageReference, PolicyDocument, PolicyField, PolicyReading } from "@/domain/insurance/policy-reader";
import { messages } from "@/i18n";

describe("insurance knowledge base", () => {
  it("associates each category guide with canonical bilingual terms", () => {
    expect(Object.keys(insuranceGlossary)).toHaveLength(21);
    for (const { id } of insuranceModules) {
      for (const term of guideTerms[id]) {
        const { categories } = insuranceGlossary[term];
        expect(categories === "all" || (categories as readonly string[]).includes(id)).toBe(true);
        expect(messages.en.insurance.knowledge.glossary.terms[term][1]).toBeTruthy();
        expect(messages.zh.insurance.knowledge.glossary.terms[term][0]).toMatch(/\p{Script=Han}/u);
      }
    }
    expect(Object.keys(messages.zh.insurance.knowledge.glossary.terms).sort())
      .toEqual(Object.keys(insuranceGlossary).sort());
    for (const source of Object.values(insuranceSources)) expect(new URL(source).protocol).toBe("https:");
  });

  it("lists fourteen distinct brands with coverage and source references", () => {
    expect(insuranceProviders.map(({ brand }) => brand)).toEqual([
      "AA Insurance", "AIA New Zealand", "AMI Insurance", "Chubb Life", "Cover-More", "Fidelity Life", "nib", "NZI",
      "Partners Life", "Southern Cross Health Insurance", "Southern Cross Travel Insurance", "State Insurance",
      "Tower Insurance", "Vero",
    ]);
    expect(new Set(insuranceProviders.map(({ id }) => id)).size).toBe(insuranceProviders.length);
    for (const provider of insuranceProviders) {
      expect(provider.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new URL(provider.website).protocol).toBe("https:");
      for (const { sources, distribution } of provider.offerings) {
        expect(new URL(sources.products).protocol).toBe("https:");
        expect(new URL(sources.insurer).protocol).toBe("https:");
        if (distribution) expect(new URL(distribution.source).protocol).toBe("https:");
      }
    }
  });

  it("binds underwriters and intermediaries to the relevant categories", () => {
    const byId = Object.fromEntries(insuranceProviders.map((provider) => [provider.id, provider]));
    for (const id of ["state", "ami"]) {
      expect(byId[id].offerings).toMatchObject([
        { insurer: "IAG New Zealand Limited", relationship: "businessDivision", categories: ["house", "contents", "car"] },
        { insurer: "Zurich Australian Insurance Limited", relationship: "thirdParty", categories: ["travel"],
          distribution: { kind: "administrator", name: "Cover-More (NZ) Ltd" } },
      ]);
    }
    expect(byId["aa-insurance"].offerings[0].insurer).toBe("AA Insurance Limited");
    expect(byId["southern-cross-health"].offerings[0].insurer).toBe("Southern Cross Medical Care Society");
    expect(byId["southern-cross-health"].offerings[0].distribution).toBeUndefined();
    expect(byId["southern-cross-travel"].offerings[0].insurer).toBe("Southern Cross Benefits Limited");
    expect(byId.tower.offerings[1]).toMatchObject({
      insurer: "TOWER Limited", categories: ["travel"],
      distribution: { kind: "issuerManager", name: "AWP Services New Zealand Limited (Allianz Partners)" },
    });
    expect(filterProviders(insuranceProviders, "ｃｏｖｅｒ-more   zurich", "travel")).toEqual([byId["cover-more"]]);
    expect(filterProviders(insuranceProviders, "Zurich", "house")).toEqual([]);
    expect(filterProviders(insuranceProviders, "State IAG", "travel")).toEqual([]);
    expect(filterProviders(insuranceProviders, "  ", "")).toEqual(insuranceProviders);
  });
});

describe("synthetic policy reader contract", () => {
  const doc = { id: "fictional-1", kind: "schedule" } satisfies PolicyDocument;
  const evidence = [{ document: doc, page: 2, excerpt: "Demo building limit" }] satisfies [PageReference];

  it("keeps evidence and confirmation attached to category-specific fields", () => {
    const reading = {
      documents: [doc],
      category: "house",
      classification: { status: "explicit", value: "house", userReview: "pending", evidence },
      fields: { premium: { status: "not-found", searched: [doc] } },
      details: { buildingSumInsured: { status: "explicit", value: { currency: "NZD", amount: "100.00" }, evidence, userReview: "confirmed" } },
    } satisfies PolicyReading;
    expect(reading.details.buildingSumInsured.evidence[0].page).toBe(2);
    expect(reading.fields.premium).not.toHaveProperty("value");
    expect(reading.fields).not.toHaveProperty("exclusions");
    expectTypeOf<{ valuation: string }>().not.toExtend<Extract<PolicyReading, { category: "house" }>["details"]>();
  });

  it("models unresolved and derived values without imposing a numeric confidence score", () => {
    const candidates = [{ value: "Demo A", evidence }, { value: "Demo B", evidence }] as const;
    const fields = [
      { status: "calculated", value: "12.00", method: "12 equal instalments", evidence, userReview: "pending" },
      { status: "requires-confirmation", reason: "Fictional label unclear" },
      { status: "conflicting", candidates },
    ] satisfies PolicyField<string>[];
    expect(fields.map(({ status }) => status)).toEqual(["calculated", "requires-confirmation", "conflicting"]);
    expectTypeOf<{ status: "explicit"; value: string; userReview: "confirmed" }>().not.toExtend<PolicyField<string>>();
  });
});
