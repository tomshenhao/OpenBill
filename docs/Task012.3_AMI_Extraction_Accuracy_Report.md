# Task 012.3 · AMI extraction accuracy

## Reproduction and root causes

The previous parser missed all ten reported fields on a fictional six-page schedule assembled from the reported layout characteristics. It still classified the document as an AMI amended home schedule and read the cover level, issue date, end date and zero adjusted premium. The reproduction used synthetic text coordinates. The browser test uses a fictional PDF through the local PDF.js worker and verifies the resulting values and evidence pages.

- The parser already sorted horizontal text items into visual rows. It looked for date columns too close to the period heading and expected stacked values closer to their labels. Its date format rejected dotted meridiem followed by a comma.
- Label reconstruction stopped after two baselines and could lose a value printed beside an earlier fragment. The property and occupancy validators also rejected the two reported descriptions.
- NHCover was outside the parser's permitted section on an excess page, and its amount validator rejected a GST qualifier. Review also reproduced two incorrect associations. A wrapped natural hazard label populated the generic special excess field, and a sample amount in a description column filled a blank NHCover amount.
- The optional benefits parser did not recognise the `Included?` column. An apparent YES or NO in a description column cannot establish selection.

## Changes and field coverage

The AMI rules now use bounded label spans of up to three baselines and inspect the value beside the label fragments. Date columns are scoped to a labelled insurance period and a blank From cell stays unresolved when only To has a date. The parser keeps the wrapped natural hazard label in its own category, uses recognised description column headings to constrain amount extraction, and preserves an explicit NHCover GST qualifier. Benefit selection uses the recorded selection column, and generic explanations are excluded. The identity classifier, shared PDF reader, premium rules, manual mode and confirmation workflow are retained.

| Field | Fictional expected value | Physical PDF pages |
| --- | --- | --- |
| Policy start | 17 April 2026 | 1, 2 |
| Amendment effective date | 2 October 2026 | 1 |
| Property type | Townhouse, Terrace House or Duplex | 2 |
| Declared occupancy | Owner lives in the home | 2 |
| Natural Hazards Cover | NZD 300,000 excluding GST | 4 |
| Special natural hazard excess | NZD 5,000 | 4 |
| Methamphetamine contamination excess | NZD 2,500 | 4 |
| Excess-free glass and bathroom fixtures | YES | 4 |
| Matching floor coverings | NO | 4 |
| Additional costs for heritage homes | NO | 4 |

Unit coverage verifies exact physical pages for all ten fields and the previously working AMI/IAG identity, amended document type, cover level, issue and end dates, home sum insured, settlement basis, standard excess and zero adjusted premium. An absent annual premium stays unresolved. The browser test checks the same ten values and their evidence after explicit confirmation. The fixture includes shuffled text order, repeated headers, split labels and values, three-column rows and generic example cover on a later page. That later page cannot override schedule selections or add an optional benefit.

English and Simplified Chinese distinguish extracted values, recognised labels with unreadable values, missing matches, conflicts, confirmed values and user entries. The evidence for an unreadable value shows the recognised label and page. A benefit row evidenced in the document can show YES, NO or unknown. Generic benefits without schedule evidence are omitted from the explanation and editor.

## Remaining limitations

The parser recognises supported English labels and value formats in digital AMI home schedules. Unfamiliar headings, layouts beyond the bounded row and column rules, compound excess formulas, and unclear document sections can still leave fields unresolved. In an unlabelled table, an amount printed by itself in an explanatory column can resemble a selected value. Check the labelled row and amount against the original schedule during confirmation. The missing status means the parser found no matching entry and may miss an unfamiliar label. Scanned or image-only schedules require manual review. A confirmed explanation still needs the matching policy wording for exclusions and conditions.

## Verification and privacy

- `npm run check` passed ESLint, strict TypeScript, all 402 unit tests and the repository data validators.
- `npm run build` produced the static export. The export scan found no Electricity Pricing Lab or private tariff paths or markers.
- `npm run test:e2e` passed all 134 desktop and mobile Chromium tests. The six-page fixture passed in English and Simplified Chinese. The Pricing Lab, pilot endpoint and private tariff path returned 404 in both browser projects.

Only fictional PDFs and values were used. The local browser tests check for policy data in requests, logs, browser storage, cookies and URLs, and verify that clearing or leaving the view removes temporary results. Browser screenshots, traces and video are disabled. The browser reads the file through the same-origin PDF.js worker. No external AI, OCR or cloud processing was introduced.

## Private acceptance

1. Run `npm start` from the locally built workspace. Open the House Insurance page at `http://127.0.0.1:3000/insurance/house/` or `http://127.0.0.1:3000/zh/insurance/house/`.
2. Choose the genuine digital AMI schedule privately in your browser. Check the period and amendment against pages 1 and 2, the property and occupancy against page 2, and the cover, excesses and benefit selections against page 4.
3. Use **View evidence and edit details** for mismatches or unresolved entries. Compare repeated dates with both source pages. Confirm the details, then check the explanation and clear the policy results when finished.

The genuine schedule remains to be checked privately. This work was implemented and tested locally.
