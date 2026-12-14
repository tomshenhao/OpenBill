# Task 015.1.2 · AMI Car agreed value and sum insured

The fictional one-page AMI certificate now returns the valuation basis and sum insured from its own labelled row. Each fact has a page 1 reference. A bare dollar sign remains visible with a currency prompt until a currency is supplied.

## Reproduction and cause

The existing classifier accepted the fictional certificate. Before the change, the parser and the actual browser PDF worker returned a missing valuation basis and an unreadable insured amount. The Sum Insured row was associated correctly. Its value span began with an explicit basis followed by a colon, so the plain amount parser rejected it. The existing basis rules covered a separate label or a parenthetical qualifier, and neither applied here. The loss happened before rendering or any currency check.

The new rule parses the complete composite only within the associated Sum Insured row and value column. It uses the existing exact-cents validator and the existing candidate sets for duplicates and conflicts. Invalid, zero, incomplete and competing numbers stay unresolved. A bare dollar sign is retained as a display fact, with no ISO currency inferred. An explicit NZD or NZ$ marker supplies NZD.

The parser change is in `src/domain/insurance/car-certificate.ts`. The reader and bilingual copy show the dollar sign and currency prompt and avoid repeating absent vehicle parts when the full description is available. The fixture, parser tests, worker test and browser tests use invented details.

## Verification

Verification uses a local checkout with the current task files and the prior Car changes applied, apart from archived builds in the primary working tree.

- The new parser and browser-worker reproductions both failed against the original implementation. An additional boundary test caught a next-row value being treated as a separate Agreed Value row during the first fix attempt. The fix now prevents that continuation from becoming a new valuation reading.
- `npm run check` passed all 524 unit tests and the configured static and data checks. The build passed and the export scan found no PDFs, searched fixture tokens or Car diagnostic markers. All 17 development browser tests passed.
- All 210 production browser tests passed, including the composite valuation and independent currency correction in English and Simplified Chinese on desktop and mobile.

## Private acceptance

In the local Car reader, use the original certificate in a private browser tab. On the first pass, compare the valuation basis, amount, currency wording and each page reference in Review and Explained before making any corrections. If the source prints only a dollar sign, confirm that the currency remains unresolved. Keep the original PDF and all values private. A successful retest applies to that certificate layout.
