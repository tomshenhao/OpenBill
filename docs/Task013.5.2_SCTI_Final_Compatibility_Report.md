# Task 013.5.2 SCTI Final Compatibility Report

## Scope and evidence

The supplied genuine-document diagnostic summary identifies the extraction stages that failed. It gives no private row text or full geometry, so it cannot establish the exact layout or wording responsible for each failure. The cases below reproduce the observed stages with fictional certificates. The PDF worker, document classifier, section reconstruction and two-stage review flow remain in place.

| Field | Failure stage and cause | Parser change and regression cases |
| --- | --- | --- |
| Traveller count | Page 1 recognised the traveller label and found no count candidate. The genuine row structure remains uncertain. A fictional list of numbered traveller headings with name fields on the following rows reproduced the problem. | Count consecutive, aligned traveller blocks only after the traveller heading, with one explicitly labelled name field per block. The positive fixture counts three and returns page 1 evidence. Missing or competing name fields, skipped ordinals and unsupported layouts remain unresolved. The reader returns the count and source page without returning the names or dates of birth. |
| Base premium | The label was not recognised in the actual premium section. Code inspection established that the old diagnostic scanned caption hints before resolving row scope, so headings in the certificate and endorsement could trigger irrelevant hints. The genuine billing caption remains unknown. | Limit premium hints to the classified premium section. Recognise the bare exact product caption or an explicit base-insurance caption only in an itemised premium table with an amount column. Fictional page 2 evidence supports the component. The product name elsewhere and a notes-only amount cannot supply it. |
| Cancellation upgrade premium | The label was not recognised, although the diagnostic found a hint in the page 2 premium section. The exact caption remains unknown. A fictional amount beside a label with a wrapped extra-charge qualifier exercises the missing alias. | Recognise explicit premium or charge wording in the itemised table. A fictional page 2 charge reconciles with the fictional base and paid amounts. A blank charge cell with an amount in notes stays unresolved. The paid total supplies no component value. |
| Cancellation selection and cover limit | The selection label was recognised and its same-row amount was rejected as a selection. The limit label was not found. A bare monetary candidate gives insufficient evidence of what the amount represents. | Recognise explicit chosen-cancellation-cover captions in certificate extras. A single positive amount owned by such a caption supplies a cover limit and evidence of selection. A generic limit can supply only a limit, and a bare amount beside the option label leaves selection and limit unresolved. The upgrade charge is read from the premium section. |
| Specified high-value items | The label was present without an eligible candidate. The genuine value cell geometry remains uncertain. A fictional value row with an explicit no-items response and a neighbouring notes cell was previously rejected by the single-cell condition. | Read an exact no-items response from the explicit selection column beneath this heading. A blank value lane with “None added” in notes remains unresolved. |
| Separate Medical Assessment | The label was present without an eligible candidate. The exact genuine association is unknown. The fictional document uses a separate-assessment notice over two value rows, with a notes column beside it. | Read a bounded explicit notice from its value column. A notes-only reference does not establish the dependency. The result carries a page reference and a document-reference flag, with no medical details or coverage conclusion. |

## TravelCare deadline provenance

The previous `supported-by-benefit-period` state used separate proof of a before-window registration rule and of a 24-hour benefit window to produce a numeric registration deadline. This is no longer an accepted evidence path.

The deadline now requires a direct advance-registration clause in the attached endorsement. A clause may span aligned lines within its own column. The positive fictional clause is cited on page 4, and the separate benefit window is cited on page 3. The deadline stays unresolved when the attachment states only that registration is required before the benefit period, when the two phrases occur in different columns, or when the statement gives a different cutoff or negates the requirement. In that case the bilingual explanation links to SCTI’s official instructions. Endorsement applicability and registration completion remain unverified without their own evidence. The policy issue date still requires an express date.

## Verification

Fictional regression cases cover the six fields, source-page evidence, premium reconciliation, preserved destinations and dates, excess, GST and paid total, optional selections, and the TravelCare limits and voucher terms. They also check the deadline’s independent provenance and the bilingual unresolved state. The fixtures use synthetic values and identities.

- `npm run check` passed ESLint, strict TypeScript, 457 unit tests and the catalogue and data validations.
- All six localhost SCTI diagnostic browser tests passed. They cover the explicit deadline page, the unresolved deadline with a separate window, and the suppression of premium hints outside billing.
- The complete production browser regression passed all 178 tests across desktop and mobile, including the English and Simplified Chinese SCTI cases.
- `npm run build` passed. Static export path and content scans found no local diagnostic markers, Pricing Lab routes, private supplier tariff markers, fictional fixture tokens or PDFs. Git staging was empty and no PDFs were tracked. Verification ran in an isolated source copy with local private files excluded.

## Genuine-document validation

Retest the original certificate privately in the local browser. Check the page 1 traveller count and page 2 cancellation fields, premium components and notices against the certificate. Check the supporting deadline clause separately from the benefit period. If a field remains unresolved, share only the localhost panel’s privacy-safe diagnostic JSON. The exact genuine row structures still require confirmation, so these results establish fictional-layout compatibility only.
