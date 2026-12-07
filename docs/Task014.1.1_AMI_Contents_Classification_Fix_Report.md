# Task 014.1.1 AMI Contents Classification Fix

The Contents classifier now recognises the reported Certificate of Currency and Renewal Policy Schedule headings with or without selectable AMI logo text. Both cases were reproduced and verified with fictional PDFs. Private acceptance with the originals remains pending.

## Root cause

The previous classifier required an explicit text reference to AMI from the first two text-bearing pages. Its IAG disclosure check ran only after classification. For the certificate reproduction, both headings matched, but the lack of selectable AMI text caused rejection. For the renewal reproduction, the same brand gate failed and the heading matcher expected a contiguous “Renewal Policy Schedule” phrase. It did not recognise the reported “Your renewal / Contents Insurance / Policy Schedule” pattern.

Both reproductions returned the unsupported result before editing the parser. Tests reversed the underlying text-item order and reproduced the failure with the shared visual-row reconstruction in place. This isolates failures in the title and insurer gates for the supplied layouts. The original files and their exact PDF.js text-item geometry were available only to the owner. The reports provide enough structure to test these gates without adding a diagnostic interface.

## Classification before and after

| Gate | Before | After |
| --- | --- | --- |
| Leading Contents heading | Looked in the first 16 visual rows on the first text-bearing page | Uses the same title window and normalises whitespace, compatibility characters and invisible separators for identification |
| Certificate | Recognised the Contents product and “Certificate of Currency”, with a separate AMI text signal required | Preserves that route. The specific “Your Contents Insurance” title, the certificate heading and an IAG legal-insurer disclosure also qualify together |
| Renewal | Matched “Renewal Policy Schedule” or “Policy Renewal Schedule” | Also matches “Your renewal / Contents Insurance / Policy Schedule” together or across up to three contiguous, aligned rows on one page |
| AMI identification | Required AMI text or a recognised AMI reference in the first two text-bearing pages | Preserves that route. Either specific heading pattern can use an anchored IAG disclosure as supporting evidence when AMI text is absent. Conflicting provider identification rejects the result |
| Evidence | Linked a brand reference and separate insurer evidence to their PDF pages | Preserves physical page numbers and identifies the heading and disclosure used in the logo-only path |

The PDF worker, review screens, explanation and non-identity field extraction rules are unchanged. The fallback depends on the reported layout and legal disclosure together. A general Contents heading, plain Policy Schedule heading, or incidental IAG mention is insufficient.

## Changed files

- [Contents classifier](../src/domain/insurance/contents-policy.ts) recognises the heading patterns and records their brand and insurer evidence.
- [Fictional fixtures](../tests/fixtures/ami-contents-policy.ts) recreate the supplied headings, including fragmented title cells and a vector mark with no selectable brand text.
- [Unit tests](../tests/contents-policy.test.ts) verify both title patterns, original page numbers, scrambled text-item ordering and rejection cases.
- [Browser tests](../tests/e2e/contents-policy.spec.ts) exercise both fixtures through the PDF.js worker and open the insurer evidence in review.

## Negative coverage

The unit suite checks missing and conflicting document types, home products, policy wording, invoices, receipts, renewal invitations, conflicting provider names, generic IAG references and unrelated headings separated across columns or pages. The existing browser suite also verifies rejection of a vehicle certificate, malformed and image-only PDFs, plus cancellation and retry.

## Local verification

- `npm run check` passed ESLint, strict TypeScript, all 472 unit tests and the existing catalogue and data checks. The roadmap consistency check and production build passed.
- `npm run test:e2e` passed all 196 cases in desktop and mobile Chromium. Both logo-only documents passed on both viewports, and the House and Travel regression suites passed.
- `npm run test:dev` passed all 10 localhost browser cases, including Travel diagnostics and development-origin protections.
- The local production server returned HTTP 200 for both Contents pages with the expected connection restriction. The Pricing Lab routes and private-data probe returned HTTP 404. The static export scan found no PDFs, fixture identifiers, diagnostic interface markers or private tariff paths. Git staging was empty.

## Private acceptance

1. Start `npm run dev` and open `http://127.0.0.1:3000/insurance/contents/` or `http://127.0.0.1:3000/zh/insurance/contents/`.
2. Open the genuine certificate and renewal schedule separately. Check that each shows the correct document type and that the legal insurer cites the correct physical page.
3. If a document still fails, record only the type, page count, whether the title and IAG disclosure are selectable, and the generic error. Keep the documents, identifiers, raw text and policy values private. Verify field extraction separately once classification succeeds.

All Task 014.1.1 changes and tests remained local.
