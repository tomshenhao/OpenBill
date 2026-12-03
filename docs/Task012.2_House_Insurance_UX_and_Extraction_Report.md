# Task 012.2 · House Insurance UX and AMI extraction

## House Insurance workflow

Removed the reference and alternative quote forms, quote differences, indicative price ranges, navigation and comparison state. The House Insurance page offers PDF and manual review as separate methods in English and Simplified Chinese. Switching methods clears the previous method’s temporary state. Manual review still calculates monthly and weekly equivalents from an entered annual premium, validates amounts and supports private coverage notes.

The upload panel uses a short heading, description, AMI format note and browser-only privacy statement. Once the user confirms, the main policy explanation replaces the preview. Policy facts and limitations come before optional benefits and questions. The evidence and field editor stays in a disclosure, and editing a value requires a fresh confirmation. The skip link remains keyboard focusable, appears on focus and is hidden in print.

## AMI extraction

Reviewing the previous code identified limitations in range parsing, date formats, label reconstruction and selection-column handling. The changes use the existing PDF.js worker, page coordinates and policy evidence model. The AMI classifier still runs before extracting any values. The normalised result carries the insurer identity and page evidence without embedding provider names in the UI.

| Field | Change |
| --- | --- |
| Policy start and end | Recognise labelled ranges with dates and times in separate cells, plus locally aligned From and To columns under a policy period heading |
| Amendment effective date | Recognise the date in the amended-policy declaration, including the sentence-ending punctuation. This is separate from the policy start date |
| Property type and declared occupancy | Reconstruct supported fragmented and multiline labels and validate values against explicit choices |
| NHCover and excesses | Match wrapped NHCover and named excess labels to their positioned values. Separate the special natural hazard and methamphetamine excesses from the standard excess |
| Optional benefits | Read YES and NO in an identified selection column, including split column headings. A flag in a different column cannot establish selection |

Each successful extraction attaches the physical source page and a short excerpt. The existing annual and adjustment premium rules remain in use, including a zero adjustment with an unknown annual premium. NHCover stays separate from home sum insured. The review preserves conflicting values for confirmation and leaves unknown fields unresolved.

AMI’s official documents were consulted for benefit and excess terminology. The fixtures reproduce plausible layout and fragmentation patterns with entirely fictional data. [AMI policy document index](https://www.ami.co.nz/policy-documents) · [AMI Home Plus wording](https://www.ami.co.nz/content/dam/insurance-brands-nz/ami/nz/en/documents/home-contents/ami-home-plus-contents-plus-insurance-policy-wording-ami1713-1-0824.pdf)

## Verification and acceptance

The focused tests cover dates and time qualifiers, split labels and reversed text order, adjacent non-selection columns, optional benefits, page references, both review methods, keyboard and print behaviour, and browser privacy.

- `npm run check` passed ESLint, strict TypeScript, 398 unit tests and all data validators.
- `npm run build` passed. The static export scan found no Electricity Pricing Lab, local tariff source or house quote comparison markers.
- `npm run test:e2e` passed all 130 desktop and mobile Chromium tests. Previously missed AMI fields showed evidence on the expected pages after confirmation. Browser privacy checks passed, and the Pricing Lab and private tariff paths returned 404 in both projects.

Unsupported insurer layouts, scans, unlabelled dates, unfamiliar property descriptions, compound excess formulas and benefit selections whose column cannot be identified still require manual review. Testing used fictional PDFs only. The build is intended for private acceptance testing with the genuine AMI document in a local browser. Local implementation only.
