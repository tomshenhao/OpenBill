# Task 015.1 · AMI Car Certificate Reader

The English and Simplified Chinese Car Insurance guides now have a browser-only beta for selected one-page digital AMI Car Insurance Certificates of Currency. Open the existing `/insurance/car/` or `/zh/insurance/car/` route to review a certificate, correct extracted facts, and read a plain-language explanation after confirmation.

## Document recognition and fields

The reader uses the shared PDF.js loading, file limits, visual rows, and physical-page references used by the other insurance tools. Its own parser requires the Car Insurance and Certificate of Currency headings above a policy-details section, plus the IAG New Zealand Limited disclosure in the footer. It can read split headings and a footer with separate page metadata even if the AMI mark contributes no selectable text. Car schedules, other products or brands, scans, and multi-page files are outside this beta.

- Document identity includes AMI, the legal insurer, the document type, and the certificate issue date.
- Labelled insurance details can supply cover level, cover effective date, and policy end date.
- Labelled vehicle details can supply year, make, model, a combined description, and registration. A combined make and model remains a description when the document gives no reliable boundary between them.
- The reader separates insured amount, Agreed or Market Value basis, and explicitly stated currency. A bare dollar sign leaves the currency unresolved.
- The interested-party field records whether a party was listed or explicitly absent. The owner can check the party’s name against the original without copying it into the review.

## Review and explanation

Original PDF facts retain a one-based page reference and fixed evidence label. Unreadable and conflicting values stay unresolved. Corrections appear as user-entered or user-confirmed, with the original page available separately during review. A new upload clears the prior document and corrections.

The issue date is the date of the certificate snapshot. A recorded end date in the past prompts the user to check renewal or amendments with AMI. Premiums, excesses, and optional benefits appear as details to check in the Policy Schedule. The explanation also points to the applicable Policy Wording and keeps general guidance separate from the reviewed facts. It gives no coverage determination or payout estimate. [AMI car cover and terminology](https://www.ami.co.nz/compare-car-insurance) · [AMI policy documents](https://www.ami.co.nz/policy-documents) · [Insurance Council of New Zealand motor guide](https://www.icnz.org.nz/individuals/motor/)

## Privacy

PDF.js reads the file in a same-origin browser worker. The worker returns only the supported facts and fixed page references, with no diagnostics or raw-text export. The vehicle registration is shown only when the user opens its private review section. Names, addresses, policy numbers and VINs are excluded from extraction. The file chooser and review can be cleared. Cancelling, retrying, and navigation dispose of the worker or discard its result. This feature adds no server-side document processing, persistent browser storage, or external processing.

## Verification

Automated verification used fictional certificates. The standard checks and browser suites ran in a local verification checkout based on the published main branch, with the Task 015.1 files applied. This avoided the archived builds under `.local-data/` that had affected lint in the original checkout. The existing Contents parser, reader, worker and tests matched the verification checkout.

- `npm run check` passed ESLint, strict TypeScript, all 511 unit tests, and the configured data checks. The generated roadmap and README module table matched the configuration and translations.
- `npm run build` passed. The production browser suite passed all 206 desktop and mobile tests, and the development suite passed all 13 tests. House, Contents and Travel regressions passed. All six focused car cases passed again against the final build, including accessibility checks in Review and Explained.
- The car cases exercised both languages, split headings, footer identification, page evidence, unsupported PDFs, corrections, unknown fields, expired dates, cancellation, retry and reset. The browser privacy checks found no unexpected requests, cookies, storage entries or console errors after file selection. The static export contained both language routes and no PDFs, fixture identifiers or private-data markers.

## Private acceptance and Policy Schedule support

1. Run `npm run dev` and open `/insurance/car/` or `/zh/insurance/car/` on the loopback address in the terminal.
2. Select the genuine digital AMI certificate in the private browser tab. Confirm that Review opens, the legal insurer cites page 1, and the issue, effective, and end dates match their respective labels. Check the vehicle and registration using the private disclosure, then verify the value, currency, and interested-party status.
3. Confirm the review, check the explanation and unknown fields, and clear the certificate. Keep the PDF, filenames, screenshots and actual values private. If a field is unreadable, report only the generic document type, field, physical page and failure status.

The next step is to collect approved non-personal Policy Schedule specimens and document the exact headings and layout for the premium, excess, and optional-benefit sections. Add a separate schedule classifier and page evidence for each field before enabling that document type.
