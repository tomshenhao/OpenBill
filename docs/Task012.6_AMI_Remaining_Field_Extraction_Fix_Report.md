# Task 012.6 · AMI remaining field extraction

## Investigation

Private acceptance confirmed the PDF now finishes on localhost. The genuine schedule stayed private. A new fictional six-page schedule reproduces the reported field failures with text flowing across baselines, fragmented reading order and labelled amount and selection tables. Before the change, dates, occupancy, NHCover and most target rows were unreadable on that fixture. One excess continuation reset the section, letting an explanatory amount appear as an NHCover excess.

| Field | Reproduced cause and change | Evidence pages in the fixture |
| --- | --- | --- |
| Policy start | A day and its month/year occupied different lines under From, and a repeated date had its year on a later line. The parser now checks bounded, aligned continuations and keeps the From and To columns separate. | 1 and 2 |
| Amendment effective date | Time and date were on separate lines below the amendment declaration. Adjacent, aligned fragments can now form a single validated date. | 1 |
| Declared occupancy | The phrase was split below the first value cell. Aligned fragments can now form a recognised occupancy value. | 2 |
| NHCover amount | The previous reader tried the cell immediately beside the label. It now uses the labelled amount column when present and keeps an explicit GST qualifier. | 4 |
| Special natural hazard and methamphetamine excesses | The special excess label had punctuation and both labels wrapped. A standalone continuation reading `excess` could reset the table state. Recognised continuations retain the existing table, and each named excess uses the amount on its own label baselines. | 4 |
| Optional benefits | The selection heading `YES / NO` was unrecognised. The reader now accepts it when paired with an explicit benefit header and reads the selection in that column. | 4 |

## Safeguards and unresolved values

- Multiline values stay within the local column and stop at a new label in that column region. Tests check that an adjacent To value or a year in a separate labelled row cannot fill a partial start date.
- The labelled amount column stops before the next labelled column. Figures in example or description columns cannot fill a blank amount. NHCover and its excess remain independent. A wrapped natural hazard excess still cannot populate the generic special excess field.
- A blank selection remains unknown even if a description column contains YES or NO. Generic policy wording still cannot add selections, and the confirmed review explains when no selections can be established. The principal named excesses stay visible with a missing or unreadable status and source-page evidence when a label was recognised.
- Extraction still uses the existing browser-only worker pipeline, bounded work, cancellation and confirmation. Regression tests check exact source pages, the zero adjustment, missing annual premium, home sum insured and standard excess alongside the new fields.

## Verification

- `npm run check` passed lint, strict TypeScript, 406 unit tests and all data validators.
- `npm run build` passed. Its static export contained no Pricing Lab paths, private tariff markers or development timing markers.
- `npm run test:e2e` passed all 144 desktop and mobile Chromium tests on the final build. New tests verify the fictional schedule and its evidence pages in both languages, including unresolved benefit selections. The existing privacy, worker lifecycle, cancellation, confirmation and production isolation checks also passed.
- The separate local Pricing Lab suite passed eight browser tests. A fictional PDF also reached review in the existing localhost development preview and left the NHCover amount unresolved when the value appeared only in the Example column.
- The separate LAN development suite timed out waiting for HTTP readiness in an isolated workspace, including a retry with a separate build directory. The running localhost preview remained available for the AMI smoke test and private acceptance.

## Remaining limitations

This verifies the reproduced layouts using fictional PDFs. The genuine schedule still needs private acceptance on localhost. Unknown headings and date, occupancy or value formats may remain unresolved. Selection tables that use marks without a labelled column and rows with indistinguishable unlabelled numeric columns still require manual review. The review retains uncertainty for missing or conflicting evidence.
