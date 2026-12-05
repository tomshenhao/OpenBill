# Task 013.3 SCTI Real Certificate Extraction Diagnostics and Fix

## Scope and findings

The genuine five-page certificate was reported to identify correctly and return the standard excess. This investigation used a five-page fictional PDF with the same reported pattern. PDF.js returned 36, 47, 9, 7 and 4 text items. The prior parser accepted the standard excess, missed the other tested page 1 details and skipped the page 2 extras and premium tables. That reproduced extraction and section-boundary failures before the review was built. The genuine document was unavailable for inspection, so its exact failure mechanism and compatibility remain unverified.

| Area | Mechanism reproduced | Change |
| --- | --- | --- |
| Page 1 destinations and dates | The standard excess shared its label’s baseline. The other values used the next visual baseline within the value column. The label matcher found their labels, but candidate selection did not look there. | Accept an offset value in an explicitly headed column when it has clear row ownership. A cell between neighbouring labels remains unresolved when ownership is ambiguous. Journey, insurance and issue dates keep separate field rules. |
| Page 1 travellers | A page-number footer invalidated an otherwise recognisable traveller listing. | Recognise a page-number footer as a list boundary. The count and page reference enter the result. Traveller identities and dates of birth are never copied into the result or diagnostics. |
| Page 2 extras, premiums and GST | The page was skipped before field matching because its headings appeared after the continuation check’s opening window. Some premium values also started left of the amount heading because the values were right-aligned. | Recover a late continuation using explicit headings and corroborating labelled premium rows. Recognise right-edge alignment within an explicit amount column. Keep paid amount, base premium, cancellation upgrade, cover limit and GST in their own fields. Notes and wrong columns remain ineligible. |
| Page 4 TravelCare Delay Assist | A registration and traveller-limit wording variant did not satisfy the term probes. | Recognise documented wording variants for the registration deadline and per-policy limits. The confirmed explanation shows supported terms with page evidence, including registration at least 24 hours before scheduled departure, up to 10 registered flights and 8 registered eligible travellers, and up to NZD 800 in vouchers. The fixture correctly leaves policy applicability unverified. Flight registration still requires separate confirmation when applicable. |

## Diagnostics and review

The localhost development panel is opt-in for the next upload. The JSON includes PDF.js item counts, retained item counts by page and section, recognised field identifiers, pages, candidate counts, candidate types, relative row and horizontal position bands, and acceptance or rejection reasons. The top-level `sections` array shows initial page classification. The `layout` section counts show whether a page initially classified as unknown was subsequently processed as a continuation. A per-field visibility record distinguishes the initial review, edit controls and the confirmed explanation. A field with no detected label has no source page. Parser outcomes remain separate from later edits, including confirmed user corrections. Candidate samples are capped at eight per field, page and section, while counts can include additional candidates.

The JSON excludes document text, extracted values, names, dates of birth, policy references, medical details and filenames. It stays in browser memory and is cleared with the document or diagnostic consent. The browser tests use fictional PDFs and disable Playwright traces, screenshots and video.

## Verification

The fictional layout exercises all priority field groups through the browser PDF worker and tests English and Simplified Chinese, source pages, confirmation, and the separation of endorsement rules from applicability. Unit cases also check that an ambiguous offset does not select either row and that an isolated late invoice label is insufficient to treat a page as a certificate continuation.

- `npm run check` passed in an isolated local copy of the workspace source. This included ESLint, strict TypeScript, 446 unit tests, and the electricity, Watercare and mortgage data checks. The copy avoids previous release artifacts under the workspace’s `.local-data` and includes the Pricing Lab source and unit tests.
- `npm run test:dev` passed all seven browser tests, including SCTI recognition, rejection, layout, localhost access, and privacy checks.
- `npm run test:e2e` passed all 178 tests across desktop and mobile, including Travel Insurance, House Insurance, Watercare, mortgage and electricity.
- `npm run build` produced the static export. Content and path scans found no local SCTI or AMI diagnostic entry points, Electricity Pricing Lab, private tariff markers, fixture tokens or PDF files. The Git index contained no staged changes and no tracked PDFs.

## Private local retest

1. Run `npm run dev` and open `http://localhost:3000/insurance/travel/` or the corresponding address printed by the local server.
2. Expand **Local SCTI certificate diagnostics**, enable **Collect diagnostics on the next travel PDF**, then upload the original privately.
3. Check page 1 trip, insurance and traveller details and page 2 premiums, cover limit, optional selections and the Medical Assessment reference. Use the edit section for unresolved fields. After confirmation, inspect the endorsement rules and their page references. Verify applicability and flight registration separately.
4. If a field is still unresolved, share only the contents of **Privacy-safe SCTI diagnostic JSON**. The page and section counts reveal skipped input, and the label flags, candidate decisions and review visibility help narrow failures to recognition, association, validation or display.

## Remaining limitations

Offset recovery requires an identifiable value column and clear ownership by one nearby row. Sparse tables, unfamiliar headings, unusual reading layouts and scanned PDFs may still leave fields unresolved. The late-continuation rule requires corroborating premium rows and stops at medical, wording, endorsement and generic-benefit boundaries. A Medical Assessment reference indicates a separate document, and the reader does not interpret its medical contents.
