# Task 012.4 · House Insurance PDF upload stability

## Root cause and reproduction

The previous upload sent PDF.js text extraction to a worker, then ran AMI layout reconstruction, classification and field extraction synchronously in the page. The ten-second Promise timeout could only report a result once that synchronous work returned.

A staged probe with fictional six-page inputs reproduced the stall in classification. The header matcher repeatedly searched the same adjacent rows and retained each intermediate candidate. Dense, title-like fragments multiplied the candidate paths even though the traversal had a depth limit. In a 6,138-item stress probe, layout reconstruction took about 10 ms and classification failed to return before exhausting the Node process heap. Ordinary dense text also increased field-extraction cost through repeated adjacent-cell searches. The browser test uses fictional schedules. The cause on the private PDF still needs local confirmation.

## Fix

- The classifier reuses header alignment results, only retains recognised title candidates, and collects the document’s identity signals in a single pass. Classification stops at 250,000 counted operations. Field matching uses binary search for aligned cells and stops at 2,000,000 label candidates.
- The AMI reader runs reconstruction, classification and field interpretation in a dedicated browser worker. The ten-second deadline covers PDF loading, text extraction and analysis. On timeout or cancellation, the reader terminates its workers and releases its text buffers. Replacing a file or leaving the PDF review cancels the previous run. Only the active upload can update the UI.
- The reader displays a processing status, a cancel control, and a cancellation acknowledgement in English and Simplified Chinese. Unsupported files, local extraction failures, excessive layout complexity and timeouts lead to an explanation and allow a retry or manual review.
- Development-only User Timing entries record loading, text extraction, layout reconstruction, classification, field extraction, final value resolution and the UI state update. Entries contain timing, counts and a safe issue category. The latest entry per stage replaces the previous one. Production has no timing entries for this feature. PDF text, filenames and field values are excluded from diagnostics.

## Performance and regression coverage

| Fictional six-page parser probe | Text items | Result | Elapsed |
| --- | ---: | --- | ---: |
| Dense schedule with ordinary text fragments | 4,642 | Review; 488,834 field label candidates | 438 ms |
| Dense title-like header | 731 | Explicit complexity error at operation 250,001 | 36 ms |
| Same title-like stress input that exhausted the previous parser | 6,138 | Explicit complexity error at operation 250,001 | 79 ms |

These are single local parser measurements, excluding PDF.js loading and browser rendering. A local development Chromium upload of the dense fixture returned all seven diagnostic stages with numeric counts and no document content. PDF.js extracted 4,655 items across six pages. Loading and text extraction took 428 ms and 109 ms respectively. Worker layout, classification and field extraction took 12 ms, 40 ms and 995 ms respectively.

The browser fixture covers wrapped labels, fragmented ordering, repeated headers, a blank amount cell beside description text, named excesses and YES/NO benefit selections. The suite checks source-page evidence, premium interpretation, mandatory confirmation, both languages, and manual fallback. It also checks that a browser animation frame runs during a pending upload, observed worker creation and termination counts match, and cancellation, timeout, replacement and retry work without a reload.

## Verification

- `npm run check` passed lint, strict TypeScript, all 403 unit tests, and all data validators.
- `npm run build` passed. The production export scan found no development timing labels, Electricity Pricing Lab routes or private tariff paths and markers.
- The focused production browser stability suite passed all four checks. Its dense three-upload scenario took 5.5 seconds on desktop and 5.3 seconds on the mobile Chromium profile.
- The full production browser suite passed all 138 tests. The Pricing Lab, pilot endpoint and private tariff path returned 404 in both browser profiles. The policy reader privacy checks passed, including the absence of development timings in production.

## Remaining limitations

The reader still supports digital AMI house insurance schedules within the existing PDF limits. Dense or unusual layouts can reach the work limit. Those documents can be reviewed manually. The genuine customer PDF was never used in development. The remaining acceptance step is to retry that file privately in a local browser, check the preview and verify the displayed values against the source pages before confirming.
