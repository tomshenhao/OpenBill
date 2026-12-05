# Task 013.6 Travel Insurance Public Beta Readiness Report

## Candidate scope

The reader is a local beta candidate for selected digital Southern Cross Travel Insurance International Comprehensive Single Trip Certificates of Insurance. The bilingual notices explain that some information requires manual confirmation. The six-category insurance knowledge base, supported document scope, extraction rules and worker pipeline are unchanged. The Tasks 013–013.5.2 reports record extraction work and the remaining uncertainty about genuine certificate layouts. The house insurance beta provided the model for the notice, privacy reminder and static feedback links.

## Review and explanation

- The first stage prioritises traveller count, destinations, journey dates, amounts paid and stated components, excess, cancellation selection and limit, and the Medical Assessment dependency. The important issues list links directly to the edit controls for unresolved fields, including specified items and supporting documents. Secondary premiums and benefits are collapsed.
- Document facts keep their page references through confirmation. Manual entries are marked pending before review and user-confirmed afterwards. Even when a correction matches a PDF candidate, it carries no independent PDF citation. The editor retains the original PDF references in a separate disclosure.
- The reader accepts traveller counts from 1 to 99, non-negative NZD amounts within the existing input bounds, valid calendar dates, and controlled benefit and document-reference selections. Invalid entries or inverted date ranges block confirmation. Users can clear a value and continue with it unresolved. Edits require a new confirmation.
- Browser testing found that the manual unselected-option control supplied a value the editor rejected, leaving confirmation disabled. The editor now normalises that selection. This change is confined to manually entered values.
- The payment check compares the listed charges, including entered values, with the premium total or payment amount available for that check. It keeps the cancellation cover limit and quotation separate and uses an optional-premium subtotal only once. An arithmetic match does not verify payment, supply missing components or establish GST treatment.
- The confirmed stage lists remaining uncertainties and explains the difference between journey and insurance dates, the standard excess, the cancellation limit, and what an unselected extra says about the underlying cover. A separate Medical Assessment reference directs the user to check the other document privately. It does not establish cover for particular conditions, and a zero additional premium does not establish such cover.

## TravelCare sources and applicability

SCTI’s official TravelCare page and the attached public endorsement effective 1 July 2026 were reviewed. The endorsement applies to policies issued from that date and refers to the International Comprehensive Single Trip wording effective 12 July 2025. SCTI’s general instructions say to register eligible flights and named travellers at least 24 hours before scheduled departure. The benefit period separately covers the 24 hours leading up to departure when an eligible delay may trigger a digital voucher. [SCTI TravelCare Delay Assist guidance and endorsement](https://scti.co.nz/travelcare/delay-assist)

The explanation labels extracted endorsement terms and cites their PDF pages. It displays the website guidance in a separately labelled section with the official link, including when the PDF provides no independent deadline or no attachment. General guidance does not establish individual applicability. The reader still requires matching endorsement, wording and independent issue-date evidence before showing a policy match. A manually entered issue date cannot create that match. Registration remains unknown until separately confirmed by the user. The reader collects no registration details and makes no claim that a delay guarantees a voucher.

## Privacy and feedback

The input File passes into a dedicated browser worker. PDF.js uses a same-origin worker. The app holds review values and corrections in memory and has no upload endpoint, persistence, analytics or error reporting for the reader. Its clear and page lifecycle handlers discard review and correction state. Worker completion, cancellation and timeout terminate the worker. The existing diagnostics require explicit localhost development consent and do not ship in the export.

GitHub Issues and the project email use the same static destinations as the house insurance beta. There are no prefilled messages or policy fields in the links. The interface lists common feedback categories and warns users to keep documents, policy identifiers, names, amounts, screenshots, logs and sensitive information private. Issues are public and require an account.

## Verification

The local verification uses fictional PDFs and checks both languages, desktop and mobile layouts, missing and conflicting values, keyboard editing, manual inputs, premium arithmetic, policy evidence versus website guidance, an absent endorsement and an unresolved assessment reference. It also covers cancellation, retry, worker termination and clearing, storage and network isolation, and static feedback links.

- ESLint, strict TypeScript, all 458 unit tests and the catalogue and data checks passed. All six localhost SCTI diagnostic tests passed against the final source. All four focused partial-certificate browser cases passed on desktop and mobile in English and Simplified Chinese.
- The production build passed. The static export scan found no development diagnostic entry points, analytics markers, fixture identifiers, PDFs, Pricing Lab routes or private tariff markers. Both travel routes returned 200 on the loopback preview, with the expected CSP and referrer policy. Both Pricing Lab routes and a private-data probe returned 404.
- The tracked-path audit found no PDFs or private-data marker paths. Git staging was empty. The separate prospective change-set audit covered the eight intended source, test and documentation files. Verification used an isolated copy that excluded ignored private files and earlier release artifacts.

- `npm run check` passed ESLint, strict TypeScript, all 458 unit tests and the catalogue and data checks. The focused production browser run passed all four partial-certificate cases across both languages and viewport sizes.
- All six localhost SCTI diagnostic browser tests passed on the final source. The full production browser run passed 181 of 182 cases, including every Travel Insurance case. The unchanged dense House Insurance schedule test timed out on desktop while the PDF was still processing. An isolated rerun on the same build passed that test on desktop and mobile, with the original timing limits.
- The production build passed. Scans found no diagnostic entry points, analytics markers, fixture identifiers, PDFs, Pricing Lab routes or private tariff markers in the export. The two travel routes returned 200 on the loopback preview. Both Pricing Lab routes and a private-data probe returned 404. The response checks found the expected CSP and referrer policy.
- The tracked-path audit found no PDFs or private-data marker paths. The actual Git index was empty. The separate prospective change-set review covered only the eight intended source, test and documentation files. The isolated source copy excluded ignored private files and earlier release artifacts.

The pre-existing intermittent electricity LAN development navigation failure is recorded separately in the [Task 013.5.1 investigation](Task013.5.1_SCTI_Remaining_Field_Association_Report.md). This task’s local diagnostic browser run covers the SCTI reader. The production browser regression covers electricity and the other public tools.

## Known limitations and release recommendation

**Go for a limited beta candidate, pending the owner’s release approval and a hosted privacy smoke check.** This is a recommendation about the tested local build. Partial extraction remains expected for some genuine SCTI layouts. Unsupported products, insurers, scans and standalone supporting documents remain outside scope. The reader explains the values available for review and cannot verify a contract, eligible claim or registration with SCTI.

The owner must approve the release. A hosted smoke check should confirm the deployed response’s privacy controls and absence of hosting-injected analytics before any public rollout. The prior insurance release documented why this check matters. [House insurance beta release privacy findings](Task012.11_Insurance_Public_Beta_Release_Report.md)
