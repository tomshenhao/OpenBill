# Task 014.1.3 AMI Contents Insurer Identification Gate

The genuine renewal diagnostic established that the Contents and renewal headings matched, the page 1 footer reached classification and the IAG phrase was present. The first failed gate was `missing-iag-disclosure`.

## Cause and fix

The previous legal-insurer expression already accepted a standalone `IAG New Zealand Limited (IAG)`. It ran on the concatenated text of the entire visual row. A separate page-number cell before the insurer name was enough to reject the disclosure while leaving the IAG phrase flag true. A fictional PDF reproduced that exact combination of flags and the failed gate in the browser. The privacy-safe diagnostic does not establish how the genuine PDF grouped its footer cells.

The Contents classifier now recognises the complete entity in a separate footer cell, with the abbreviation in that cell or the next one. It also accepts the complete name with explicitly separated page metadata. Clause and spacing checks keep IAG mentions in explanatory sentences from qualifying. The regular document-type and conflicting-provider checks still apply, and the insurer evidence points to its physical page.

The AMI flag checks specific brand statements and standalone official domains on the first two text-bearing pages. A policy-documents URL in a sentence does not necessarily meet that rule. The fictional six-page footer reached Review with `amiReferenceDetected: false` because the supported title pattern and the IAG disclosure satisfied the existing fallback. The genuine diagnostic does not show which AMI reference presentation was present.

The change is limited to Contents insurer identification and the diagnostic revision `contents-014.1.3-r1`. Field extraction, the review workflow and browser-only processing are unchanged.

## Verification

The one-page certificate and six-page renewal fixtures reached Review through the active localhost browser. Both reported the new revision, the accepted gate and a matched IAG disclosure. Unit and browser cases cover split footer cells, the insurer’s page reference, unsupported document types, unrelated insurers, House and Motor headings, and incidental IAG mentions.

ESLint, strict TypeScript, all 481 unit tests, the existing data checks, all 13 development browser tests and all 196 production browser tests passed. The production build passed, and the static export contained no Contents diagnostic markers, fixture identifiers, PDF files, Pricing Lab paths or private tariff markers. Git staging was empty.

## Private acceptance

Hard-refresh [the local Contents reader](http://localhost:3000/insurance/contents/), open **Local AMI Contents classification diagnostics**, confirm revision `contents-014.1.3-r1` and enable collection. Upload each genuine original separately. Both must reach Review before genuine compatibility is confirmed. If either fails, share only the diagnostic JSON and its `classifier.gate`. Keep the original PDFs and their contents private.

All changes remained local.
