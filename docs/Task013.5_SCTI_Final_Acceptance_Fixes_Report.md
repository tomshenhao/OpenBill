# Task 013.5 SCTI Final Acceptance Fixes

## Extraction investigation

Private acceptance after Task 013.4 confirmed destinations, journey and insurance dates, the standard excess, the total premium, GST and several optional selections. The six remaining failures were reported as field outcomes. No new field-level diagnostic export or genuine certificate was supplied for this task. The causes below were established from the parser and recreated with fictional rows. The genuine layout still needs a private retest.

| Field | Reproduced failure mechanism | Change and fictional evidence |
| --- | --- | --- |
| Insured traveller count | A birth-date column caption wrapped onto the next baseline. Dates in that column were also offset from the names. The prior rule required a single header row and same-row corroboration for unnumbered entries. | Recognise the aligned header continuation and count a date on the next baseline only when it belongs clearly to one entry. Three travellers were extracted from page 1. A missing or equidistant date leaves the count unresolved. Names and birth dates do not enter the result or diagnostics. |
| Base policy premium | An itemised row used the exact product name instead of a label containing “premium”. Its charge column also had a different caption. | Accept the exact product name as a charge label only inside a confirmed itemised premium table with an explicit money column. The fictional NZD 431.26 comes from page 2. |
| Cancellation/change upgrade premium | The itemised table used an explicit additional-premium caption beyond the previous aliases. | Accept the caption in billing scope and take the amount from the charge column. The fictional NZD 136.53 comes from page 2. |
| Cancellation/change cover limit | A cancellation selection row used a separate column headed “Maximum cover”, which the prior extractor did not associate with a limit. | Recognise the limit column in the extras layout. The fictional NZD 12,000 comes from page 2 and is excluded from the payment calculation. A blank limit or charge column stays unresolved when a neighbouring notes column contains an amount. |
| Specified high-value items | The fictional row used a complete no-items statement in an indented position. The old rule accepted only a short selection or “None added” in a narrower position. | Accept an explicit, bounded no-items notice under its own heading. The review shows “No additional items specified” with page 2 evidence. |
| Separate Medical Assessment reference | The fictional notice explicitly described separate delivery over two lines. The prior rule required a narrower reference phrase. | Recognise bounded, adjacent notice lines and return only a reference flag with page 2 evidence. Reviewers can also mark a reference they confirmed privately using a fixed selection. The selection accepts no medical text and establishes no medical coverage outcome. |

The fictional invoice reconciles NZD 431.26 plus NZD 136.53 to the documented NZD 567.79. GST is read independently. The reader leaves payment, coverage limits and premium components as separate facts. Insurance commencement does not establish an issue date. The endorsement issuer alone does not establish the certificate’s legal insurer.

## Review and pre-travel action

The existing confirmation workflow separates document facts and user-confirmed corrections. Extracted facts already carried an `explicit` status internally, so checking only for a status could also put those facts in the unresolved list. The review now checks whether a fact has a value. The initial summary shows available values and concise page evidence. Optional selections are available in a disclosure, unresolved fields have edit controls, and the full evidence remains available in the existing editor and confirmed explanation.

The registration action is shown before and after confirmation when a relevant attachment is identified. If applicability remains unverified, the action asks the reader to check it first. The explanation distinguishes the advance registration deadline, the 24-hour benefit period and the two-hour delay trigger. It displays the voucher value, per-policy limits and redemption instructions when supported by the attachment. The user can confirm registration separately when applicability is supported. The public endorsement and official instructions were used to check the wording. [SCTI TravelCare Delay Assist and endorsement](https://scti.co.nz/travelcare/delay-assist)

## Verification

Fictional regressions cover all six fields, page evidence, near-row ambiguity, blank amount cells, misleading notes, a generic medical notice, the premium reconciliation, the missing issue date and insurer, and conditional registration. Browser coverage checks both languages, browser-only processing, diagnostics redaction and a manual medical reference correction.

- `npm run check` passed ESLint, strict TypeScript, all 451 unit tests and the electricity, Watercare and mortgage data validations.
- `npm run test:dev` passed eight of nine tests, including all five SCTI diagnostic tests. The unchanged electricity LAN test that expects no navigation observed a same-page navigation to `/electricity/` on loopback. It also failed on an isolated retry with a fresh development cache. The other three LAN tests passed on that retry.
- The full production browser run passed 176 of 178 tests. Its two desktop SCTI assertions read the label and count together. The corrected assertion reads the count alone. The Travel Insurance suite then passed all 14 desktop and mobile tests against the same production export. Strict TypeScript and lint also passed with the corrected test.
- `npm run build` passed. The production path and content scans found no local diagnostic entry points, Pricing Lab paths, private tariff markers, fictional fixture tokens or PDF files.
- The verification copy used the workspace source with Pricing Lab code present. Private policy documents, tariffs and previous local build artifacts stayed outside that copy. The Git index had no staged changes and the repository had no tracked PDFs.

## Remaining limitations and private acceptance

The reader leaves variable or unfamiliar row layouts unresolved when it cannot link a value to a recognised label or confirm the traveller table structure. An attached endorsement and documented conditions alone do not establish applicability or show that anyone has registered a flight.

1. Run `npm run dev`, open the travel insurance page on localhost and upload the original certificate privately.
2. Check the three-traveller count against page 1. Compare the base charge, upgrade charge, cancellation cover limit, specified-items status and Medical Assessment reference with page 2. Confirm the total and GST still match your source.
3. Review and confirm the extracted details. Check the registration action and its evidence against the original endorsement. If applicability is unverified, check your policy before registering eligible flights and travellers with SCTI.
4. If a field remains unresolved, enable **Local SCTI certificate diagnostics** for the next upload. Share only **Privacy-safe SCTI diagnostic JSON**.
