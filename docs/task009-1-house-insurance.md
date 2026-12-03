# Task 009.1 · House policy review and quote comparison

This report records the original implementation. Task 012.2 removed quote comparison and retained manual policy review. See the [Task 012.2 report](Task012.2_House_Insurance_UX_and_Extraction_Report.md).

The English and Simplified Chinese house routes support manual building-policy
review and compare up to five alternatives against the current policy. Keep
premiums on the same annual basis, including applicable taxes, levies and fees.
Differences are calculated in whole cents. The results show different, missing
and conditional terms before the premium difference. They do not rank policies.
An excess expressed as a percentage or dependent on the event belongs in notes
unless the same event can be compared as a fixed amount.

Enter an insurer and product by name, followed by sum insured, standard excess
and optional annual premium. All five can be skipped. Each has contextual help.
The review button shows the entered values and, when a valid annual premium is
present, monthly and weekly averages based on 12 months and 52 weeks. The
comparison reads the same values as a read-only reference and updates as they
change. Its results include annual and monthly equivalent differences.
Event cards explain general coverage questions and show **Coverage not yet
verified** for the policy named by the user.
Optional event notes show the visitor's own reading only after a wording version
and clause or evidence reference have been entered. Neither the selector nor
the notes verifies a claim. Quote date, hazard excess and other comparison
conditions are in optional Advanced Details. User entries stay in temporary
page state. No uploads, personalised quote requests or insurer coverage
records are used.

Previously checked product-name references from 20 November 2026 include AA Insurance's
[Home Insurance wording](https://www.aainsurance.co.nz/manage-policy/policy-documents/home-insurance-policy-document)
identifies an edition for new and renewing policies starting on or after
1 July 2026. [Tower's house insurance page](https://www.tower.co.nz/house-insurance/)
lists its three cover levels. These examples confirm published names. Users
can type any insurer or product. The app does not apply a wording version or
provider clause based on a typed name.

## Sources checked 20 November 2026 NZ time

| Source | Reference checked | Decision |
| --- | --- | --- |
| [Natural Hazards Commission · About NHCover](https://www.naturalhazards.govt.nz/insurance-and-claims/about-nhcover/) | Understand your insurance cover, Natural hazards you’re covered for, and Cover for your home and land. The NHI Act applies to damage first occurring from 1 July 2024. | General scheme facts are source-checked. The building layer for eligible hazards and the land-only application for storm or flood are distinguished. An individual property or loss has not been assessed. |
| [ICNZ · House and contents](https://www.icnz.org.nz/individuals/house-contents/) and [Making a claim](https://www.icnz.org.nz/individuals/making-a-claim/) | Sum insured, settlement, temporary accommodation and gradual damage guidance. | Supports questions to ask. Actual limits, excesses and optional benefits depend on the wording and schedule. |
| [ICNZ · Common exclusions](https://www.icnz.org.nz/individuals/consumer-guides/common-exclusions-for-house-contents-or-personal-vehicle-insurance-policies/) | House insurance examples, including wear, gradual deterioration and construction. | Supports general prompts. Exclusions vary by contract. |
| [AMI · Landlord’s Home and Contents policy wording](https://www.ami.co.nz/content/dam/insurance-brands-nz/ami/nz/en/documents/landlord/ami-landlords-home-and-contents-insurance-policy-wording-ami1714-2-0526.pdf) | Document AMI1714/2 05/26. Section 1, rental home and automatic benefit for hidden gradual damage, p. 18. Check the occupancy conditions and applicable limits. | Example of why the policy version and clause matter. Source inspected only. No independent coverage or rights receipt and no public insurer-specific conclusions. |

The cited URL and section serve as research references here. No insurer PDF,
screenshot or independent evidence receipt was created or copied into this
repository. Before publishing insurer-specific conclusions, collect permitted
official wording and a matching schedule or official disclosure of applicability,
record the version and exact clause, bind the archive and independent review,
and confirm publication rights.

## Indicative prices pending

- [Treasury / Finity · November 2025 residential insurance study](https://www.treasury.govt.nz/sites/default/files/2026-02/insurance-data-collection-report-nov25.pdf).
  Background and Context, pp. 6–8, describes October 2025 quotes for 3,510
  profiles, seven websites across four underwriters, geographic groups, rebuild
  sums and building characteristics. Default excesses and cover options differ
  by insurer and the regional summaries aggregate varying quotes. It supports
  market research. The figures are historical and the report asserts Finity
  copyright. Permission to reuse the figures for an OpenBill benchmark is unconfirmed.
- [Consumer NZ · February 2026 release](https://www.consumer.org.nz/about-us/media-releases/insurance-premiums-soar-but-big-savings-can-still-be-made)
  describes the 2025 house-and-contents survey across six centres, including a
  comparison at matched sum insured and excess. The public release does not
  provide a full comparable building-only dataset with exact quote dates,
  product cover, and provider counts per price range. Redistribution permission
  is unconfirmed under the [published terms](https://www.consumer.org.nz/about-us/terms-and-conditions).
- [Reserve Bank · Financial Stability Report, May 2026](https://www.rbnz.govt.nz/-/media/project/sites/rbnz/files/publications/financial-stability-reports/2026/may/financial-stability-report-may-2026.pdf).
  The insurance affordability discussion gives a national annual average for
  domestic buildings. It does not specify like-for-like quote ranges by
  location, rebuild limit, excess and coverage. The average is market context.

To publish a benchmark, document the observation date, geography, property
type, rebuild limit, excess, coverage level, sample size and represented
providers, source and permission for the planned reuse. Keep benchmark and
manual quote results independent.
