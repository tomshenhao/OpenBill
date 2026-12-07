# Task 012.9 · AMI House Insurance extraction

## Findings

The private acceptance report identifies four unresolved fields. No genuine PDF or new field-level diagnostic JSON was available for this implementation. The findings below come from reproducing failure modes with fictional six-page schedules and the existing diagnostic collector. The position and text of the genuine candidates still require private confirmation.

| Field | Reproduced failure stage | Correction and fictional result |
| --- | --- | --- |
| Declared occupancy | Candidate identification. The question matched on page 2. Its answer started on a separate visual baseline, while a valid-looking occupancy word in Notes shared the question's baseline. The old reader chose the note. An unsupported note would instead fail validation. | Use an explicitly headed Answer column for `Who lives in the home?` and join a wrapped answer within that column. The fixture reads the owner occupancy on page 2. The existing occupancy choices still govern validation. |
| NHCover | Candidate validation. Text extraction, visual rows and `NHCover (excluding GST)` detection succeeded on page 4. PDF text items assembled a currency expression with both an NZD prefix and a dollar sign. The strict number parser rejected the unnormalised expression. | Normalise the split NZD currency prefix for the target AMI amounts before applying the existing numeric validator. The fixture reads NZD 184,250 excluding GST from its amount column. Blank or competing amounts stay unresolved. |
| Non-NHI Act natural hazard excess | Label reconstruction. The fictional amount was on a separate baseline between two parts of the exact excess name. The next-row search stopped at the value column and never assembled the label. | Allow one offset baseline in the verified amount column while reconstructing the known wrapped label. The fixture reads NZD 4,325 on page 4 and keeps the independently labelled special excess separate. |
| Methamphetamine contamination excess | Candidate identification. The label reconstructed successfully on page 4, but its amount sat below the final label baseline. The previous search ended at that baseline. | Check the immediately following baseline in the verified amount column when it belongs to the label and is separated from the next label. The fixture reads NZD 2,675 on page 4. An equally close neighbouring label leaves the amount unresolved. |

The fictional failures occurred after PDF.js produced positioned text. The confirmed browser review displays the corrected fields and their physical source pages using the existing evidence and provenance mapping. Worker isolation, cancellation, retry, manual corrections and the two-stage confirmation flow use their existing paths.

## Boundaries and remaining limitations

An offset value must be within 12 points, in its established value column, and clear of an equally close next label. Wrapped occupancy text stops when a new label starts. The parser keeps the description boundary and leaves conflicting valid amounts for manual review. Only the three target monetary rules normalise the NZD prefix. The shared currency and premium rules continue to validate their existing formats.

Unfamiliar occupancy wording, an offset value without a recognised column or a more ambiguous arrangement can remain unresolved. Diagnostic results from fictional layouts establish the reproduced failure stages. The precise causes on the genuine PDF remain uncertain until a private rerun.

## Verification

- `npm run check` passed ESLint, strict TypeScript, 415 unit tests and the data validators. New cases cover the four populated and blank fields, page-level evidence, two competing amounts, an amount at the description boundary, foreign currency and an offset value tied between two labels.
- The localhost development browser processed the populated and blank fictional PDFs through PDF.js and the existing worker. The diagnostic JSON reported all four fields as explicit or unreadable respectively across the six pages. Checks confirmed the fixture filename, values and notes were absent from that JSON.
- The production build passed. The static export scan found no local AMI diagnostic features, fictional policy identifiers, Electricity Pricing Lab paths or private tariff markers.
- All 42 relevant desktop and mobile Chromium tests passed on the final build. They cover the bilingual House Insurance review, source pages, blank fields, confirmation and manual corrections, worker responsiveness and recovery, and Pricing Lab isolation.

## Private acceptance

Open `http://localhost:3000/insurance/house/` or `http://localhost:3000/zh/insurance/house/` in the development preview and select the genuine policy privately. Compare declared occupancy on page 2 and the three amounts on page 4 with the original schedule before confirming. Use **View evidence and edit details** for any item that remains unresolved. If a field still fails, enable **Local AMI extraction diagnostics**, repeat the upload and share only the **Privacy-safe diagnostic JSON**. Clear the results when finished.
