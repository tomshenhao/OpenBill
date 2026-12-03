# Task 011.1 · Insurance Provider Directory Expansion and List View

## Scope and interface

The directory on `/insurance/` and `/zh/insurance/` grew from four to fourteen brands. The existing insurance hub, six category guides, glossary, consumer resources and manual house-policy tools remain in place. The homepage already described guides, provider lookup and policy terms. This task aligned the insurance hub introduction and generated module summary with that wording. The house-policy page still contains its existing manual quote controls and calculations.

Desktop rows show the brand, its verified insurance types, an official website link and a Details button. On mobile the same list stacks vertically. Details open on demand and show insurance types grouped by underwriting arrangement, with the legal insurer, a distributor or administrator where sourced, evidence links and the check date. The buttons have accessible names and announce whether their details are expanded.

Search accepts brand or legal insurer names and combines with the category filter in temporary component state. Insurer searches apply to the selected category, so Zurich does not match a State or AMI house offering. The directory contains educational product categories and relationship disclosures. It does not display prices, rankings, ratings or affiliate links.

## Verified brands and source inventory

Checked **2 December 2026 NZ time**. Each legal entity shown was matched by name to the [Reserve Bank Register of Licensed Insurers](https://www.rbnz.govt.nz/regulation-and-supervision/cross-sector-oversight/registers-of-entities-we-regulate/register-of-licensed-insurers). The register supports licensing by entity. The provider documents and disclosures below support the individual product and underwriting claims. Website URLs and category-specific source records are in the [directory data](../data/insurance/providers.json).

| Brand | Verified categories and legal underwriting entity | Official sources and roles checked |
| --- | --- | --- |
| AA Insurance | House, contents, car — AA Insurance Limited | [Policy documents](https://www.aainsurance.co.nz/manage-policy/policy-documents), [2025 climate statement, PDF p. 10](https://www.aainsurance.co.nz/documents/AAInsurance_2025_Climate_Statement.pdf#page=10). The statement identifies direct sales and self-underwriting. |
| AIA New Zealand | Health, life — AIA New Zealand Limited | [Private health](https://www.aia.co.nz/en/our-products/health-insurance/private-health-insurance.html), [life](https://www.aia.co.nz/en/our-products/life-insurance.html). Both product pages identify the underwriter. |
| AMI Insurance | House, contents, car — IAG New Zealand Limited. Travel — Zurich Australian Insurance Limited | [AMI products](https://www.ami.co.nz/), [division and general insurance disclosure](https://www.ami.co.nz/about), [travel disclosure](https://www.ami.co.nz/travel-insurance). Cover-More (NZ) Ltd administers the travel product. |
| Chubb Life | Life — Chubb Life Insurance New Zealand Limited | [NZ life products and underwriting disclosure](https://www.chubb.com/nz-en/personal/life-insurance.html). |
| Cover-More | Travel — Zurich Australian Insurance Limited | [NZ travel products](https://www.covermore.co.nz/), [administrator and underwriting disclosure](https://www.covermore.co.nz/about). Cover-More (NZ) Ltd administers the product. |
| Fidelity Life | Life — Fidelity Life Assurance Company Limited | [Life cover and adviser channel](https://www.fidelitylife.co.nz/personal/life-cover/), [underwriting disclosure](https://www.fidelitylife.co.nz/our-story/financial-advice-disclosure/). |
| nib | Health, life — nib nz limited | [Health products](https://www.nib.co.nz/health-insurance), [amalgamation and insurer disclosure](https://www.nib.co.nz/news-and-media/news-details/nib-nz-completes-company-amalgamation), [life product launch](https://www.nib.co.nz/news-and-media/news-details/nib-new-zealand-launches-ultimate-life-and-living-product-range), [life policy documents](https://health.nib.co.nz/contact-us/nib-nz-limited-life-policy-documents). |
| NZI | House, contents, car — IAG New Zealand Limited | [Personal cover and broker channel](https://www.nzi.co.nz/personal-cover), [division disclosure](https://www.nzi.co.nz/about/governance). |
| Partners Life | Health, life — Partners Life Limited | [Private medical cover](https://www.partnerslife.co.nz/private-medical-cover/), [life cover](https://www.partnerslife.co.nz/life-cover/), [company filing, PDF pp. 30–31](https://www.comcom.govt.nz/assets/Documents/timeline/Partners-Life-and-Fidelity-Life-Clearance-application-24-November-2026.pdf#page=30). |
| Southern Cross Health Insurance | Health — Southern Cross Medical Care Society | [Health products](https://www.southerncross.co.nz/society/buying-health-insurance), [Southern Cross group structure](https://www.southerncross.co.nz/about-southern-cross). |
| Southern Cross Travel Insurance | Travel — Southern Cross Benefits Limited | [Travel products and underwriter disclosure](https://scti.co.nz/), [Southern Cross group structure](https://www.southerncross.co.nz/about-southern-cross). |
| State Insurance | House, contents, car — IAG New Zealand Limited. Travel — Zurich Australian Insurance Limited | [Policy documents](https://www.state.co.nz/documents), [division and general insurance disclosure](https://www.state.co.nz/about), [travel disclosure](https://www.state.co.nz/travel-insurance). Cover-More (NZ) Ltd administers the travel product. |
| Tower Insurance | House, contents, car, travel — TOWER Limited | [Products](https://www.tower.co.nz/our-insurance/), [Tower Limited legal terms](https://www.tower.co.nz/terms-and-conditions/general-terms-and-conditions/), [travel underwriting and servicing disclosure](https://www.tower.co.nz/travelinsurance/). AWP Services New Zealand Limited, trading as Allianz Partners, issues and manages the travel product. |
| Vero | House, contents, car — Vero Insurance New Zealand Limited | [Personal insurance and broker channel](https://www.vero.co.nz/policies/personal.html), [policy index](https://www.vero.co.nz/policies/documents/personal.html), [current MotorPlan wording, PDF p. 3](https://www.vero.co.nz/documents/personal-insurance/motor-policy-document-online-december-2025.pdf#page=3). |

## Verification gaps

- The list is selective. Distribution is shown only where the source makes the relationship clear for that offering. Other intermediaries, bank channels and group products need their own product and underwriting checks before inclusion.
- Separate brands and lines are outside the relevant directory entries, including OrbitProtect for nib and Chubb’s general business for Chubb Life. Historical wordings and ownership alone do not establish a current underwriting arrangement. [nib on OrbitProtect](https://www.nib.co.nz/adviser/orbitprotect) · [Chubb NZ entities](https://www.chubb.com/nz-en/about-chubb/chubb-in-new-zealand.html)
- The two life insurers are listed under their separately verified legal entities. The Commerce Commission case is a recheck point for the proposed Partners Group acquisition of Fidelity Life. [Commerce Commission case register](https://www.comcom.govt.nz/case-register/case-register-entries/partners-group-holdings-limited-and-fidelity-life-assurance-company-limited/)
- This was a public-source cross-check of category availability and legal roles. The URLs are retained for traceability. No insurer wording PDFs or website screenshots were copied into the repository.

## Tests

- `npm run check` passed ESLint, strict TypeScript, 381 unit tests across 25 files, and all data validators.
- `npm run build` completed the production static export.
- `npm run test:e2e` passed 120 desktop and mobile Chromium tests. Tests covered the English and Simplified Chinese list layouts, filtering, keyboard expansion, source and website links, verification dates, axe accessibility checks, and the existing house-policy tool.
- The Pricing Lab and pilot paths returned 404 in both browser projects. A production output scan found no Pricing Lab or local-loader markers. The generated roadmap and README module table also passed their consistency check.

Task 011.1 was implemented locally. There was no commit, push, merge or deployment.
