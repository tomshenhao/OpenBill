import type { InsuranceModuleId } from "../../config/insurance.ts";

export type PolicyDocumentKind =
  | "schedule" | "renewal-notice" | "premium-statement" | "wording"
  | "endorsement" | "certificate" | "unknown";

// A session-local identifier, never an original filename or policy number.
export type PolicyDocument = { id: string; kind: PolicyDocumentKind };
export type PageReference = {
  document: PolicyDocument;
  page: number; // One-based physical PDF page. Validate at the extraction boundary.
  excerpt: string;
};

type Evidence = readonly [PageReference, ...PageReference[]];
type UserReview = "pending" | "confirmed" | "disputed";
type Candidate<T> = { value: T; evidence: Evidence };

export type PolicyField<T> =
  | ({ status: "explicit"; userReview: UserReview } & Candidate<T>)
  | ({ status: "calculated"; userReview: UserReview; method: string } & Candidate<T>)
  | { status: "requires-confirmation"; reason: string; candidate?: Candidate<T> }
  | { status: "not-found"; searched: readonly PolicyDocument[] }
  | { status: "unreadable"; evidence: Evidence }
  | { status: "conflicting"; candidates: readonly [Candidate<T>, Candidate<T>, ...Candidate<T>[]] };

export type PolicyMoney = { currency: string; amount: string }; // ISO currency and exact decimal string
export type PolicyDate = `${number}-${number}-${number}`; // Calendar validity requires runtime validation.
export type PaymentFrequency = "weekly" | "fortnightly" | "monthly" | "quarterly" | "half-yearly" | "annually" | "one-off" | "other";
export type PolicyDuration = { count: number; unit: "day" | "week" | "month" | "year"; startsFrom?: string };
export type PolicyLimit = { appliesTo: string; amount: PolicyMoney; basis?: string };
export type PolicyExcess = { appliesTo: string } & (
  | { kind: "fixed"; amount: PolicyMoney }
  | { kind: "percentage"; percent: string; basis: string }
  | { kind: "conditional"; terms: string }
);

type PolicyFields = {
  insurer: PolicyField<string>;
  product: PolicyField<string>;
  startDate: PolicyField<PolicyDate>;
  endDate: PolicyField<PolicyDate>;
  renewalDate: PolicyField<PolicyDate>;
  premium: PolicyField<PolicyMoney>;
  paymentFrequency: PolicyField<PaymentFrequency>;
  annualisedPremium: PolicyField<PolicyMoney>;
  benefits: readonly PolicyField<string>[];
  benefitLimits: readonly PolicyField<PolicyLimit>[];
  excesses: readonly PolicyField<PolicyExcess>[];
  exclusions: readonly PolicyField<string>[];
  specialConditions: readonly PolicyField<string>[];
};

type CategoryFields = {
  house: { buildingSumInsured: PolicyField<PolicyMoney>; rebuildBasis: PolicyField<string> };
  contents: { contentsSumInsured: PolicyField<PolicyMoney>; settlementBasis: PolicyField<string>; specifiedItemLimits: readonly PolicyField<PolicyLimit>[] };
  car: { valuation: PolicyField<"agreed" | "market" | "other">; vehicleValue: PolicyField<PolicyMoney>; driverConditions: readonly PolicyField<string>[] };
  health: { treatmentLimits: readonly PolicyField<PolicyLimit>[]; waitingPeriods: readonly PolicyField<PolicyDuration>[]; priorApproval: PolicyField<string> };
  life: { benefitAmount: PolicyField<PolicyMoney>; premiumStructure: PolicyField<string>; waitingPeriod: PolicyField<PolicyDuration>; benefitPeriod: PolicyField<PolicyDuration> };
  travel: { destinations: readonly PolicyField<string>[]; tripDurationLimit: PolicyField<PolicyDuration>; cancellationLimit: PolicyField<PolicyLimit>; eligibility: PolicyField<string> };
};

type ClassifiedPolicy = {
  [Category in InsuranceModuleId]: {
    classification: Extract<PolicyField<InsuranceModuleId>, { status: "explicit" }> & { value: Category };
    category: Category;
    details: Partial<CategoryFields[Category]>;
  }
}[InsuranceModuleId];

type UnclassifiedPolicy = {
  classification: Extract<PolicyField<InsuranceModuleId>, { status: "requires-confirmation" | "not-found" | "conflicting" }>;
  category: "unknown";
  details?: never;
};

export type PolicyReading = {
  documents: readonly [PolicyDocument, ...PolicyDocument[]];
  fields: Partial<PolicyFields>;
} & (ClassifiedPolicy | UnclassifiedPolicy);
