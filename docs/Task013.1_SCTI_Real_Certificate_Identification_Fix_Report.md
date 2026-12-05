# Task 013.1 — SCTI certificate identification

## Root cause

The earlier classifier required **International Comprehensive Single Trip** as one phrase in the first 18 visual rows. The supplied structure places the product in the introduction and **Single Trip** in a separate **Policy type** field. The classifier also expected brand evidence in that early text block. These constraints could reject a certificate even when the title, issuing agent, product and trip type were all present.

A fictional five-page PDF reproduced the reported rejection. PDF.js returned 49, 37, 8, 5 and 4 text items respectively, and the first page contained all six targeted recognition strings. Both the rebuilt rows and PDF.js output reproduced the rejection. Removing the endorsement pages produced the same result, so neither a failed text layer nor the attachment was needed to reproduce it. This investigation used the supplied structure and fictional data. The owner will confirm the genuine document privately.

The browser fixture with wider spacing and reversed item order also exposed a layout edge case. PDF.js separated the words of **Policy type** into two adjacent cells. Classification now rejoins only recognised identity labels across a bounded horizontal gap before looking for their values. The shared layout and field extraction rules retain their existing thresholds.

## Identification and document boundaries

- The first page must supply a certificate heading, reliable SCTI brand evidence, International Comprehensive product evidence, an established Single Trip type and recognisable certificate details. The issuing-agent field can provide the brand when the logo has no text. Adjacent cells, aligned table rows and wrapped headings are recognised. Previously supported combined product headings remain valid.
- Known different insurance categories, incomplete or conflicting identity, and Annual Multi-trip certificates have safe failure messages. A filename, generic Southern Cross mention or statement in a later attachment cannot establish the certificate.
- A second certificate page can carry the extras, a separate Medical Assessment reference and the premium statement. The attached TravelCare Delay Assist endorsement is recognised through its own heading and applicable-policy text. Its terms and evidence stay on the endorsement pages.
- Financial and insurance value validation, the two-stage review, field corrections, worker handling and the general explanations use their existing rules.

## Local diagnostics

In development on localhost, open **Local SCTI certificate diagnostics** and select **Collect classification diagnostics on the next travel PDF**. The report shows the processing stage, number of extracted pages, item counts, recognition flags, section categories and a safe outcome. It records neither the filename nor extracted text or field values. A malformed PDF produces an extraction-stage outcome. A readable PDF with insufficient identification produces a classification-stage outcome. Clearing the reader clears the report.

## Verification and remaining limitations

The tests use invented data. The new five-page fixture uses a fictional raster logo with no text, separated product and trip type, an issuing-agent label, different PDF text-item ordering and a second page with extras and premium. Coverage includes the standalone two-page certificate, conflicting and missing cues, unrelated categories and evidence on the original pages.

- ESLint, strict TypeScript, 428 unit tests, the repository data validators and the production build passed on the isolated verification copy.
- The development browser test verified the privacy-safe report for successful classification, missing trip type and malformed PDF, including that the panel stays hidden on a non-localhost development address. A local production smoke test passed in both languages with the new fictional certificate and page references.
- All 174 production browser tests passed in desktop and mobile Chromium. Coverage includes the raster-logo certificate, extras and premium evidence, separate endorsement evidence, medical warning, confirmation, correction, cancellation, retry and reset.
- The production export scan found neither SCTI nor AMI diagnostics, Pricing Lab content, private tariff markers, test identities or PDF files. The original Git index remains unstaged.

This remains a reader for selected digital SCTI International Comprehensive Single Trip certificates. Unfamiliar headings or table structures, scanned pages and documents outside the existing PDF limits can remain unsupported.

## Private acceptance

Run `npm.cmd run dev` and open `http://localhost:3000/insurance/travel/` or `http://localhost:3000/zh/insurance/travel/`. Upload the genuine certificate privately. Confirm that the title, SCTI issuing brand, product and Single Trip type lead to the review. Check the first two pages for dates, extras and paid premium, and verify that the explanation references the attached endorsement separately. If identification still fails, enable the local diagnostics and share only the privacy-safe report. Clear the reader afterwards.
