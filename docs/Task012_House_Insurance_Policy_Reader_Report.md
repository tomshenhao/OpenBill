# Task 012 · House Insurance PDF Policy Reader

## Scope

The house-insurance guides now offer local reading of recognised digital AMI Home Insurance Policy Schedules and amended schedules at `/insurance/house/` and `/zh/insurance/house/`. The six insurance guides, provider directory, glossary and existing manual house-policy review and quote controls retain their entry points. The reader has its own state and does not populate the manual tool.

Reviewed the Task 011 [knowledge base](Task011_Insurance_Knowledge_Base_and_Policy_Reader_Foundation_Report.md), [initial reader proposal](task011-policy-reader-proposal.md), [provider directory update](Task011.1_Insurance_Provider_Directory_Expansion_Report.md), and [manual house tool](task009-1-house-insurance.md). The implementation uses the existing PDF.js browser worker, NZD parsing and policy evidence types. Watercare and Electricity keep their document rules and calculations.

## Recognition and extraction

Recognition checks the first page for the exact standard or amended schedule title, including supported stacked header lines. It also requires an AMI brand or domain marker, the IAG issuer line, a home-details heading and multiple house field labels. A competing schedule title or recognised incompatible title causes rejection. A filename is used only as a file-type check. Unsupported files, image-only pages and unreadable documents offer manual review.

The reader sorts page text by physical coordinates, groups nearby baselines, and matches labels to an adjacent value or a directly aligned next line. Aliases are scoped to recognised sections. Field-specific validators check exact value formats and distinguish identical labels from nearby figures. Multiple different valid candidates are exposed as conflicts. Each extracted value carries a one-based physical page and an excerpt composed of the matched label and allowed value. Context such as the detached-garage area or the total sum insured does not stand in for the home-specific field.

| Area | Values read when explicitly labelled |
| --- | --- |
| Identity and dates | Brand, legal issuer, document type, cover level, issue date, start and end dates, amendment effective date. Issue date can come from the labelled footer |
| Premium | Explicit annual premium, payment frequency, amendment amount, adjusted premium and stated GST |
| Property and cover | Property type, declared occupancy, year, floor area, storeys, home sum insured, settlement basis and stated Natural Hazards Cover |
| Excesses | Standard, general natural hazard, NHI Act, non-NHI Act property, named event, methamphetamine, and supported further excess labels |
| Optional benefits | AMI house benefit names with explicit Yes or No selection, plus narrowly recognised condition text. Unresolved selections remain unknown |

The data model reuses `PolicyField` and `PageReference` from Task 011. Unvalidated fields are unresolved. No customer identifiers, policy numbers, addresses, payment details, arbitrary notes or full-page evidence are returned from the extractor.

## Review and interpretation

The reader shows identity, the policy period, and a compact preview with any missing or conflicting essential figures. The evidence and editing panel can be opened in both languages. Edits are validated and reset confirmation. A matching candidate can retain its source. A different value is labelled as user-entered. End dates before start dates must be corrected or left blank before proceeding. The final explanation appears after an explicit review confirmation.

- An annual premium requires an explicit annual label. A total adjusted premium of zero on an amended schedule stays in the amendment section. When annual premium is absent, the result says the amendment shows no additional premium payable and that an annual premium could not be identified.
- “Sum insured replacement” and “Replacement” remain distinct. The explanation refers users to the full applicable wording for settlement conditions.
- Natural Hazards Cover stays separate from the stated home sum insured. The reader creates no combined amount.
- Named excesses are shown individually. The schedule alone does not establish which excesses apply to a particular event or whether multiple excesses apply together.
- Availability, missing text and actual selections have different meanings. General benefit descriptions cannot establish a purchase. The schedule cannot establish complete exclusions or claim eligibility. The explanation gives questions for AMI and directs readers to the applicable wording.

The [AMI policy document index](https://www.ami.co.nz/policy-documents) and [AMI Home Plus wording](https://www.ami.co.nz/content/dam/insurance-brands-nz/ami/nz/en/documents/home-contents/ami-home-plus-contents-plus-insurance-policy-wording-ami1713-1-0824.pdf) were checked on 2 December 2026 NZ time for the source-field terminology, the distinct settlement bases, excess names and optional-benefit selection rules. The guidance on separate natural hazard rules is supported by the [Natural Hazards Commission](https://www.naturalhazards.govt.nz/insurance-and-claims/about-nhcover/). The reader does not choose a wording edition or apply it to an individual's policy.

## Browser processing and privacy

The shared reader accepts bounded PDF bytes, starts the same-origin bundled PDF.js worker and reads text coordinates. It does not open annotation URLs, render the file or request additional documents. It limits input to 8 MiB, 12 pages, 20,000 text items, 250,000 characters and a ten-second timeout. It rejects encrypted PDFs and aborts or disposes of the worker on completion or cancellation. The insurance adapter clears intermediate page arrays, returning only allowlisted facts. It uses neither OCR nor a server endpoint.

Files, evidence and edits remain in temporary browser state. The file picker is reset immediately. Clearing, changing files, leaving the page and returning via the browser’s back/forward cache reset the review. The production page and loopback preview retain their policies blocking outbound connections and form submission. The repository boundary tests screen application source for storage, input transport and logging APIs. Browser tests check that only same-origin code and worker assets are requested during reading and that logs, storage and cookies stay free of policy data. The browser and operating system control memory reclamation and the original file.

## Testing and screenshots

The fixtures are fictional PDFs generated from code. The cases cover standard and amended schedules, distinct annual and amendment values, zero adjustment, missing and conflicting values, optional selections, multiple excess categories, coordinate and reading order changes, and an image-only PDF. Browser coverage includes both locales, corrections, confirmation, evidence page numbers, reset and privacy.

- `npm run check` passed ESLint, strict TypeScript, 393 unit tests across 26 files, and all data validators.
- `npm run build` generated the static production export. The output scan found no Electricity Pricing Lab, local source loader, private tariff filename or pilot markers.
- `npm run test:e2e` passed all 126 desktop and mobile Chromium tests, including six reader cases across the two projects. The production Pricing Lab, pilot endpoint and local tariff source checks returned 404.

Local visual checks used fictional fixtures for the English desktop standard schedule and zero adjustment, and the Simplified Chinese mobile schedule with conflicting home sum insured figures.

## Limits and additional brands

This reader targets the AMI schedule signatures described above. Validation used fictional specimens and AMI’s public wording. An authorised, non-personal AMI-issued schedule specimen was unavailable, so the check does not establish compatibility with all live AMI editions or page layouts. Missing, unsupported and ambiguous layouts should use manual review. The reader focuses on labelled fields, fixed-dollar excesses and a limited set of benefit conditions. It does not interpret narrative exclusions, legal precedence, mixed policies or unknown premiums.

For additional brands, obtain authorised non-personal specimens first. Identify the issuer and schedule versions, document the matching wording and use independent tests for each label, row relationship and exception. Reuse the local PDF worker and evidence model. Keep brand-specific recognition and interpretation in their own rules, with fixtures for confusing similar document types.

All work and tests were local.
