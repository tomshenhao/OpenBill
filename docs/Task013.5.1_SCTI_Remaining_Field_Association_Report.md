# Task 013.5.1 SCTI Remaining Field Association Fix

## Evidence and findings

The latest genuine-document diagnostics reported 556 input items and 328 retained items across five pages. The 228 exclusions were all blank. Page 1 policy details, page 2 extras and premiums, and the endorsement on pages 3–4 were identified. The remaining failures occurred after text retention and page classification. The supplied diagnostics did not give the exact private captions, table geometry or attachment text. The mechanisms below were reproduced with fictional PDFs. Compatibility with the genuine certificate remains pending.

| Field | Diagnostic and reproduced mechanism | Fix and fictional source evidence |
| --- | --- | --- |
| Insured traveller count | Page 1 had a traveller heading but no candidate. A named traveller table without an age or birth-date column was previously rejected, even when it had a specific name header and aligned entries. | Count distinct entries within a clearly headed traveller table. Confirmed repeats with an ordinal or corroborating date count once. Identical name-only entries and malformed rows leave the count unresolved. The fictional table gives three on page 1. |
| Base premium | The premium section was found but the label was not. An itemised caption such as “Your base policy” wrapped at a visual row boundary. The premium heading and column labels were also narrower than the fictional table’s. | Match scoped premium captions across adjacent label lines and recognise an explicit premium-amount column. Extract the fictional NZD 431.26 from page 2. |
| Cancellation upgrade premium | The premium label was not found. A parenthetical upgrade caption broken across two visual rows did not match the older rules. | Associate the reconstructed label with its amount in the premium column. Extract the fictional NZD 136.53 from page 2. |
| Cancellation selection and limit | The cancellation label produced a same-row amount that failed the selection validator. The limit label was not detected. The fictional “Your cover” column reproduced this difference between a monetary cell and a YES/NO cell. | Keep the documented limit, optional selection and charge separate. A positive value in a column explicitly showing chosen cover can establish selection. A generic limit can establish the limit alone. An amount in a notes cell does neither. The fictional page 2 limit is NZD 12,000. |
| Specified high-value items | The label was detected without a candidate. An explicit “None added” in a separate indented cell was outside the older stacked-notice alignment. | Read an exact no-items response in a nearby cell owned by the specified-items heading. A blank cell remains unresolved. Page 2 evidence supports the fictional no-items result. |
| Medical Assessment | The label was detected without a candidate. The fictional reference was split across two lines in the value column. | Recognise an explicit separate-assessment reference in nearby aligned cells. Only the document dependency and its page 2 evidence are returned. A generic notice or an empty cell does not establish a reference or medical coverage. |
| TravelCare deadline | The term was missing from the diagnostic. A two-column attachment can separate the registration clause from its continuation, or state it relative to a benefit period defined on an adjacent page. | Extract an explicit minimum 24-hour advance deadline or corroborate a before-benefit-period registration requirement against the attached definition. The fictional deadline uses page 4 for the registration clause and page 3 for the window. A benefit window alone, a different cutoff, or separately dated endorsement text does not establish this deadline. |

The captured fictional charges are independently reconciled against the invoice total. NZD 431.26 plus NZD 136.53 equals NZD 567.79. The GST field and cover limit remain separate from the two charges. The deadline, 24-hour benefit period, applicability and registration completion remain separate in both languages. The fixture leaves applicability and completion unverified.

## Diagnostic precision and privacy

- `before` and `after` distinguish a whole input label from one recognised only after row reconstruction. `unmatchedLabelHints` reports approximate caption signals for the three monetary fields the parser did not recognise. A blank signal means the current rules found no signal, so it cannot prove the field is absent from the PDF.
- Candidate samples indicate mismatched value types and retain the existing relative-position and wrong-column reasons. The endorsement diagnostic reports a deadline source page and, where needed, the corroborating benefit-window page.
- The opt-in panel stays restricted to localhost development. Text, traveller identities, birth dates, identifiers, medical details and actual amounts are excluded from its JSON. The browser worker uses the PDF text in memory for association and exports only the result and the allowlisted diagnostic signals. No raw-text diagnostic export was added.

## Verification

The fictional fixtures exercise numbered and unnumbered travellers, repeat detection, ambiguous entries, split and wrapped captions, misleading notes, selected cover versus a generic limit, blank cells, separated notices, premium reconciliation and two-page deadline evidence. Browser cases exercise the two-stage flow in English and Simplified Chinese.

- `npm run check` passed ESLint, strict TypeScript, all 455 unit tests and the catalogue and data validations on the final source.
- All six SCTI diagnostic browser tests passed against the final source. The combined development run passed nine of ten tests. The unchanged LAN test observed a same-page navigation on `127.0.0.2:3111/electricity/` and failed its navigation assertion.
- The complete production browser suite passed all 178 tests across desktop and mobile against the final export.
- `npm run build` passed in the isolated source copy. Checks of the static export found no development diagnostic markers, Pricing Lab routes, private tariff markers, fixture markers or PDFs. Git staging was empty and there were no tracked PDFs.

The electricity LAN failure had already occurred on `127.0.0.1:3111/electricity/` in the unchanged Task 013.5 source before this work. A separate baseline run before applying Task 013.5.1 passed all four LAN tests. An observation run in the isolated copy reproduced the navigation on `127.0.0.1` with normal HMR connection, sync and build events. It did not capture a full-reload signal, so the specific navigation trigger remains unverified. The intermittent failure predates the SCTI changes. The electricity route, development server configuration and LAN tests were outside the implementation scope.

## Private acceptance

1. Start the local development server with `npm run dev` and open the travel reader on localhost.
2. Upload the genuine certificate privately. Check page 1 traveller count and page 2 base premium, cancellation upgrade premium, cancellation cover limit, specified items and Medical Assessment reference. Confirm the extracted components against the actual invoice.
3. Confirm the review and compare the separate registration deadline and benefit period with the attached endorsement. Check endorsement applicability and registration completion separately.
4. If anything is still unresolved, enable **Local SCTI certificate diagnostics** before the next local upload. Share only **Privacy-safe SCTI diagnostic JSON**. The label flags, candidate reasons, and deadline page references help identify the remaining association issue.
