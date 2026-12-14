# Task 015.1.1 · AMI Car Certificate Classification Fix

Two fictional layouts reproduced the rejection and now reach Review. The genuine certificate still needs a private retest to establish which gate rejected it and to confirm compatibility.

## Reproduced causes

1. **Split insurer disclosure next to footer metadata.** The old matcher split the entire footer row at pipe characters, then only attempted to rejoin a split insurer name if the resulting part count still matched the PDF.js cell count. A pipe in a neighbouring metadata cell broke that condition. The fictional footer contained the complete IAG name across nearby visual cells but the classifier rejected the document.
2. **A required standalone policy section heading.** The old classifier made its title-search area empty when it could not find a recognised standalone section heading. The fictional certificate contained both expected titles and labelled cover and vehicle fields. It was rejected before either title could match.

The original is a private acceptance reference. These are confirmed causes on fictional reproductions, and the original layout and its failed gate remain unverified.

## Changes

The Car classifier uses the established Contents disclosure matcher for the complete IAG entity, page markers and unrelated prose checks. The Car footer handling keeps metadata separate and joins only nearby fragments consistent with the legal name. Visual rows are reconstructed in coordinate order, including if the footer appeared first in the PDF text stream.

Car title discovery can precede a block with an explicit cover level and vehicle description when there is no standalone policy heading. Acceptance still requires the Car and Certificate of Currency titles, the personalised AMI template or an explicit AMI reference, and an accepted IAG disclosure in the footer. Conflicting providers, other insurance headings, other document types and insufficient evidence remain rejected. The existing fields and review stages are unchanged.

The opt-in diagnostic shares the Contents panel and loopback host rule. It reports the worker revision, PDF parsing result, page and text-item counts, both heading flags, the IAG phrase and disclosure flags, footer inclusion, the failed gate and the final classification. A PDF that fails before classification reports its PDF gate separately. The report is cleared on replacement, clear, cancellation and page exit. It contains fixed codes, booleans and counts. It contains no PDF excerpts, filenames, registrations or other personal details.

## Verification

Automated tests used fictional documents in an isolated local verification checkout so the archived builds in the original workspace did not affect lint.

- `npm run check` passed ESLint, strict TypeScript, 514 unit tests and the data checks.
- The full development suite passed all 16 tests. Six Car and Contents diagnostic cases passed again after the final worker packaging change. They verified consent, rejection gates, report redaction and exclusion on the alternate development host.
- The broad production browser run passed 205 tests and timed out once waiting for a field after a language switch in the existing Chinese mobile House review. The final build passed all 28 focused Car, Contents and House browser tests, including that House case and the Car privacy checks.
- The final production build and export scan passed. The exported Car worker entry contains only an import. The Car diagnostic panel, revision, report fields and gate markers were absent from the production export, as were PDFs and the searched fixture markers.

## Private retest

1. Start OpenBill with `npm run dev`. Open `/insurance/car/` or `/zh/insurance/car/` on the loopback address shown in the terminal, then hard-refresh the page.
2. Open **Local AMI Car classification diagnostics**. Check that the expected revision is `car-015.1.1-r1` and enable collection before selecting the genuine PDF.
3. Check that the diagnostic JSON reports revision `car-015.1.1-r1`. If the revisions differ, restart the local development server from the OpenBill checkout and repeat the upload. If Review opens with `finalClassification: "accepted"`, check the extracted values against the original privately.
4. If it still fails, share only the diagnostic JSON. The `classifier.failedGate` field identifies the first rejecting classification condition. If `finalClassification` is `"not-run"`, check `pdfGate` for the earlier PDF failure. Keep the PDF and its contents in the browser.

All work remained local.
