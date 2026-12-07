# Task 012.8 · AMI diagnostic-driven extraction

## Evidence and findings

The genuine schedule's shared diagnostics describe six pages, 602 text items, 369 positionable items and 237 reconstructed rows. The raw-label probe reached every page without hitting its cap. The report supplied field outcomes and position metadata. The genuine PDF and its extracted text stayed private.

| Field | Shared evidence and reproduced cause | Change and expected result on the fictional fixture |
| --- | --- | --- |
| Policy start | Page 2 reported four format rejections, with same-row candidates about 168 points from the label. The previous reader rejected a fictional `From` date followed by a sentence. The matcher also required `date` in a `Policy start` label. The private candidate text is unknown. | Accept `Policy start` and a validated leading date in an associated field value. The fixture reads 17 April 2026 from pages 1 and 2 and 17 April 2027 from the separate To column on page 1. Competing valid start dates produce a conflict. |
| Amendment effective date | Page 1 reported one rejected candidate at offset zero. A fictional inline amendment statement reproduced rejection when a following sentence was part of the candidate. Zero offset alone does not identify the private candidate. | Read the first date clause only when the whole leading clause validates. The fictional amendment is 2 October 2026 on page 1. The separate issue footer remains 5 October 2026. A competing date in the clause and dates later in unrelated prose remain unresolved. |
| NHCover | Page 4 reported one rejection at offset zero. The earlier rule stopped its label match before `(excluding GST)`, allowing that qualifier to enter the value path. This is reproducible. The private report cannot establish the amount column's coordinates or headings. | Consume the qualifier as part of the label and parse the protected currency cell. The fictional page 4 amount is NZD 300,000 excluding GST and the private home sum insured remains a separate field. A blank amount stays unresolved beside a numeric description. |
| Declared occupancy | The label was undetected. `Who lives in the home?` was absent from the recognised labels. | Recognise the supplied question and retain the existing allowed occupancy values. The fixture reads the stated owner occupancy on page 2. |
| Non-NHI Act excess | The label was undetected. The earlier matcher could reject a spaced or non-breaking hyphen. A four-line fictional label also exceeded the three-line reconstruction limit. The private line breaks are unknown. | Support local hyphen variants and a fourth aligned line for a recognised incomplete named excess. The fixture reads NZD 5,000 on page 4. Claimed continuation cells cannot supply a duplicate generic hazard or special excess. |
| Methamphetamine excess | The label was undetected. The existing phrase is recognised on fewer lines, but a four-line fictional word and label wrap reproduced the failure. The private item boundaries are unknown. | Use the same bounded continuation rule for this exact label. The fixture reads NZD 2,500 on page 4. |
| Optional benefits | Heritage, glass and bathroom fixtures, and matching floors had raw and reconstructed matches but were section-excluded. The supplied `Your home optional benefits` heading was missing from the heading rules. | Recognise that heading within the schedule and require an identifiable `Added to Policy?` value column. The fictional page 4 selections are YES, NO and NO for glass, matching floors and heritage respectively. A blank selection remains unknown. Later generic text cannot override selections or add lifestyle fencing. |

## Safeguards and tests

The reader searches only eligible schedule regions and label-associated candidates. It records the validated date clause as evidence and discards following prose. A detached, qualified NHCover amount needs a recognised amount column or a description boundary with no competing headings. The `amount-column-unconfirmed` diagnostic identifies when the parser leaves the amount unresolved for lack of that boundary. The negative fixture includes a numeric Example column before Description. Named excesses remain separate schedule figures, subject to policy conditions and confirmation.

The fictional six-page PDF contains multiple columns, wrapped labels, inline and detached dates, repeated headers, a separate issue footer, misleading explanatory figures and optional benefit flags in a notes column. Unit cases also check absent column context, blank cells, differing dates, and reported diagnostic offsets. Browser tests cover the English and Simplified Chinese reviews. The browser-only worker, cancellation, confirmation and development-only diagnostic export continue to use their existing paths.

## Local verification

- `npm run check` passed ESLint, strict TypeScript, all 411 unit tests and the data validators.
- The localhost development smoke test accepted nine targeted fields in the fictional PDF and found lifestyle fencing absent. The diagnostic JSON contained no fixture values or filename.
- `npm run build` passed. The production export scan found no diagnostic collection or UI markers, fictional policy identifiers, Electricity Pricing Lab paths or private tariff markers.
- The full 148-test Chromium suite passed before the final ambiguity safeguards. The final export passed all 38 affected desktop and mobile Chromium tests covering House Insurance, bilingual PDF extraction and confirmation, worker responsiveness, cancellation and retry, and Pricing Lab isolation.

## Private acceptance

Retest the genuine schedule privately on the localhost development preview. Check both start date references, the amendment and issue dates, occupancy on page 2, and the amount, excess and benefit rows on page 4. If any field stays unresolved, share only the privacy-safe diagnostic JSON from **Local AMI extraction diagnostics**. The fixes verified here follow the supplied wording and reproducible layouts. The private document's complete compatibility and the exact contents of its rejected candidates still require that retest.
