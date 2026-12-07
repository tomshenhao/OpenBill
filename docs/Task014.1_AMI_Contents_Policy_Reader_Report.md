# Task 014.1 AMI Contents Policy Reader

The local beta reads supported digital AMI Contents Insurance Certificates of Currency and Renewal Policy Schedules. Both existing Contents guide routes offer PDF review and an explanation in English and Simplified Chinese. Verification uses fictional PDFs. The original documents still require private acceptance testing.

## Architecture

The Contents reader uses the shared browser PDF extraction utility, its existing resource limits and the same-origin PDF.js worker. A dedicated Contents worker reconstructs visual rows with the shared insurance layout utility. It returns recognised facts, statuses and page references. Raw text items remain in the worker. The Contents page holds only the current review and corrections in React state. It follows the existing House and Travel confirmation pattern and uses the shared policy evidence types.

The feature was implemented in the current worktree and verified on an isolated checkout of GitHub `main` at `71dc3fcf6391d468e7d9237851bc25a1621e8e49`, the Travel beta merge. Only the Contents change set was copied for verification. The existing House, Travel and other module implementations in that checkout came from the release baseline.

## Classification and field coverage

Classification requires an AMI brand signal, a Contents Insurance product title and a supported document heading. It recognises supported split titles and distinguishes a snapshot certificate from a proposed renewal schedule. A filename, a generic IAG mention or a reference to a certificate in an unrelated document cannot establish support. Ambiguous headings, other named brands and standalone wording, invoice, receipt and renewal invitations are rejected.

| Evidence area | Fields the reader can recognise |
| --- | --- |
| Policy | AMI brand, explicit disclosure of IAG New Zealand Limited, product title, issue date, policy period, contents sum insured and cover level |
| Renewal and payment | Base premium, Fire and Emergency levy, GST, total premium, amount due, due date, payment frequency, stated instalment options and amount per instalment |
| Excesses | Standard, additional, natural hazard, methamphetamine contamination and unoccupied property excesses under recognised labels |
| Declarations | Insured property reference and insured-party presence, occupancy, property type, storeys, security and declared contents stored away, including a labelled amount |
| Optional benefits | Lifestyle block contents and tools of trade, and excess-free spectacles, dentures and hearing aids. Each supports Yes, No and Unknown |
| Supporting wording | An explicit instruction to read the policy wording and a labelled AMI wording code where available |

The parser associates values with their row and recognised value column. It handles selected wrapped labels and dates presented in a labelled From/To grid or range. Notes columns, generic examples and unrelated amounts cannot complete missing fields. The arithmetic check uses the base premium, levy, GST and total when all four are present. It never uses the amount due as a substitute or infers payment.

## Review, correction and explanation

The first stage prioritises coverage dates, the sum insured, premium figures, standard excess and cover level. Optional benefits, property declarations, detailed policy information and editing can be expanded. A field may be extracted, not found, unreadable, conflicting or left unresolved. Manual corrections are labelled separately and carry no PDF citation. The original field references stay available in the editor. Dates and amounts are validated for format, and reversed coverage dates must be corrected or cleared before confirmation. Each review or edit requires the user to confirm before viewing the explanation.

Evidence consists of the document type, one-based physical PDF page and the matched field or section. In the fictional renewal test, the total premium and amount due cite page 2, named excesses cite page 3, and benefit selections cite page 4. In the fictional certificate, the dates and insured amount cite page 1, even though the relevant rows are split across several lines or placed in separate columns.

The certificate explanation describes an issue-date snapshot and asks the user to verify current policy status. The renewal explanation describes a proposed period and distinguishes the invoice amount from evidence of renewal or payment. The contents sum insured explanation prompts a replacement-cost check without judging adequacy. The optional-benefit explanation distinguishes opting out of the named extra from the broader protection that might still apply under the wording. [AMI contents sum insured guidance](https://www.ami.co.nz/contents-insurance/sum-insured)

The explanation links to AMI’s official documents. An edition extracted from the schedule is displayed as a reference to check. The reader does not establish a match to a separate wording document, select the newest edition, infer item limits, or assess claim eligibility. [AMI policy documents](https://www.ami.co.nz/policy-documents)

## Privacy

There is no server upload, OCR, external AI, persistence or policy telemetry. The file input has no displayed filename. The worker records only the presence of labelled names and property references, and returns recognised declaration categories instead of arbitrary address, identity or security text. The worker is terminated on completion, cancellation, timeout or error. Clear, replacement, page exit and restored navigation discard the previous review. PDF evidence uses fixed field labels so it does not contain excerpts from personal policy text.

## Local verification

- `npm run check` passed ESLint, strict TypeScript, 459 unit tests and the catalogue and data checks. Thirteen new unit cases covered document identification, row and column associations, named excesses, precise premium arithmetic, evidence and unresolved or manually entered fields. The roadmap consistency check and production build passed.
- `npm run test:e2e` passed all 192 desktop and mobile cases, including 10 new Contents cases. They checked both languages, review and confirmation, unsupported or damaged PDFs, accessibility at 320 pixels, clear and retry, worker termination, browser requests and storage. The existing House, Travel, electricity, Watercare and mortgage browser cases passed. The first run exposed a guide test that expected zero inputs on Contents. It now asserts one file picker in the PDF-enabled guides and preserves the guard against other form fields before a file is chosen.
- Both Contents routes returned HTTP 200 on the loopback production preview with `connect-src 'none'`, `form-action 'none'` and `Referrer-Policy: no-referrer`. Both Pricing Lab routes and the private-data probe returned HTTP 404. The export scan found no PDF files, synthetic identifier markers, development diagnostic UI, analytics markers or private tariff paths. Git staging was empty.

## Known limitations

- Title aliases, table headers and field labels reflect synthetic layouts derived from the task brief. Genuine AMI layouts, complex page structures and older terminology may leave fields unreadable.
- The beta requires selectable text on all pages. Scans, locked files, oversize PDFs, standalone supporting documents and other insurers are outside the supported scope.
- Unrecognised excess and benefit labels, unsupported declaration wording and unclear currency associations remain unresolved. The reader leaves coverage in force, payment status and the authoritative wording edition to be verified with AMI.

## Private acceptance and Task 014.2

1. From the local checkout, run `npm run dev` and open `http://127.0.0.1:3000/insurance/contents/` or `http://127.0.0.1:3000/zh/insurance/contents/`.
2. Test the original Certificate of Currency and Renewal Policy Schedule separately. Compare the document type and each relevant field with the original, opening the page evidence. Check dates, amounts, excesses, selections and the wording reference before confirming.
3. Check that missing data remains unresolved, corrected data is labelled as user-confirmed, and clearing leaves no displayed policy data. Keep filenames, original PDFs, screenshots, names and actual amounts private.
4. For Task 014.2, prioritise private acceptance findings that identify field names, page numbers and failure stages. If layouts need repair, reproduce the association in new fictional tests. Retain the safeguards that separate notes, coverage limits, charges and payment status. Keep any broader release decision separate until those layouts pass private testing.

No commit, push, merge or deployment was made for Task 014.1.
