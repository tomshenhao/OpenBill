# Task 013 — Travel Insurance Policy Reader

## Architecture and workflow

The travel guide has an English and Simplified Chinese reader. It uses the existing browser-only PDF loader, same-origin PDF.js worker, ten-second deadline, PDF text limits and document provenance types. The shared coordinate-to-row function was moved unchanged from the House reader. Travel classification and extraction run in a dedicated worker under their own rules. House, Watercare and Electricity retain their existing document rules.

Stage 1 identifies the certificate, shows the main facts, and opens an editor directly from important missing or conflicting fields. A confirmed review can still contain unresolved values. Stage 2 explains the trip, payment, excess, cancellation, optional extras, flight delay and medical-document dependency, followed by a short checklist. Correcting a field resets confirmation. Every extracted field uses an allowlisted evidence label, source document type and physical PDF page. User-entered values without a matching source carry no PDF citation.

## Identification and field mapping

| Source | Fields or behavior |
| --- | --- |
| Certificate heading | Requires SCTI and International Comprehensive Single Trip together with a certificate title. A separately stated underwriting line can establish Southern Cross Benefits Limited. Although the official wording identifies the underwriter, the reader leaves the certificate field unresolved if its own evidence is missing. Annual Multi-trip and other products are unsupported. |
| Certificate rows | Destinations from a country and region allowlist, distinct journey and insurance dates, issue or purchase date, standard excess, and traveller count from a labelled count or a delimited numbered listing. Names and other identifiers do not cross the worker boundary. |
| Premium or tax invoice | Base, optional extra, specified-item and additional medical-condition premiums, stated GST, total, paid, quoted and outstanding amounts. Only an explicit payment label establishes paid premium. Arithmetic checks require the components and their GST treatment to be stated. |
| Selected or optional benefits table | Selection for cancellation, specified items, moped/motorbike, snow sports, cruise, rental excess and a labelled other selection. Cancellation limits require a labelled amount. The reader leaves unsupported selection wording unresolved and makes no per-traveller limit assumption. |
| Endorsement | Recognises the named TravelCare attachment and continuation pages without using those sections for certificate fields. It matches the dated wording and endorsement against the issue or purchase date before showing recognised clauses. Evidence identifies the attachment and the actual clause page. |
| Policy Wording and Medical Assessment | Distinct standalone outcomes. A recognised attached wording cover can provide edition evidence. A labelled reference to a separate Medical Assessment is displayed as a dependency. Medical assessments are excluded from field extraction. |

## TravelCare Delay Assist sources and interpretation

Official sources checked 4 December 2026. The wording index lists the Single Trip policy wording effective 12 July 2025 and the TravelCare Delay Assist endorsement for policies issued from 1 July 2026. An edition listed on the public site is reference material until supported by the uploaded documents. [SCTI wording and endorsement index](https://scti.co.nz/our-policies/comprehensive/policy-wording)

- **International Comprehensive Single Trip Policy Wording**, effective 12 July 2025. Supports the product and insurer names and the distinction between the certificate and full terms. [Official policy PDF](https://scti.co.nz/-/media/scti-jss/nz/scti-international-comprehensive-single-trip_nz25.pdf)
- **International Comprehensive TravelCare Delay Assist Endorsement**, effective 1 July 2026. Supports the edition relationship, qualifying delay, registration, voucher limits, benefit period, conditions and exclusions. [Official endorsement PDF](https://scti.co.nz/our-policies/comprehensive/mc-4ae19cb4-2340-482b-9937-16c9-cdn-endpoint.azureedge.net/-/media/scti-jss/nz/international-comprehensive-single-trip-travelcare-delay-assist-endorsement---1-july-2026.pdf?hash=EB4187783EEBBDD07DB4870A7ED9BA86&rev=463910fe8e054f7bbe9d48308d0b90f2)

For the matched attachment, recognised clauses explain the two-hour trigger, NZD 50 in digital voucher value per eligible traveller, registration at least 24 hours before departure, the flight/traveller caps and NZD 800 policy cap, the qualifying window, notifications and redemption, and applicable limitations. Voucher support can sit alongside eligible base-policy claims. The reader defaults registration to unknown and accepts only a temporary user confirmation. The official link carries no flight or policy data. [SCTI Delay Assist and registration instructions](https://scti.co.nz/travelcare/delay-assist)

The checklist uses the insurer’s emergency assistance page and New Zealand’s official travel advice as general verification links. [SCTI emergency assistance](https://scti.co.nz/help-support/emergency-assistance) · [SafeTravel](https://www.safetravel.govt.nz/)

## Privacy and limitations

The browser worker receives a File handle and returns allowlisted values and fixed evidence labels. No data is sent to OpenBill or an insurer. The UI keeps only temporary review state. Clear, replacing the file and leaving the page erase that state. Cancellation terminates the analysis worker, and the shared loader releases PDF.js resources. There is no travel diagnostic collector, OCR or itinerary registration. Tests use only programmatically generated fictional documents and no screenshots.

The reader supports the tested digital layouts. Unfamiliar tabular headings, unlabelled values, a traveller list that cannot be delimited, foreign currency, missing GST basis and unrecognised wording or endorsement editions can leave details unresolved. A location is accepted only if it matches the supported names. The shared 8 MB and 12-page limits apply before document identification, so a long standalone wording PDF can trigger a size or page-limit message. The certificate and endorsement do not establish all benefits, exclusions, claim outcomes or private medical decisions.

## Local verification and private acceptance

The synthetic fixtures reproduce a two-page certificate and a three-page endorsement. They include mixed date styles, reversed text-item order, adjacent table cells, fictional identities and medical text, conflicting and unpaid invoices, and attachments with unsupported or differently dated content.

- The clean verification copy combined the released OpenBill tree with the Task 013 changes. This avoided linting generated files in the earlier local release worktree and excluded the unrelated local pricing experiments. ESLint, strict TypeScript, 416 unit tests, data validators and the production build passed.
- PDF.js smoke tests in both languages confirmed that a merged premium label and amount were handled correctly and that the wrapped voucher text was read on its source page.
- All 174 desktop and mobile Chromium tests passed against the production export. Travel browser coverage includes both languages, page-level evidence, keyboard and mobile accessibility, conflicting amounts, user corrections, mandatory confirmation, classification, cancellation, retry and reset. The upload checks detected no outgoing policy data, browser storage writes or console output. Existing modules ran in the same suite.
- The production export included both Travel routes and existing privacy headers. The scan found no local insurance diagnostics, Pricing Lab assets, private supplier pricing markers, test identity markers or PDF files. No genuine certificate was used or added to Git.

For private acceptance, run `npm.cmd run dev` and open `http://localhost:3000/insurance/travel/` or `http://localhost:3000/zh/insurance/travel/`. Open the genuine certificate only there. Compare the two date ranges, traveller count, paid premium, excess and selections with the original pages. Review endorsement edition, registration and the separate Medical Assessment privately. Clear the reader afterwards. If a field needs improvement, report its label, page and status without sending the PDF or its values.
