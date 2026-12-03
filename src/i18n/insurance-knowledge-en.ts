import type { InsuranceTermId } from "../config/insurance-glossary.ts";
import type { InsuranceModuleId, InsuranceSource } from "../config/insurance.ts";
import type { ProviderDistribution } from "../domain/insurance/directory.ts";

type Term = readonly [name: string, definition: string, example?: string];

export type InsuranceKnowledgeMessages = {
  explore: string;
  reader: { title: string; description: string; open: string };
  providers: {
    title: string; intro: string; name: string; category: string; all: string;
    empty: string; insurer: string; thirdParty: string; insurerBrand: string; businessDivision: string;
    distribution: Record<ProviderDistribution["kind"], string>; distributionLabel: string;
    website: string; details: string; products: string; productAndInsurer: string;
    relationship: string; distributionSource: string; checked: string; register: string; registerNote: string;
  };
  glossary: { title: string; intro: string; example: string; categories: string; all: string; terms: Record<InsuranceTermId, Term> };
  rights: { title: string; topics: readonly { title: string; body: string; sources: readonly InsuranceSource[] }[] };
  exclusions: string;
  cost: string;
  guides: Record<InsuranceModuleId, { exclusions: string; cost: string }>;
};

export const insuranceKnowledgeEn: InsuranceKnowledgeMessages = {
  explore: "Explore insurance types",
  reader: {
    title: "Understand your policy",
    description: "Read a supported AMI house insurance schedule in your browser, or use the checklist below to review your policy manually.",
    open: "Open the AMI schedule reader",
  },
  providers: {
    title: "New Zealand insurance providers",
    intro: "Examples of brands and the insurance types they offer. Select a category or search by brand or legal insurer. Product terms vary by policy.",
    name: "Brand or insurer name",
    category: "Insurance type",
    all: "All insurance types",
    empty: "No providers match. Try a different name or insurance type.",
    insurer: "Legal insurer",
    thirdParty: "This insurance is underwritten by a separate company.",
    insurerBrand: "Brand of the named legal insurer.",
    businessDivision: "Business division of the named legal insurer.",
    distribution: {
      direct: "Sold directly by the insurer", administrator: "Administered by", broker: "Available through brokers",
      adviser: "Available through advisers", issuerManager: "Issued and managed by",
    },
    distributionLabel: "Distribution",
    website: "Official website",
    details: "Details",
    products: "Product source",
    productAndInsurer: "Product and insurer source",
    relationship: "Insurer relationship source",
    distributionSource: "Distribution source",
    checked: "Sources checked",
    register: "RBNZ insurer register",
    registerNote: "The Reserve Bank register identifies licensed insurers by legal name. ICNZ and FSC are industry organisations. Financial advice licensing is a separate check.",
  },
  glossary: {
    title: "Insurance glossary",
    intro: "These are general meanings. Check the definitions in your own policy wording.",
    example: "Example",
    categories: "Relevant insurance types",
    all: "All six types",
    terms: {
      premium: ["Premium", "The amount you pay for insurance. The payment may be split into instalments.", "A policy could state an annual premium and list a separate monthly payment amount."],
      sumInsured: ["Sum insured", "The amount specified for the property or benefit. The policy explains how it applies to any payout."],
      excess: ["Excess", "The amount you may need to contribute towards an accepted claim, depending on your policy.", "A $500 excess may be deducted from an accepted $2,000 claim, leaving $1,500 before any other adjustments."],
      deductible: ["Deductible", "A term sometimes used for an excess. Check when and how the amount is applied."],
      coverage: ["Coverage", "The events, losses or benefits a policy protects against, subject to its terms."],
      exclusion: ["Exclusion", "A policy rule that removes or restricts cover for a particular event or situation."],
      benefitLimit: ["Benefit limit", "The most payable for a benefit under the specified rules. It may apply per claim, year or another period."],
      subLimit: ["Sub-limit", "A smaller cap within a larger cover limit.", "A contents policy may cap a claim for a single item of jewellery below the overall contents limit."],
      waitingPeriod: ["Waiting period", "A set time before a benefit becomes available. Check whether it starts when cover begins or when the event occurs."],
      benefitPeriod: ["Benefit period", "The period for which a benefit can be paid while you meet the policy conditions."],
      renewalDate: ["Renewal date", "The date cover is due for renewal. Check the notice for the new terms, dates and premium."],
      schedule: ["Policy schedule", "A summary of your specific policy, such as the dates, selected cover and excesses. Read it with the full wording and any amendments."],
      wording: ["Policy wording", "The detailed terms, definitions, benefits, exclusions and claim conditions that apply to the policy."],
      endorsement: ["Endorsement", "An amendment that adds, removes or changes a policy term. Check its effective date and scope."],
      agreedValue: ["Agreed value", "A value set with the insurer for the insured property, subject to the settlement terms."],
      marketValue: ["Market value", "What an asset would sell for in the relevant market. A vehicle policy may assess its value just before the loss."],
      replacementValue: ["Replacement value", "The cost of replacing an item or rebuilding insured property on the basis stated in the policy."],
      preExisting: ["Pre-existing condition", "A health condition or symptoms that arose before the date specified by the policy. The contract defines what counts."],
      underwriting: ["Underwriting", "How an insurer assesses risk and decides whether to offer cover and on what terms."],
      beneficiary: ["Beneficiary", "A person or entity entitled to receive a benefit under the policy or related legal arrangements."],
      claim: ["Claim", "A request for the insurer to pay or provide a benefit under your policy."],
    },
  },
  rights: {
    title: "Read your policy and get help",
    topics: [
      { title: "Read the documents together", body: "Use the schedule to locate your selected cover, dates and limits. Read the matching policy wording for definitions, exclusions and claims conditions. Check for endorsements that change the terms.", sources: ["consumerInsurance"] },
      { title: "Check payments and renewal", body: "Check the amount, payment frequency, any instalment charges and the period covered. Compare the renewal notice and updated wording with your existing terms, including limits, excesses and effective dates. Ask the insurer to explain changes in writing.", sources: ["consumerInsurance", "icnzPremium"] },
      { title: "Make a claim", body: "Contact your insurer promptly and ask what information it needs and whether it must approve repair or treatment first. Keep a private record of the claim, documents and decisions.", sources: ["icnzClaims", "fmaInsurance"] },
      { title: "Raise a complaint", body: "Use the provider’s complaints process first. If it remains unresolved, ask which independent dispute resolution scheme it belongs to. The FMA lists schemes including IFSO and FSCL. Check the scheme’s membership and scope before applying.", sources: ["fmaDisputes", "fscl"] },
      { title: "Find licensed financial advice", body: "For advice on what suits you, check that the adviser works for, or operates as, a licensed Financial Advice Provider. Use the FMA guidance and confirm the licence details on the Financial Service Providers Register.", sources: ["fmaAdvice", "fspr"] },
    ],
  },
  exclusions: "What may be excluded",
  cost: "What affects the premium",
  guides: {
    house: { exclusions: "Wear, gradual deterioration or damage during building work may be excluded or limited. Check any exceptions and your vacancy or renovation conditions.", cost: "The location and construction of the home, rebuild sum, excess and claims costs can affect the premium. Check changes to terms, excesses and the sum insured at renewal." },
    car: { exclusions: "Wear or mechanical failure may be excluded. Check any conditions on who may drive, licence restrictions, and use for work or deliveries.", cost: "The vehicle, cover type, driver details, claims history and excess can affect the premium. Check both the standard excess and additional driver-specific excesses." },
    contents: { exclusions: "Wear, gradual damage or belongings away from home may be excluded or limited. Check accidental damage, theft requirements and how used items are valued.", cost: "The value and location of belongings, any individually specified items, the excess and claims history can affect the premium." },
    health: { exclusions: "Pre-existing conditions or particular treatments may be excluded. Check any waiting period, treatment-specific cap and rules for approval or eligible providers.", cost: "Plan and excess choices can affect premiums. At renewal, age and changing healthcare costs may also affect what you pay." },
    life: { exclusions: "A benefit can depend on precise illness or disability definitions, exclusions and any special terms. For example, check how the policy defines inability to work.", cost: "The benefit amount, premium structure, age and underwriting can affect cost. Ask when the premium or benefit changes and what a stated level-premium period actually fixes." },
    travel: { exclusions: "Check pre-existing conditions, travel advisories, activities such as skiing, and unattended baggage. Check who is eligible and the maximum duration of each trip.", cost: "Destination, trip length, age, cover choices and any additional cover can affect the premium. Check any excess and limits for cancellation or vehicle rental." },
  },
};
