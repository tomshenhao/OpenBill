# Task 012.7 · AMI PDF extraction diagnostics

## What the investigation established

The genuine six-page schedule stayed private. Its field failures still need evidence from a private diagnostic run. A fictional six-page schedule verified that the instrumentation distinguishes a detected occupancy label with rejected value formats, a benefit selection outside the recognised column, and a benefit label in an excluded wording section. A fixture variation reported accepted dates on pages 1 and 2, occupancy on page 2, and NHCover, Non-NHI Act excess, methamphetamine excess and supported selections on page 4. Running the diagnostic probe on the fixture produced the same extraction result as running the parser alone. No matching or validation rules were relaxed.

The trace covers the policy start date, amendment effective date, declared occupancy, NHCover, Non-NHI Act excess, methamphetamine excess and all four supported optional benefit identifiers. It separates a direct PDF text-item match, a reconstructed label match, an eligible label, candidate observations and the final extraction status. The proposed review visibility flag distinguishes an extraction outcome from a display filter. The displayed status belongs to the parser and stays distinct from edits made during review.

## Private run and sharing

1. Start the development server with `npm run dev` if needed. Open `http://localhost:3000/insurance/house/` or `http://localhost:3000/zh/insurance/house/` on the same computer.
2. Open **Local AMI extraction diagnostics** and select **Collect diagnostics on the next PDF upload**. Select the genuine PDF privately.
3. Expand an affected field to inspect its PDF pages, label detection and candidate reasons. Open **Privacy-safe diagnostic JSON** and use the textbox to copy the report. Share that report or just the field identifiers, page numbers, final statuses and reason codes. Keep the policy, normal review screen and other browser output private.
4. Choose **Clear policy and results** when done. Changing workflow or leaving the page also discards the report. Use **View evidence and edit details** to enter a missing value or choose YES or NO for a benefit shown on your schedule, then confirm the review again. User-supplied values are labelled **User-confirmed value**.

The diagnostic report contains field identifiers, page and item counts, value types, outcomes, and relative candidate positions. It excludes the file name, PDF text, evidence excerpts, candidate values and manual entries. The worker creates the report only after opt-in on a loopback development origin. The page keeps it in memory and sends it to no service.

## Reading the reasons

| Observation | What to examine |
| --- | --- |
| A page has no text items | Whether PDF.js could obtain selectable text for that page. |
| A direct label matches but no layout label is eligible | Cell reconstruction, section context or an excluded suffix. `section-excluded` and `label-suffix-excluded` identify observed gates. |
| An eligible label has `no-candidate` or `outside-value-column` | Candidate placement. `outside-value-column` identifies nearby cells screened out by the existing position guards. |
| `format-rejected` or `inline-value-rejected` | The parser saw a candidate and rejected its format or its use as an inline amount. |
| `selection-context-missing` | The existing optional-benefit rule could not establish the selection context. |
| `accepted` with final `conflicting` | The parser recorded distinct valid candidates and left the field unresolved. |
| Final `explicit` with review visibility false | Confirmed-review visibility or document applicability. |

Candidate counts include repeated observations from overlapping label spans. The report retains at most twelve distinct samples per field per page. Horizontal offsets are relative to the first label cell and rounded to twelve points. Row offsets describe the first candidate fragment, including for wrapped values. The direct text probe checks at most 2,500 items per page and matches whole text items. A missing direct match can mean a split label, unfamiliar wording or absent text. It cannot by itself identify the failing stage.

## Verification

- `npm run check` passed lint, strict TypeScript, 407 unit tests and all data validators.
- The localhost Chromium smoke test collected ten field diagnostics across six pages from a fictional PDF. It checked default opt-out, absence of fixture names and values, zero upload requests or page errors, and clearing the report.
- `npm run build` passed. The full export scan found no diagnostic panel, collector or reason markers and no Pricing Lab or private tariff paths. The worker entry remains a thin import so its emitted source asset contains no development references.
- `npm run test:e2e` passed all 144 desktop and mobile Chromium tests on the final export. The expanded reviews verify date, amount, named excess and optional-benefit corrections in both languages, plus renewed confirmation and the user-confirmed provenance label.
