# Task 012.9.1 — AMI remaining field extraction

## Findings and changes

The private diagnostic summary and the fictional reproduction both pointed to failures after PDF text extraction. The occupancy and NHCover labels reached the field rules. The two named excesses did not reach candidate selection, and the confirmed view previously hid a Non-NHI Act excess when its label was missing. The exact genuine occupancy response and page 4 text-item geometry remain unverified.

| Field | Failure stage and evidence | Change |
| --- | --- | --- |
| Declared occupancy | Page 2 had one same-row text candidate 168 points from the question, rejected as `format-rejected`. A fictional answer with an `Answer:` prefix and a full stop reproduced that rejection at the same offset. The diagnostic summary cannot establish which wording the genuine PDF supplied. | For `Who lives in the home?`, remove an explicit answer prefix and terminal full stop before validating the entire response. Recognise and translate “You live in the home” without inferring ownership. Examples and unsupported responses remain unresolved. |
| NHCover excluding GST | Page 4 reported `amount-column-unconfirmed` with no eligible candidate. In the reproduction, a table without an Amount heading left the recognisable label without a verified column, so candidate selection never ran. | For the target amount fields, confirm a local value column from the geometry of at least two distinct, explicitly labelled excess rows, including Standard excess. Those rows must agree on the amount position and a separate Notes column. The reader takes the amount only from the target field's cell and retains the GST qualifier. |
| Non-NHI Act property natural hazard damage excess | No page or matched label was reported. A fictional five-line label with an intervening right-only amount baseline exceeded the previous search boundary. The confirmed view also suppressed the field at `not-found`. | Reconstruct the full known label across up to six baselines, including one closely offset right-only baseline. A detached amount still needs a verified column. The named amount remains separate from other excesses. If unresolved, the field appears in the confirmed view and remains editable during review. |
| Methamphetamine contamination excess | No label was detected. Splitting the fictional label into six lines and fragmenting words reproduced the missing match. | Apply the same bounded reconstruction to the exact named label. Read the amount only from its own verified cell in the newly supported layouts. |

The parser uses the existing work budget for neighbour searches and label reconstruction. The PDF pipeline, classification, worker, cancellation and two-stage workflow use their existing code paths. The working page 1 policy start date and the other date, premium and optional-benefit rules were preserved.

## Verification

- `npm run check` passed ESLint, strict TypeScript, 420 unit tests and the data validators. The new positioned-text cases cover all four fields and their source pages, blank cells with misleading note amounts, a missing anchor, misaligned anchors and a column headed Example.
- The localhost development browser processed populated and blank six-page fictional PDFs. The diagnostic JSON reported the four expected statuses and source pages and excluded the fixture filename, wording and values.
- `npm run build` passed. A scan of production paths and asset contents found no AMI diagnostics, Electricity Pricing Lab paths, private tariff markers or fictional policy identifiers.
- All 156 desktop and mobile Chromium tests passed against the production export. The new English and Simplified Chinese cases verify populated fields, source pages, unresolved named excesses and correction followed by reconfirmation. The full suite also covers cancellation, retry, dates, premium interpretation, optional benefits and Pricing Lab isolation.

## Remaining limits and private acceptance

Headerless tables without sufficient aligned reference rows, ambiguous columns, longer label wraps and unfamiliar occupancy wording can remain unresolved. Implementation and automated verification used fictional PDFs. Acceptance with the genuine PDF remains pending.

In the local development preview, upload the genuine PDF privately. Compare page 2 occupancy and the three page 4 amounts and source references with the schedule. Check that unresolved named excesses can be edited under **View evidence and edit details** before finishing the two-stage review. If a field still fails, enable **Local AMI extraction diagnostics** on localhost and share only the **Privacy-safe diagnostic JSON**.
