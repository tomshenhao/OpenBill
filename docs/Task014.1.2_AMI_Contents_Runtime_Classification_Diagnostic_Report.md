# Task 014.1.2 AMI Contents Runtime Classification Diagnostics

The active browser reached Review for both fictional documents and reported `contents-014.1.2-r1` with `latestClassifierInvoked: true`. The exact cause of the genuine-document failures remains unconfirmed. The owner still needs to run both originals privately.

## Running application

- The working branch was `feature/task006-3-watercare-ux` at `fb159f9`. The prior Contents changes were present in the working tree as local changes. Git staging was empty.
- Both the named localhost and IPv4 loopback addresses served the Contents development page on port 3000. One listener owned the port, PID 3604. Its parent was the Next.js development launcher in the OpenBill workspace. No conflicting listener appeared on ports 3001, 3002, 3100 or 3111 at the initial check.
- The Next.js process and its development lock predated the previous classifier edit. A fictional certificate reached Review on that process before this task’s patch. The initial renewal probe was inconclusive. After the patch, a fresh browser session connected to the same port and verified the new worker revision and an accepted gate for both fictional documents. This confirms the instrumented localhost runtime. A previously open tab can be checked with the same revision indicator.

## Classification path and footer

Only heading discovery is restricted to the first 16 visual rows on the first text-bearing page. The issuer scan sees reconstructed rows across the document, including the footer. The shared layout utility sorts by coordinates, so PDF stream order alone does not exclude a footer. Blank text, invalid geometry and non-horizontal text may be filtered before the issuer scan.

The diagnostics compare PDF.js text items in the lower 15% of page 1’s PDF coordinates with the footer rows that survive reconstruction. A visible IAG phrase and a matched legal-insurer disclosure are separate booleans. A fictional PDF with an IAG phrase in the footer reached the insurer gate and was rejected because its line was only a reference. A fictional legal-insurer footer emitted first in the PDF stream was retained and accepted in both the one-page and six-page cases. A rotated fictional footer item was reported as geometry-excluded. These are verified failure mechanisms, not findings about either genuine document.

The Task 014.1.1 route for a specific Contents title plus a legal-insurer disclosure still applies when the AMI logo lacks selectable text. This task adds observation at the existing gates. Heading signatures, insurer matching rules, geometry tolerances and Contents field extraction are unchanged.

## Diagnostics and error messages

The bilingual panel is opt-in on loopback development hosts. Its JSON reports the worker revision, whether the classifier ran, PDF opening status, physical page count when available, page 1 text-item count, normalized heading signals, issuer signals, footer retention, the first failed gate and the final outcome. It uses booleans, counts and fixed identifiers. PDF text, names, addresses, amounts, identifiers, filenames, exception messages and stacks never enter the report. Clear, cancellation, replacement or page exit removes the previous report.

Loading failure, text extraction failure, insufficient identification evidence, unsupported document type, classifier exception and policy review failure now have distinct user messages. Parsing can succeed while text extraction fails. A null count means its stage did not reach the measurement, for example when the PDF could not be opened. A false heading signal on a load failure does not indicate that the heading was checked.

## Verification

- `npm run check` passed ESLint, strict TypeScript, 473 unit tests and all configured data checks.
- `npm run test:dev` passed all 13 cases, including the two fictional footer paths, exclusion on the alternate development host, and the existing Travel diagnostics. The Contents checks verified that no PDF text, fictional identifiers or filenames appeared in the report.
- `npm run test:e2e` passed all 196 desktop and mobile cases, including the House and Travel regressions and the Contents confirmation, cancellation and privacy checks.
- The production build passed. Export scans found no Contents diagnostic revision, panel strings, diagnostic field markers, PDFs, fixture identifiers, Pricing Lab paths or private tariff markers.

## Private browser acceptance

1. Open a fresh tab at `http://localhost:3000/insurance/contents/`. In the local checkout use `npm run dev` if the port has no server. If the expected revision is missing after a hard reload, stop the existing development server from its own terminal and restart it from the OpenBill workspace.
2. Expand **Local AMI Contents classification diagnostics**. Check that it shows expected revision `contents-014.1.2-r1`, then enable collection.
3. Select the genuine one-page certificate and confirm that the report shows `pageCount: 1`, the certificate heading signal and `latestClassifierInvoked: true`. Record whether Review appears. Clear the policy and repeat for the genuine six-page renewal. Check for `pageCount: 6` and the renewal heading signal.
4. If either upload stops, share only the JSON in the diagnostic panel. The fields `outcome`, `pdfGate`, `classifier.gate`, `page1FooterTextIncluded` and the two footer IAG flags locate the next investigation. A `pdfGate` of `partly-image-only` indicates that at least one page had no selectable text, so classification was skipped. An IAG phrase in a retained footer with a false disclosure flag and `missing-iag-disclosure` identifies the issuer matching gate. Zero retained footer text warrants checking the PDF.js counts and geometry before changing a matching rule.
5. Acceptance requires both originals to reach Review. Keep both PDFs and their values in the local browser, and validate extracted fields separately.

All work remained local.
