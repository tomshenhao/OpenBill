import { parseNzdCents } from "../nzd.ts";

export const houseEventGroups = {
  natural: ["earthquake", "flood", "storm", "landslide", "otherHazards"],
  accidental: ["fire", "malicious", "burglary", "accidental", "suddenWater", "gradualWater"],
} as const;
export type HouseEvent = (typeof houseEventGroups)[keyof typeof houseEventGroups][number];

export const evidenceStates = ["unverified", "covered", "excluded", "conditional"] as const;
export type EvidenceState = (typeof evidenceStates)[number];
export const settlementBases = ["replacement", "indemnity", "other"] as const;
export type SettlementBasis = (typeof settlementBases)[number];
export const coverProviders = ["private", "nhcover", "both"] as const;
export type CoverProvider = (typeof coverProviders)[number];

// This is a status for personal notes only. It does not establish provider coverage.
export function reviewedEventState(state: EvidenceState, wordingVersion: string, reference: string): EvidenceState {
  return wordingVersion.trim() && reference.trim() ? state : "unverified";
}

export const basicHouseAmounts = ["sumInsured", "standardExcess", "premium"] as const;
type HouseAmount = (typeof basicHouseAmounts)[number];

export type ManualHousePolicy = Record<HouseAmount, string> & {
  insurer: string;
  product: string;
  settlement: SettlementBasis | "";
};

export const emptyManualHousePolicy: ManualHousePolicy = {
  insurer: "", product: "", premium: "", sumInsured: "", standardExcess: "", settlement: "",
};

export function houseAmountInvalid(field: HouseAmount, value: string, cents = parseNzdCents(value)): boolean {
  return value.trim() !== "" && (cents === null || ((field === "premium" || field === "sumInsured") && cents === 0));
}

export function readManualHousePolicy(policy: ManualHousePolicy) {
  const amounts = {
    premium: parseNzdCents(policy.premium),
    sumInsured: parseNzdCents(policy.sumInsured),
    standardExcess: parseNzdCents(policy.standardExcess),
  };
  const invalid = basicHouseAmounts.filter((key) => houseAmountInvalid(key, policy[key], amounts[key]));
  for (const key of invalid) amounts[key] = null;
  return { amounts, invalid };
}

export function housePremiumEquivalents(annualCents: number) {
  return { monthly: Math.round(annualCents / 12), weekly: Math.round(annualCents / 52) };
}

export function formatHouseMoney(cents: number, locale: string) {
  const amount = new Intl.NumberFormat(locale, { useGrouping: true, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `NZ$${amount.format(cents / 100)}`;
}
