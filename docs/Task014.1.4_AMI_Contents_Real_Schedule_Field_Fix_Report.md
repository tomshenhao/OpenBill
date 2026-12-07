# Task 014.1.4 AMI Contents Renewal Schedule Field Fix

The updated Contents reader extracts both policy dates and the inclusive premium total from a fictional six-page reproduction. The active localhost worker showed all three fields as extracted from the PDF. The genuine schedule still needs private verification.

## What changed

- The old date parser expected a bare calendar date and a single value cell. In the fictional reproduction, it rejected time-qualified dates, including a date and time in nearby cells. The policy start, end and Period of Insurance now accept supported time formats, including midnight. Nearby cells are joined only within the date’s value area or From/To column. The reader displays the printed calendar date without a timezone conversion. The issue and payment due date rules remain separate.
- An explicit Period of Insurance row near the start of a new page can supply the dates even when the preceding page ended in another section. A period in the current page’s notes remains outside the policy evidence. Matching dates retain evidence from both pages. Conflicting readings remain unresolved and editable.
- The total matcher now recognises `PREMIUM TOTAL (Incl. GST)` in the premium area and cites the page containing it. Amount Due remains a separate reported value, and payment status remains unknown. The existing arithmetic check compares the base premium, levy and GST with the explicit total when all four amounts are available. An absent total stays unresolved.

## Declarations

The existing display paths already show the number of storeys, security type and contents stored away under property declarations. Payment frequency is available under the policy details in Review and in the premium section of Explained. Explained displays values that were read or confirmed. The fictional browser cases verify all four in both stages, so the declaration parser and display rules remain unchanged. The genuine schedule’s results for these fields still need checking against the original.

## Testing and private acceptance

The fictional tests cover midnight, split date values, From/To columns, nearby notes, mismatched dates and totals, invalid and missing values, and manual corrections. Browser tests verify evidence on pages 1 and 3 for the dates and page 2 for the total. A corrected date carries user confirmation and no PDF citation.

ESLint, strict TypeScript, all 486 unit tests, the configured data checks, the production build, all 200 desktop and mobile browser tests and all 13 development browser tests passed. The existing privacy checks passed, and the export scan found no policy PDFs, fictional identifiers, development diagnostic markers, Pricing Lab paths or private tariff markers. Both local production Contents pages retained the connection restriction. Git staging was empty.

In [the local Contents reader](http://localhost:3000/insurance/contents/), open the genuine renewal, check both coverage dates and their evidence, and verify that Total Premium and Amount Due are separate. Confirm the review and check the arithmetic and property declarations against the original. Keep the PDF and its values in the private browser session.

All changes remained local.
