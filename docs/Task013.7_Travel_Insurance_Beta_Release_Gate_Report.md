# Task 013.7 Travel Insurance Beta Release Gate

Verified on 6 December 2026, New Zealand time.

## Pre-release decision

**No-Go for public release.** The local candidate passed the Travel Insurance privacy and usability checks. A matching Cloudflare Pages preview still needs to pass hosted browser verification. The owner’s approval is required before creating a remote preview branch and separately before any production release.

## Preview status

The known immutable House preview, the immutable House production deployment and the public Travel guide returned HTTP 200. Each still served the guide without the policy reader. GitHub listed no open pull requests and no deployments in its public `preview` environment. This does not establish what is in the Cloudflare dashboard. The remote `main` reference was `47ae2618cf444d35b217f083f028cc281f7bec20`, the House Insurance release. No commit, push, merge or deployment was made.

If the owner authorises creating a preview, use a dedicated branch from the recorded baseline and apply the reviewed patch. The existing Cloudflare Pages Git integration can build that branch and provide an immutable preview URL for testing. Confirm that the deployment corresponds to the reviewed commit before running the hosted checks. [Cloudflare Pages preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/)

## Exact proposed Git diff and production isolation

- The local proposal changes 33 paths against the House release. It contains the Travel reader, bilingual integration, tests and Travel reports. The worktree also contains unrelated local changes. The proposal excludes those changes, including the Electricity Pricing Lab, its tools and its data. It uses the released House parser and privacy headers from the baseline.
- The diff audit found that three fixture and test files and two historical reports repeated amounts supplied in private acceptance testing. The isolated proposal substitutes fictional amounts while preserving the geometry of the right-aligned cells, the cover-limit distinction and the premium reconciliation checks. It also removes a trailing blank line flagged by `git diff --check`. Use this proposal for any preview. The corresponding historical files in the main worktree still require those sanitisation changes before they can be included in any release diff.
- The audited patch has SHA-256 `614D5A18B7515C8F8002A865B20823E2D1958A4C4D4FDF84CA21233A4139ED30`. `git diff --check` passed, and Git verified that the patch applies to the recorded baseline. The source repository’s staging area was empty. The proposed file list and content scans found no tracked PDFs, private tariff or Pricing Lab paths, private diagnostic exports, or common credential signatures. Diagnostic source and fictional fixtures are present for local testing.
- The static export contained no PDF files, diagnostic interface markers, analytics markers, Pricing Lab paths or private tariff markers. Both Travel pages returned HTTP 200 on the loopback server with `connect-src 'none'`, `form-action 'none'` and `Referrer-Policy: no-referrer`. Both Pricing Lab routes and a private-data probe returned HTTP 404.
- Both local Travel pages rendered the reader and had the same ordered script-path SHA-256, `7537f683f341103611fee8e00082835211785b14b175c2e74709dcf4544f6487`. The Cloudflare deployment’s source commit is the primary way to verify the hosted candidate. Build environment differences can change asset hashes.

## Privacy and public beta UX

- Desktop and mobile browser inspection with fictional SCTI PDFs allowed only same-origin GETs for static resources after the upload. Requests carried no body, query parameters or document values. The tests observed no page or console errors and no localStorage, sessionStorage, IndexedDB or cookie entries. The file passed to a browser worker, and cancellation terminated the worker. Clearing and page exit removed the review state. Retry worked, and the next upload opened a fresh review.
- English and Simplified Chinese showed the same limited support for selected digital SCTI International Comprehensive Single Trip certificates. Users could edit unresolved fields and had to confirm before viewing the explanation. Corrected values carried user-confirmed provenance. Original PDF references remained available separately.
- Browser assertions kept cancellation cover limits separate from premium charges. A separate Medical Assessment was shown as a document to review, with medical coverage left unresolved. The TravelCare explanation distinguished page-cited endorsement terms from official guidance and left flight registration unverified. Static feedback links included a warning against sharing PDFs, screenshots or personal policy information.
- The browser privacy results apply to the loopback production export. Repeat them on the immutable hosted preview in both languages, including initial navigation, upload, confirmation, clear, cancel and retry. Inspect actual response headers and check for hosting-injected analytics and external requests. Use fictional PDFs throughout.

## Regression

- `npm run check` passed ESLint, strict TypeScript, 446 unit tests and the catalogue and data checks. The roadmap check, production build and all six SCTI development diagnostic browser cases passed.
- The full production browser suite passed all 182 desktop and mobile cases with three workers in 2.8 minutes. This covers Travel, House, Watercare, mortgage and electricity. The Task 013.6 snapshot also passed all 18 focused Travel cases in 23.2 seconds.
- In Task 013.6, the desktop dense House test exceeded its six-second review assertion while the PDF was processing in the full suite. Its isolated rerun passed. In Task 013.7, three isolated repeats per viewport on the Task 013.6 snapshot all passed. The exact release proposal also passed the dense test in the full suite, with total case durations of 5.2 seconds on desktop and 5.3 seconds on mobile. Those durations include exercise of the complexity warning and retry. The existing assertion limit was used throughout.
- A further three-worker pass repeated the dense schedule, recognition, responsiveness and cancellation cases three times per viewport. All 24 passed in 37.6 seconds. The dense test’s total durations were 5.5–6.4 seconds on desktop and 5.1–5.4 seconds on mobile. The prior timeout remains an intermittent observation from Task 013.6. It did not reproduce in Task 013.7, and its precise cause remains unconfirmed.

## Known limitations

Some genuine SCTI layouts may return partial results. The reader supports selected digital Single Trip certificates. Scans, annual multi-trip certificates, other insurers and standalone supporting documents are outside the beta scope. The reader cannot establish medical cover, confirm actual flight registration or guarantee TravelCare eligibility. This release gate used only fictional PDFs.

## Rollback readiness

The current rollback target for a future Travel release is the successful House production deployment `cbf7d24a-54a1-4830-9790-648eeb684384` with Git reference `47ae2618cf444d35b217f083f028cc281f7bec20`. The ordered script-path SHA-256 for both House languages on the custom domain, the production Pages alias and the immutable deployment matched `81278f7f13805e9aa09a218240ed99665e1b2faee58268f1d385c6780a21351f`. All six requests returned HTTP 200 and the expected connection restriction. [Immutable House production deployment](https://cbf7d24a.openbill.pages.dev/) · [Task 012.11 release record](Task012.11_Insurance_Public_Beta_Release_Report.md)

Before release, confirm the deployment is selectable in the Cloudflare dashboard. If rollback is needed after an approved release, select this successful production deployment. Check both public hostnames for the fingerprint, bilingual House and Travel routes, Watercare and the privacy headers. The rollback control was not exercised during this gate. [Cloudflare Pages rollback procedure](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Release follow-up after owner approval

The audited 33-file proposal became commit `1e8d4ebb3682259bc7b4618150d0f86eabd57e58` on the dedicated release branch. Cloudflare confirmed that its immutable preview was built from that commit. [Pull request #12](https://github.com/tomshenhao/OpenBill/pull/12) · [Immutable Travel preview](https://2b7f19b1.openbill.pages.dev/)

All 18 hosted Travel browser tests passed with fictional PDFs. Initial page loads in English and Simplified Chinese on desktop and mobile also passed the network and response-header checks. Both Pricing Lab routes and the private-data probe returned HTTP 404 on the preview.

Cloudflare’s preview check and both GitHub CI runs passed. GitHub merged pull request #12 into `main` at `71dc3fcf6391d468e7d9237851bc25a1621e8e49`. The merged tree matched the audited release-branch tree exactly.

Cloudflare reported successful production deployment `3894e77d-eea8-43ef-9f47-e2532ffa2bb2`. Both public hostnames and the immutable deployment returned HTTP 200 for the bilingual Travel, House and Watercare routes. Their ordered script paths matched at SHA-256 `56f445712ed6b994ee6e6df123bd57fd689cf8c57bf39c7f012b9d18d5bfc6ee`. Initial browser checks found the expected enforced CSP and referrer policy, no third-party requests, and no accessible Pricing Lab or private-data probe routes. [English Travel reader](https://openbill.co.nz/insurance/travel/) · [Simplified Chinese Travel reader](https://openbill.co.nz/zh/insurance/travel/) · [Immutable production deployment](https://3894e77d.openbill.pages.dev/)

The first live Travel run passed 17 of 18 cases. An English mobile case observed a report-only CSP console warning about starting a same-origin worker. PDF processing completed and the case’s network assertions passed. Sampled responses had the expected enforced CSP and no report-only CSP header. The warning did not recur in 12 focused repeats across both languages and viewport sizes. Its source remains unconfirmed.

The full live rerun passed all 18 Travel cases with fictional PDFs. The post-merge GitHub CI run also passed. [Main-branch CI run](https://github.com/tomshenhao/OpenBill/actions/runs/47574577617)
