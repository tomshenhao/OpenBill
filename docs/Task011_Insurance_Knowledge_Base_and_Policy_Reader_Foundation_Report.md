# Task 011 · Insurance Knowledge Base and Policy Reader Foundation

## Existing implementation and scope

Reviewed the [README](../README.md), [roadmap](../ROADMAP.md), [Task 009 guides](task009-insurance.md), [Task 009.1 house tool](task009-1-house-insurance.md), route and locale registries, existing insurance tests, electricity and Watercare reports, and the [data policy](data-policy.md). Task 009 supplied bilingual static guides and Task 009.1 supplied a separate house-policy review and user-entered quote tool. Task 011 keeps those entry points and the house tool, and adds educational content alongside them. The electricity and Watercare review patterns informed the use of source links, evidence labels and the future local-only design.

| Existing ID | English guide | Simplified Chinese guide | Added educational scope |
| --- | --- | --- | --- |
| `house` | House Insurance | 房屋保险 | Building versus belongings, rebuild versus market value, limits, natural hazards and renewal |
| `car` | Car Insurance | 汽车保险 | Three cover types, valuation, excess, drivers and use restrictions |
| `contents` | Contents Insurance | 家财保险 | Replacement and present-value settlement, valuables, limits and accidental damage |
| `health` | Health Insurance | 医疗保险 | Treatment categories, public health eligibility, waiting periods and costs |
| `life` | Life Insurance | 人寿保险 | Trauma, income protection, permanent disability and mortgage repayment cover within the existing guide |
| `travel` | Travel Insurance | 旅行保险 | Medical and trip benefits, rental excess, eligibility and exclusions |

The brief's “Vehicle” and “Life and Personal Protection” correspond to the existing `car` and `life` categories. Their routes and guide titles remain in use. Other vehicle types and standalone personal-protection tools are outside this pass.

## Knowledge base and directory

`/insurance/` and `/zh/insurance/` provide shortcuts to the six guides, consumer help, an alphabetical directory, and the 21-term glossary. The policy reader section has planned status and points readers to the manual reading checklist. All six guides share coverage, exclusions, premium factors, policy checks, glossary terms and sources. The glossary reuses the same terms on the category pages. Chinese entries include the English policy terms for lookup. The existing locale routing supplies the document languages and metadata.

The directory is a sample of four brand entries spanning all six categories. Search uses brand or insurer name and combines with the category filter in temporary page state. The table below records the checked legal roles and product scope. Each legal insurer was checked by exact name against the [RBNZ Register of Licensed Insurers](https://www.rbnz.govt.nz/regulation-and-supervision/cross-sector-oversight/registers-of-entities-we-regulate/register-of-licensed-insurers) on **2 December 2026 NZ time**. The register applies to the named insurer. The [ICNZ member list](https://www.icnz.org.nz/about/our-members/) and [FSC membership page](https://www.fsc.org.nz/membership) were consulted for industry context. Financial Advice Provider licensing is a separate FMA and FSPR check.

| Brand | Legal insurer | Scope and distribution shown | Provider evidence checked 2 December 2026 NZ time |
| --- | --- | --- | --- |
| AA Insurance | AA Insurance Limited | House, contents and car under its own brand. Direct sales | [Policy document index](https://www.aainsurance.co.nz/manage-policy/policy-documents), [company information](https://www.aainsurance.co.nz/about-us), [corporate report, p. 3](https://www.aainsurance.co.nz/documents/AAInsurance_2024_Sustainability_Report.pdf#page=3) |
| AIA | AIA New Zealand Limited | Life. Distribution field omitted | [NZ life insurance page, including underwriter disclosure](https://www.aia.co.nz/en/our-products/life-insurance.html) |
| Cover-More | Zurich Australian Insurance Limited | Travel. Administered by Cover-More (NZ) Ltd, with Zurich identified separately as the underwriter | [NZ travel products](https://www.covermore.co.nz/), [about and underwriting disclosure](https://www.covermore.co.nz/about) |
| Southern Cross Health Insurance | Southern Cross Medical Care Society | Health. Distribution field omitted | [NZ health insurance](https://www.southerncross.co.nz/society/buying-health-insurance), [group entity and trading information](https://www.southerncross.co.nz/about-southern-cross) |

The [source records](../data/insurance/providers.json) preserve URLs and dates. The data boundary checks HTTPS URLs, dates, category IDs and the presence of a distribution source when distribution is stated. The directory records examples of product categories and legal relationships. It gives no insurer-level coverage conclusions, ratings, quotes or purchase recommendations.

## Official source inventory

Checked **2 December 2026 NZ time**. These references support the educational statements indicated. No third-party source captures or wording files were archived or redistributed. The sources are listed in the [insurance source registry](../src/config/insurance.ts); any future reuse of copyrighted evidence must follow the repository rights process.

| Source | Statement supported |
| --- | --- |
| [Consumer Protection · Insurance](https://www.consumerprotection.govt.nz/help-product-service/managing-money/insurance), [Car](https://www.consumerprotection.govt.nz/help-product-service/cars/paying-registering-insuring-car/car-insurance), [Travel](https://www.consumerprotection.govt.nz/help-product-service/travel-and-events/travel-insurance) | Reading documents, cover and excess, motor product types and valuation, examples of travel benefits and limitations |
| [Natural Hazards Commission · About NHCover](https://www.naturalhazards.govt.nz/insurance-and-claims/about-nhcover/) | Natural hazard protection alongside eligible private building cover |
| [ICNZ · House and contents](https://www.icnz.org.nz/individuals/house-contents/), [common exclusions](https://www.icnz.org.nz/individuals/consumer-guides/common-exclusions-for-house-contents-or-personal-vehicle-insurance-policies/), [premiums](https://www.icnz.org.nz/what-makes-up-your-premium/), [renewal guides](https://www.icnz.org.nz/individuals/consumer-guides/), [claims](https://www.icnz.org.nz/individuals/making-a-claim/) | Sum insured and rebuild costs, settlement limits, possible exclusions, factors affecting premiums, renewal checks and claim steps |
| [Sorted · Insurance types](https://sorted.org.nz/guides/protecting-wealth/insurance-types/), [Immigration NZ · Public health eligibility](https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/health-requirements/who-can-get-public-health-care/), [Southern Cross · Policy renewal](https://sc-society.southerncross.co.nz/society/Info-hub/Members-hub/Managing-your-policy/Policy-renewal) | Personal insurance types, distinction from access to publicly funded healthcare, health premium factors with a provider example |
| [FMA · Insurance](https://www.fma.govt.nz/consumer/everyday-finance/insurance/), [FMA · Insurance advice](https://www.fma.govt.nz/consumer/getting-advice/insurance-advice/), [AIA · Wording index](https://www.aia.co.nz/en/help-support/enhancements-and-policy-information.html) | Personal protection options, benefit definitions and periods, examples of distinct mortgage and income protection documents, routes to advice |
| [MFAT SafeTravel · Insurance](https://www.safetravel.govt.nz/before-you-go/general-advice/travel-insurance), [Cover-More · Cost factors](https://www.covermore.co.nz/travel-insurance/seniors-travel-insurance) | Eligible travel, itinerary and activity checks, examples of factors that affect travel premiums |
| [FMA · Consumer disputes](https://www.fma.govt.nz/consumer/everyday-finance/disputes-and-consumer-protection/), [FSCL](https://fscl.org.nz/), [Companies Office · Search FSPR](https://fsp-register.companiesoffice.govt.nz/help-centre/getting-started-on-the-register/searching/) | Complaints process, independent dispute schemes including IFSO and FSCL, register checks. IFSO's site rejected the verification fetch, so the UI uses the FMA's scheme list |
| [FMA · Key terms](https://www.fma.govt.nz/business/legislation/conduct-of-financial-institutions-cofi-legislation/key-terms-under-the-cofi-regime/), [FMA · Talking about money online](https://www.fma.govt.nz/library/articles/talking-about-money-online/) | Beneficiary context, factual information versus product opinions or recommendations |
| [Privacy Commissioner · Principle 1](https://www.privacy.org.nz/privacy-principles/1/), [privacy risk assessment](https://www.privacy.org.nz/responsibilities/poupou-matatapu-doing-privacy-well/assessing-risk/) | Necessity and purpose limitation, and privacy impact assessment before collecting sensitive information |

## Policy Reader design, privacy and advice boundary

The [TypeScript contract](../src/domain/insurance/policy-reader.ts) models document kinds, an unresolved classification, category-specific fields, physical page references and the five evidence states. Explicit and calculated values require evidence. Competing values preserve their separate evidence. Confirmation refers to checking a value against the document. Empty or unsuccessful extraction leaves coverage unresolved.

The [implementation proposal](task011-policy-reader-proposal.md) describes the supported-document approach, local worker architecture, threat model and design-level privacy impact assessment. The first candidate is a single version of a selectable-text house policy schedule. Document parsing would need positive layout recognition, explicit field checks, a completed privacy assessment, resource limits, a review of parser isolation, and browser tests of clearing and outbound blocking. Devtools, extensions, OS reports and memory retention beyond app control are residual risks.

The knowledge base explains policy terms and where to ask questions. The proposed reader would transcribe source facts, show transparent arithmetic and surface unresolved questions. Personal purchase, switching, cancellation and adequacy decisions, and predictions about a claim, are outside the design. Review both wording and interaction design against the FMA guidance before enabling the reader.

## Tests and screenshots

- `npm run check` passed ESLint, strict TypeScript, 380 tests across 25 files, and all data validators.
- `npm run build` passed and generated the static routes. A production output scan found no Pricing Lab, pilot or local source-loader markers.
- `npm run test:e2e` passed all 120 tests across desktop and mobile Chromium. Coverage includes the bilingual insurance guides, directory filters, keyboard navigation, automated axe checks, local-data boundaries, and the Electricity, Water and Mortgage regressions. The Pricing Lab, pilot endpoint and local source file returned 404 in both projects.
- The Windows sandbox initially returned `spawn EPERM` when Next.js and Vitest started workers. The successful runs used the authorised local process access.

Local visual checks covered the English overview and Travel directory filter and the Simplified Chinese mobile Life guide.

## Remaining limitations and next task

Directory coverage is selective. Distribution fields appear only where checked evidence is included. The information can change, so future updates should recheck provider disclosures and the register. Category descriptions are educational examples; individual contract terms depend on the applicable documents. Independent insurance, privacy and translation review remains separate from these local software checks.

The next task would obtain an appropriate specimen and prototype a browser-only extraction worker against synthetic cases. The proposal lists acceptance checks. Task 011 leaves the reader at the design stage.

Implementation and verification took place locally. No commit, push, pull request, merge or deployment was performed.
