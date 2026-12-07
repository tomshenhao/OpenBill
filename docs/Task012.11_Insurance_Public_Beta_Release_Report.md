# Task 012.11 — Insurance public beta release

## Release record

| Item | Status |
| --- | --- |
| Candidate branch | `insurance-beta-release`, based on `origin/main` at `83e5e0ae610c8d81f2b498e95c389b794e0d4595` |
| Release commit and pull request | Candidate `5724fec72c18ef4ad4f04541dec7f66320babdbb`. Merged into `main` at `47ae2618cf444d35b217f083f028cc281f7bec20` with the exact audited tree. [Pull request #11](https://github.com/tomshenhao/OpenBill/pull/11) |
| Cloudflare Pages preview | Successful. Deployment `fca65197-a14e-4049-96d2-e8f6e32acb20`. [Immutable preview](https://fca65197.openbill.pages.dev/) |
| Production | Successful. Cloudflare Pages deployment `cbf7d24a-54a1-4830-9790-648eeb684384` completed at 08:26 NZDT on 4 December 2026. Both public hosts matched the immutable deployment on both House Insurance routes. [Public beta](https://openbill.co.nz/insurance/house/) · [Simplified Chinese](https://openbill.co.nz/zh/insurance/house/) · [Immutable production deployment](https://cbf7d24a.openbill.pages.dev/) |
| Previous production baseline | Successful Cloudflare Pages deployment `335ed935-ac37-480f-a849-c7d8d80bae8e` for `83e5e0a`. Its House Insurance asset inventory matched both live hosts before release on 4 December 2026. The ordered script-path SHA-256 was `e8fce47ce3adf698d20f2309f4fc0f45bf93e1cefe93ed80d55d6b1120dffc11`. [Immutable rollback reference](https://335ed935.openbill.pages.dev/) |

## Candidate scope

Six bilingual insurance guides, a 21-term glossary, 14 source-checked provider brands, consumer education, manual house policy review and the browser-only AMI schedule reader. The reader shows a bilingual beta notice, a two-stage review and explanation, and a static feedback section. The release keeps the existing AMI classifier and extractor.

## Privacy and security

- The PDF path passes the browser File to a dedicated worker and reads the bytes there using the same-origin PDF.js worker. The review receives allowlisted values and references in memory. The audited path has no upload transport, storage write, analytics or reporting integration. Closing or clearing the review discards its state.
- The production artifact contains the CSP and referrer policy in HTML and the Cloudflare Pages `_headers` file. The candidate response CSP denies outbound connections and form submissions, allows same-origin scripts and workers, and blocks third-party scripts. The cache policy includes `no-transform` to prevent Cloudflare's automatic HTML rewrites. Chromium rejected a fictional injected external script before network dispatch when tested with the exported response policy. [Cloudflare Web Analytics setup and automatic injection](https://developers.cloudflare.com/web-analytics/get-started/)
- Before release, the custom domain HTML contained a Cloudflare Web Analytics script that Chromium blocked under the page’s CSP. The equivalent baseline `pages.dev` page showed no external script. Hosted preview and public release checks found the script absent and confirmed the response-level privacy controls.
- The isolated Git index was reviewed separately from the static artifact. The 57-path release diff produced tree `95a93027f3d42e587a2cf5e02b48f1d86634c34d`, which matches the production merge. Excluded paths include local Pricing Lab code and scripts, raw supplier files, private tariff data, local developer configuration, diagnostics exports, genuine PDFs, screenshots and test artifacts. Development-only AMI diagnostic source is checked in for local use and its view and collector are absent from production. Fictional fixtures are test-only.

## Verification

- The isolated release worktree passed ESLint, strict TypeScript, 408 unit tests, the repository data validators, the generated-roadmap check and the production build.
- The export scan found no AMI diagnostics, Electricity Pricing Lab paths, private supplier markers, analytics libraries or fictional customer fixture identifiers. The Cloudflare headers file was copied into the static artifact.
- All 164 production browser tests passed in desktop and mobile Chromium. They cover the bilingual navigation and directory, beta and feedback copy, manual review, PDF upload, evidence, missing and conflicting fields, confirmation, explanation, clearing, cancellation, retry and privacy. The four existing development browser checks also passed.
- GitHub Actions passed on the release branch, pull request and production merge. [Production CI run](https://github.com/tomshenhao/OpenBill/actions/runs/47184862475)
- The immutable Cloudflare preview served the expected CSP, `no-transform` and referrer policy. English desktop and Simplified Chinese mobile smoke tests checked the directory and beta feedback, then reviewed, confirmed and cleared a fictional PDF. They observed no external scripts, unexpected requests, storage entries or browser errors. Both Pricing Lab paths, its API path and a fictional private-tariff path returned 404. Electricity, Watercare and Mortgage routes returned 200.
- The public custom domain passed the same smoke tests. Both languages showed six guides, 14 provider brands, 21 glossary entries and manual entry alongside the PDF workflow. The House Insurance script inventory on `openbill.co.nz`, `openbill.pages.dev` and the immutable production deployment matched at SHA-256 `81278f7f13805e9aa09a218240ed99665e1b2faee58268f1d385c6780a21351f`.

## Feedback and limitations

Users can share the insurance brand, document type, problem category, field name and browser if relevant. The UI warns users to keep their PDFs, personal details, extracted values, screenshots and logs private. GitHub Issues are public and require an account. Both links are static and carry no policy state. [GitHub Issues](https://github.com/tomshenhao/OpenBill/issues) · [Email OpenBill](mailto:openbill.nz@gmail.com)

The beta supports selected digital AMI house schedules with selectable text. Unreadable, missing or conflicting fields may need manual confirmation. The schedule may leave coverage and claim conditions unresolved. The matching full policy wording and endorsements remain the reference for those details.

No release-blocking issues remained after the live checks. Browser smoke tests used fictional documents.

## Rollback

In an incident, select deployment `335ed935-ac37-480f-a849-c7d8d80bae8e` in **Workers & Pages → OpenBill → Deployments** and choose **Rollback to this deployment**. Compare the restored public site with the baseline asset fingerprint and verify the existing Insurance and Watercare routes. The recorded Git base is the source rollback reference. [Cloudflare Pages rollback procedure](https://developers.cloudflare.com/pages/configuration/rollbacks/)
