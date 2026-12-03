import type { InsuranceModuleId, InsuranceSource } from "./insurance.ts";

type GlossaryReference = {
  categories: "all" | readonly InsuranceModuleId[];
  source: InsuranceSource;
};

export const insuranceGlossary = {
  premium: { categories: "all", source: "icnzPremium" },
  sumInsured: { categories: ["house", "contents", "life"], source: "icnzHouse" },
  excess: { categories: ["house", "contents", "car", "health", "travel"], source: "consumerInsurance" },
  deductible: { categories: ["house", "contents", "car", "health", "travel"], source: "consumerInsurance" },
  coverage: { categories: "all", source: "consumerInsurance" },
  exclusion: { categories: "all", source: "consumerInsurance" },
  benefitLimit: { categories: ["health", "life", "travel"], source: "consumerTravel" },
  subLimit: { categories: ["house", "contents", "health", "travel"], source: "icnzHouse" },
  waitingPeriod: { categories: ["health", "life"], source: "fmaAdvice" },
  benefitPeriod: { categories: ["life"], source: "fmaAdvice" },
  renewalDate: { categories: "all", source: "consumerInsurance" },
  schedule: { categories: "all", source: "consumerInsurance" },
  wording: { categories: "all", source: "consumerInsurance" },
  endorsement: { categories: "all", source: "consumerInsurance" },
  agreedValue: { categories: ["car"], source: "consumerCar" },
  marketValue: { categories: ["car", "house"], source: "consumerCar" },
  replacementValue: { categories: ["contents", "house"], source: "icnzHouse" },
  preExisting: { categories: ["health", "life", "travel"], source: "fmaAdvice" },
  underwriting: { categories: "all", source: "fmaAdvice" },
  beneficiary: { categories: ["life"], source: "fmaBeneficiary" },
  claim: { categories: "all", source: "icnzClaims" },
} as const satisfies Record<string, GlossaryReference>;

export type InsuranceTermId = keyof typeof insuranceGlossary;

export const guideTerms = {
  house: ["sumInsured", "excess", "renewalDate"],
  car: ["agreedValue", "marketValue", "excess"],
  contents: ["replacementValue", "subLimit", "excess"],
  health: ["benefitLimit", "excess", "preExisting", "waitingPeriod"],
  life: ["premium", "benefitPeriod", "waitingPeriod", "beneficiary"],
  travel: ["benefitLimit", "subLimit", "preExisting", "exclusion"],
} as const satisfies Record<InsuranceModuleId, readonly InsuranceTermId[]>;
