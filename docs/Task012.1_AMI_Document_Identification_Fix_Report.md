# Task 012.1 · AMI document identification fix

## Root cause

A fictional six-page schedule built from the supplied structure reproduced the reported message in the previous production build. Chromium requested the bundled PDF.js worker and reached the classification outcome. In the old adapter, that outcome required selectable text on every page; the worker and empty-text failure paths returned different messages. No real policy was opened for this investigation.

The classifier required an exact standalone brand or root-domain match, a single issuer cell, and successive title cells starting within 12 points of each other. Common paragraph or footer references, including `ami.co.nz/policy-documents`, and fragmented or staggered title lines could therefore fail despite a readable text layer. This explains the reproduced failure. The original policy remains for private browser validation.

## Fix

Identification now uses bounded groups of nearby PDF text items and aligned title lines. Whitespace and text fragments are normalised for matches against known titles and identity strings. AMI wording or the official domain can establish the brand, and the IAG issuer line can be reconstructed separately. A home schedule still requires a matching title and corroborating home-schedule fields. A labelled amendment statement can clarify a neutral schedule title. Strong competing titles are rejected.

The bilingual diagnostic paths distinguish missing selectable text, an unsupported insurance category, an unsupported document type, conflicting identification, and PDF extraction failure. They contain application-written text only. Accepted evidence retains the physical PDF page and short source excerpts. The original positioned field extraction, premium and coverage safeguards, and confirmation workflow remain in use. The shared PDF worker and Watercare parsing were left intact.

## Regression results

The fictional fixtures cover standard and amended six-page schedules, fragmented text with reversed content-stream order, separate columns and page-six footers, scans, misleading domains, other insurance categories, renewal notices, policy wordings and conflicting titles. The existing extraction tests check settlement, premiums, NHCover, excesses, benefit flags and missing fields.

- `npm run check` passed ESLint, strict TypeScript, 399 unit tests and all data validators.
- `npm run build` passed. A scan of the static export found no Electricity Pricing Lab, private source filename, local loader or pilot markers.
- `npm run test:e2e` passed all 128 desktop and mobile Chromium tests. Both six-page fixtures passed through the PDF.js worker with the home sum insured cited on page three and the brand and issuer on page six. Watercare regressions passed. Pricing Lab and private tariff paths returned 404 in both projects.

## Remaining limits

Validation covered the supplied structure using fictional PDFs, including the real browser worker. Compatibility with the genuine AMI file remains unverified. Scans and unfamiliar or ambiguous layouts still fall back to manual review. All work was local.
