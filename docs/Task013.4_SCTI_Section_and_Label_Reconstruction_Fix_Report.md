# Task 013.4 SCTI Section and Label Reconstruction Fix

## Findings from the genuine diagnostic

The supplied privacy-safe diagnostic showed a correctly identified certificate with 556 text items from PDF.js and 328 retained for reconstruction. The genuine PDF and its contents were not used in development or testing.

| Page | PDF.js items | Retained items | Signal from the supplied diagnostic |
| --- | ---: | ---: | --- |
| 1 | 63 | 43 | The standard excess was accepted. The other five policy captions never reached candidate selection. The traveller heading was found without a usable count. |
| 2 | 64 | 44 | All retained items were unclassified. Premium, extras and Medical Assessment fields never reached candidate selection. |
| 3 | 117 | 70 | The lead endorsement page was identified. |
| 4 | 274 | 150 | All retained items remained unclassified. |
| 5 | 38 | 21 | All retained items remained unclassified. |

### Page 1 labels and travellers

The previous label rules omitted the supplied SCTI captions, including `Destination(s) covered`, `Date your journey starts` and the corresponding journey end and insurance dates. The standard excess had an existing alias. The reader now recognises those captions, normalises punctuation inside the destination label and reassembles neighbouring fragments and wrapped labels within the label column. Offset values still require an explicit column and unambiguous row ownership. Journey, insurance and issue dates have independent rules.

The prior traveller counter required a limited name and birth-date header and tighter left alignment. It now recognises named columns with a separate age or birth-date column and tolerates the tested cell indent. Sequential entries still require entry-shaped content. An unexpected row inside the list leaves the count unresolved. The result and diagnostic retain only the count, field identifier, page and decision.

### Page 2 section assignment

The early continuation check missed the genuine page. Its fallback required a prior invoice heading and particular amount rows within that page. It did not recognise the bare `Premium` heading and did not use the combination of SCTI extras headings to establish continuity. The revised reader uses independent section signals anywhere on a continuation page. It follows named extras, cancellation, pre-existing conditions, premium and tax invoice sections in order, then stops extracting policy facts at the contact section. Amounts in notes columns and cover limits do not become premiums. Paid and total amounts have separate labels. A Medical Assessment reference only identifies a separate document.

### Retained and excluded items

The existing layout filter excludes whitespace-only text items, items with invalid geometry, and rotated or skewed items. The previous genuine diagnostic did not break down those reasons or show which recognised labels were excluded. It is therefore unknown how the 228 excluded items were distributed or whether any genuine field value was filtered out. The layout filter keeps its existing acceptance criteria.

The new diagnostic reports the input text-item count, counts by exclusion reason, safe heading flags, label presence in individual input items, known labels found in excluded items, label presence after reconstruction, and the final page assignment with retained counts by section. The heading flags record recognition signals. The candidate trace and review visibility show which signals actually reached extraction. A rotated fictional label demonstrates how a filtered caption is reported as incomplete even when the rest of the page is readable.

### TravelCare Delay Assist

The earlier continuation rule required a recognised heading among the first six visual rows. The reader now looks for corroborating TravelCare headings and terms on pages following an identified endorsement, with document-boundary checks. It preserves page evidence for the two-hour trigger, NZD 50 digital voucher for each eligible traveller, 24-hour registration deadline, limits of 10 flights and 8 travellers, and the NZD 800 overall voucher cap when evidenced. Registration and the benefit-period window have separate evidence rules. Attached wording and its terms are reported independently of applicability and user-confirmed registration.

## Verification

The fictional five-page PDF covers split and wrapped labels, offset columns, an initially unknown page with multiple section boundaries, notes-column amounts, separate premium and tax invoice tables, a traveller table, and two initially unknown endorsement pages. Regression checks cover source pages, ambiguous values, unclassified sections, a filtered field, privacy-safe diagnostics and the two-stage review in English and Simplified Chinese.

- `npm run check` passed ESLint, strict TypeScript, 448 unit tests, and electricity, Watercare and mortgage data validation.
- `npm run test:dev` passed all eight development browser tests, including the representative SCTI layout using fictional data, diagnostic redaction and localhost restrictions.
- `npm run test:e2e` passed all 178 desktop and mobile tests, including the bilingual SCTI reconstruction and House Insurance, Watercare, mortgage and electricity regressions.
- `npm run build` produced a static export. Path and content scans found no development diagnostic entry points, Pricing Lab paths, private supplier markers, fixture tokens or PDF files.

Checks ran in an isolated copy of the workspace source with Pricing Lab code present. Prior local build artifacts and private files under `.local-data` were left outside the copy. The Git index had no staged changes and no tracked PDFs.

## Remaining limitations

The prior diagnostic establishes the genuine failure stages but does not expose exact text-item boundaries or the content of filtered items. The new parser recognises the supplied captions and controlled layouts. Unfamiliar section headings, unresolved column geometry or a traveller table without reliable structural cues can still require manual correction. Item-level diagnostic flags identify complete known captions, so a caption split across discarded fragments may have no raw-label flag. Page 4 and 5 continuation still requires document-specific corroboration. The genuine certificate needs a private retest before compatibility can be confirmed.

## Private acceptance

1. Start `npm run dev` and open the travel page on localhost.
2. Open **Local SCTI certificate diagnostics** and enable **Collect diagnostics on the next travel PDF**. Upload the original on that local page.
3. Check destinations, journey and insurance dates, the excess and traveller count against page 1. Check the extras, Medical Assessment reference, cover limit, premiums and GST against page 2. Correct any unresolved fields during review.
4. Confirm the review and compare the endorsement conditions and source pages with pages 3–5. Check applicability and registration separately.
5. If any fields remain unresolved, share only **Privacy-safe SCTI diagnostic JSON**. The `before`, `filteredLabels`, `after`, `assignment` and per-field decision entries show where extraction stopped.
