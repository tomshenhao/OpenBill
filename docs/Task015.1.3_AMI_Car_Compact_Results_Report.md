# Task 015.1.3 · Compact AMI Car certificate results

The English and Simplified Chinese Car reader uses one compact list for the provider, cover level, vehicle, cover period, valuation basis, sum insured and interested-party status. Review starts with collapsed evidence. Each expandable row has a native disclosure with one chevron and opens in place. The certificate type, issue date when available and date limitations sit above the list.

The complete vehicle description appears once. Separate vehicle parts remain available for review and correction. The cover-period details identify each endpoint and its PDF page independently. The amount and currency retain separate provenance, and a bare dollar sign prompts a currency check. The interested-party row shows presence only.

Corrections are inside the row they affect. The extra details disclosure holds certificate evidence and the issue-date editor. Blocking errors are visible even if their row is closed. Selecting an error opens the relevant editor and focuses it. Edits clear the acknowledgement, and going back from Explained preserves the edits. Registration is revealed through the private Review action and is hidden in printed output.

Explained leads with reviewed facts and outstanding checks. A single closed disclosure contains the same list in read-only mode with page evidence. Both stages retain the policy-date warnings and point to the Policy Schedule for premiums, excesses, optional benefits and driver restrictions. The presentation uses the existing parser results, validation and privacy boundaries.

## Verification

The browser cases use synthetic PDFs. The standalone HTML reference was not part of the exported app or counted as an application test. Local acceptance for the original certificate is separate.

The first type check caught a conditional that could pass an empty string where the renderer expected a boolean. The first focused browser run also caught clipping in the long-name PDF fixture before the reader laid out the text. The fixture now places the complete name within the physical page, and the overflow checks use the full extracted name.

- The final `npm run check` passed ESLint, TypeScript, all 524 unit tests and the data checks. The production build passed.
- All 14 focused Chromium cases passed in English and Simplified Chinese on desktop and mobile. They covered a 320 px viewport, row activation by pointer, Enter and Space, visible keyboard focus, Axe checks, grouped evidence, invalid-field focus, uncertainty, corrections, print privacy and existing document lifecycle behaviour.
- The full production browser suite passed all 214 tests, and the development browser suite passed all 17 tests.
- The export scan found no PDFs, searched fixture identifiers or Car diagnostic markers.
