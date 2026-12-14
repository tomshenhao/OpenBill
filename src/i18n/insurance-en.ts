import { insuranceKnowledgeEn } from "./insurance-knowledge-en.ts";
import type { InsuranceModuleId, InsuranceSource } from "../config/insurance.ts";

export type InsuranceMessages = {
  knowledge: typeof insuranceKnowledgeEn;
  title: string;
  intro: string;
  directoryNote: string;
  guideOnly: string;
  back: string;
  coverHeading: string;
  termsHeading: string;
  reviewHeading: string;
  plannedHeading: string;
  sourcesHeading: string;
  sources: Record<InsuranceSource, string>;
  modules: Record<InsuranceModuleId, {
    title: string;
    summary: string;
    cover: readonly string[];
    terms: readonly string[];
    review: readonly string[];
    planned: string;
  }>;
};

export const insuranceEn: InsuranceMessages = {
  knowledge: insuranceKnowledgeEn,
  title: "Understanding insurance in New Zealand",
  intro: "Understand what your insurance covers, what you pay for, and the important terms to check in your policy.",
  directoryNote: "Use the House Insurance guide to review your policy manually, or choose House, Car, Contents or Travel to read a supported PDF privately.",
  guideOnly: "General information only. Calculators and policy comparisons are planned.",
  back: "All insurance guides",
  coverHeading: "What it may cover",
  termsHeading: "Terms to check",
  reviewHeading: "How to review your policy",
  plannedHeading: "Planned features",
  sourcesHeading: "New Zealand information sources",
  sources: {
    icnzHouse: "ICNZ | House and contents",
    icnzExclusions: "ICNZ | Common exclusions",
    icnzPremium: "ICNZ | What makes up your premium",
    icnzClaims: "ICNZ | Making a claim",
    fmaDisputes: "FMA | Disputes and consumer protection",
    fmaBeneficiary: "FMA | Key insurance terms",
    fspr: "Companies Office | Search the Financial Service Providers Register",
    fscl: "FSCL | Making a complaint",
    icnzMembers: "Insurance Council of New Zealand | Members",
    fsc: "Financial Services Council | Membership",
    rbnz: "Reserve Bank of New Zealand | Register of Licensed Insurers",
    healthRenewal: "Southern Cross Health Insurance | Policy renewal",
    travelPremium: "Cover-More | Travel insurance cost factors",
    aiaWordings: "AIA | Policy wordings",
    consumerInsurance: "Consumer Protection · Understanding insurance",
    naturalHazards: "Natural Hazards Commission · Natural hazards cover",
    consumerCar: "Consumer Protection · Car insurance",
    sortedTypes: "Sorted · Types of insurance",
    fmaInsurance: "Financial Markets Authority · Insurance",
    fmaAdvice: "Financial Markets Authority · Getting insurance advice",
    publicHealth: "Immigration New Zealand · Who can get public health care",
    safeTravel: "SafeTravel (MFAT) · Travel insurance",
    consumerTravel: "Consumer Protection · Travel insurance",
  },
  modules: {
    house: {
      title: "House Insurance",
      summary: "House insurance can cover the building and eligible fixtures. For furniture and other movable belongings, check contents insurance.",
      cover: [
        "Check which buildings and fixtures are included, such as a garage, and whether temporary accommodation is covered after a claim.",
        "In New Zealand, private house insurance that includes fire cover can also provide natural hazards cover through the Natural Hazards Commission. Check how it works alongside your policy.",
      ],
      terms: [
        "Sum insured and how the insurer settles rebuild claims, including any separate limits.",
        "The excess for each event and conditions for renovations, vacancy or gradual damage.",
      ],
      review: [
        "Check the building details on your policy schedule against the home as it stands today.",
        "Check whether your rebuild allowance includes demolition, professional fees and site work. A sale price includes land and is a different measure.",
        "Ask how your policy and natural hazards cover would apply to the same event.",
      ],
      planned: "A rebuild-cost checklist and more ways to review insured events, limits and excesses.",
    },
    car: {
      title: "Car Insurance",
      summary: "Car insurance can cover damage you cause to someone else's vehicle or property. Some policies also cover damage to or theft of your own car.",
      cover: [
        "Third Party Only generally covers liability for damage to other people's property.",
        "Third-party fire and theft can add those risks for your car. Comprehensive cover can also include accidental damage to your car.",
      ],
      terms: [
        "Agreed value is set with the insurer. Market value depends on what the car was worth just before the loss.",
        "Check driver restrictions, excesses, modifications, and whether work or delivery use is covered.",
      ],
      review: [
        "Check that regular drivers, how you use the car and any modifications are reflected in your policy.",
        "Check what the insurer would pay if the car were written off, and which excess you would pay.",
        "Check the cover type and whether claims use agreed or market value.",
      ],
      planned: "Evaluate AMI Car Insurance Policy Schedule layouts with approved non-personal specimens.",
    },
    contents: {
      title: "Contents Insurance",
      summary: "Contents insurance protects belongings, such as furniture, clothing and electronics, if they are lost or damaged in an event your policy covers. Renters and homeowners can both use it.",
      cover: [
        "Check which events are covered at home, including theft and fire, and whether cover extends to belongings taken away from home.",
        "Some policies pay to replace an item. Others account for its age or condition. A policy can use different bases for different items.",
      ],
      terms: [
        "Total contents limit, per-item limits and which valuables need to be listed separately.",
        "The excess, exclusions for out-of-home loss and whether the policy covers belongings in storage.",
      ],
      review: [
        "Make a room-by-room inventory privately and estimate what it would cost to replace ordinary items.",
        "Check jewellery, bikes and electronics against category limits. Ask which items need to be listed separately.",
        "Check who in the household is covered and whether cover continues during a move or while items are in storage.",
      ],
      planned: "Evaluate more contents certificate and schedule layouts with approved non-personal specimens.",
    },
    health: {
      title: "Health Insurance",
      summary: "Private health insurance helps pay for eligible private healthcare. What you can access through the public health system depends on your circumstances and is separate from your policy.",
      cover: [
        "Depending on the plan, cover may include private hospital treatment or surgery, specialist visits and diagnostic tests.",
        "Check whether consultations or tests are covered on their own or only as part of a covered treatment.",
      ],
      terms: [
        "Pre-existing condition rules, waiting periods and treatment exclusions.",
        "Annual or treatment limits, excesses, approved providers and any requirement to get approval before treatment.",
      ],
      review: [
        "Use your policy wording to check the services you expect to use and what you would pay towards them.",
        "Check how to get a treatment approved and whether the provider you would use is eligible.",
        "Before replacing cover, get written confirmation of any new exclusions or changes to cover you already have.",
      ],
      planned: "A comparison by treatment category, limits, excesses, waiting periods and approval rules.",
    },
    life: {
      title: "Life Insurance",
      summary: "Life insurance usually pays a lump sum when the insured person dies. The payment can help the people who depend on their income meet costs such as housing, debts or everyday expenses.",
      cover: [
        "Check the amount payable on death and when cover ends. Some policies can pay part or all of the benefit early for a terminal illness that meets their definition.",
        "Trauma or critical illness cover can pay for a condition defined in the policy. Total and permanent disability cover can pay if a disability meets the policy definition.",
        "Income protection may pay regularly if illness or injury stops you working. Mortgage repayment cover may help with eligible repayments. Check the waiting and benefit periods.",
      ],
      terms: [
        "Sum insured, policy expiry, exclusions and any changes to premiums or cover over time.",
        "Who owns the policy and who would receive the benefit under the policy and ownership arrangements.",
      ],
      review: [
        "Check the benefit amount, when cover starts and ends, and who can receive payment.",
        "Check when any waiting period starts, how long benefits can last and which conditions apply during that period.",
        "If a change to your policy is proposed, ask for written confirmation of when new exclusions take effect.",
      ],
      planned: "A life-cover needs worksheet and a comparison of benefit definitions, policy expiry and premium structure.",
    },
    travel: {
      title: "Travel Insurance",
      summary: "Travel insurance can help with covered costs before or during a trip. The destination, travel dates and activities can change what your policy covers.",
      cover: [
        "For overseas travel, check emergency medical treatment, evacuation and return to New Zealand.",
        "Depending on the policy, cancellation, delays, lost belongings or rental vehicle excess may also be covered.",
      ],
      terms: [
        "Destination and duration limits, treatment of travel advisories, and exclusions for activities or pre-existing conditions.",
        "Medical, cancellation and baggage limits, excesses, and emergency assistance requirements.",
      ],
      review: [
        "Check all travellers, destinations, transit stops and dates against the policy.",
        "Match your planned activities and non-refundable bookings to cover limits and exclusions. Check card-provided cover activation rules if relevant.",
        "Keep the insurer's emergency contact details handy and check when you need to contact them before arranging treatment or transport.",
      ],
      planned: "Evaluate additional travel certificate layouts and endorsement editions with approved non-personal specimens.",
    },
  },
};
