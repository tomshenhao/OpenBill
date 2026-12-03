# Proposed first Insurance Policy Reader

## First document

Start with one version of one NZ house **policy schedule** in a digitally generated PDF with selectable text. Obtain a public specimen permitted for the intended use or construct a fictional specimen that reproduces the layout with permission as needed. Record the version, layout fingerprints and supported fields. A template must pass positive identification of issuer, document kind and version before any value appears. If no suitable specimen can be obtained, keep the prototype synthetic and private.

The first supported values would be issuer, product, policy start and end dates, stated premium and payment frequency, building sum insured and clearly labelled fixed excess. Show source page and a short minimised excerpt beside each value. Require user review and expose gaps or competing values. Display an annualised premium only where the document establishes the currency, amount, frequency and basis of a complete regular payment series. Record the calculation and inputs, distinguish it from a stated annual premium and leave it unresolved where instalments vary or fees are ambiguous.

| Document type | What it could establish in a later release |
| --- | --- |
| Policy schedule | Contract-specific selections, dates, amounts and references to other documents |
| Renewal notice | Proposed terms and premiums for a later period, with the existing period kept distinct |
| Premium statement | Amounts and payment cadence within its billing period |
| Policy wording | Definitions, conditions, exclusions and benefits for an identified edition |
| Endorsement | The clauses or terms amended, with their effective date and scope |
| Certificate | The particulars stated for a particular purpose or period |
| Unknown | Unsupported layout or unrecognised kind. Offer a general reading checklist |

A schedule on its own leaves many coverage questions open. A later multi-document workflow would match the product, wording edition and relevant dates and surface ambiguous precedence or effective dates for review.

## Model and interaction

[The type contract](../src/domain/insurance/policy-reader.ts) uses a document kind and a session-only ID. An explicit or calculated field carries one or more one-based physical page references with short excerpts and user review state. Calculated fields carry their method. A field can require confirmation, record an unsuccessful search or hold conflicting candidates. An omitted field was outside the attempted extraction. A missing or empty extraction gives no grounds to infer an exclusion or entitlement. House, contents, car, health, life and travel have their own typed details. Unclassified documents carry unresolved classification and no category-specific detail.

Render stated document facts, derived values, educational explanations and unresolved questions with distinct labels. Preserve the evidence if a user disputes a result. User confirmation means the user checked the transcription. The UI asks questions such as “Which wording edition applies to this schedule?” It makes no decision about claim acceptance or personal suitability. Review the [FMA guidance on insurance advice](https://www.fma.govt.nz/consumer/getting-advice/insurance-advice/) and [examples of factual information and recommendations](https://www.fma.govt.nz/library/articles/talking-about-money-online/).

## Processing and privacy

Run the parser in a dedicated browser worker using same-origin bundled assets. Read selected bytes directly into session memory. Extract positioned text for the supported layout, discard unrelated strings promptly and pass a minimal typed result to the UI. Keep only the necessary page references and minimised excerpts. Render all document strings as inert text. Use explicit Clear and replacement controls that terminate processing, reset the file input, remove the worker and views, and release references to bytes, excerpts and values. Clear on departure, reload and back/forward cache restoration. Test those transitions and prevent late results from a previous session from reappearing.

The app needs only the data required to explain the listed fields. Names, addresses, identifiers, contact and payment details, medical information and free-text notes are outside the first extraction contract. The file can still contain those fields, so raw bytes and parser intermediates remain sensitive. A production reader would use bundled code only, deny outbound browser connections and deny form submission. It would have no server upload, server parsing or OCR, AI calls, telemetry, error reports, storage, document downloads, document-driven navigation, remote resources, or sharing. Links to general official sources must be fixed independently of the file and send no referrer.

## Design-level privacy impact assessment

The purpose is limited to helping a person check selected fields from their own schedule. Before any file selection, explain the local processing, supported layout, clear controls and residual device risks. Access and correction are available in the session by inspecting the evidence and disputing a value. Session termination ends app retention. Consider all applicable privacy principles before implementation, including necessity, transparency, security, accuracy, retention and disclosure. The Privacy Commissioner’s guidance emphasises necessity for the stated purpose. See [Privacy principle 1](https://www.privacy.org.nz/privacy-principles/1/) and [assessing privacy risk](https://www.privacy.org.nz/responsibilities/poupou-matatapu-doing-privacy-well/assessing-risk/).

| Exposure | Design control | Residual risk and release check |
| --- | --- | --- |
| Filename, metadata or excerpts in logs or crash reports | Drop filenames and metadata from UI and worker messages. Use constant error codes and no telemetry or logging of document content | Browser or OS crash reporting and devtools can inspect process memory. Test application errors and explain the device-level limits |
| Embedded actions, external resources or parser defects | Disable document scripting and external resource loading. Never follow links, render annotations or use file contents as URLs or HTML. Keep the dependency patched | Review parser settings, worker CSP and emitted assets. Verify network denial and test safe rejection of malformed documents |
| Untrusted scripts or shared devices | Package assets locally. Use an isolated worker, strict CSP, no third-party code at runtime, and no browser persistence | Privileged extensions, malware, screen capture and shared-device access can still expose data |
| Retention and stale results | Abort and terminate workers on clear, replacement and departure. Reset views, references and file selection. Exclude content from persistence and exports | Garbage collection is controlled by the browser. The app cannot promise immediate memory erasure or control the original disk file |
| Incorrect extraction or excessive disclosure | Identify an exact layout, bound input and processing, extract only allowlisted fields and minimise excerpts | Define resource limits, test ordering and OCR-like ambiguity on synthetic cases, and explicitly reject unsupported layouts |

## Development order and completion criteria

1. Approve the specimen and template, confirm ownership and reuse conditions, and define accepted/unsupported cases. Keep rights-restricted material in the existing ignored evidence area.
2. Prototype the worker and narrowly scoped extraction against synthetic fixtures. Reject scans, passwords, malformed files, unknown editions and over-limit inputs. Review browser isolation and CSP before enabling file selection.
3. Verify source pages, missing and conflicting values, payment arithmetic and clear/reset flows. Test network, logs, storage, worker cancellation, third-party resource blocking and browser back/forward behaviour on desktop and mobile.
4. Review the bilingual results and limitations with privacy and accuracy reviewers. Reassess any proposed expansion to real documents or another layout separately.
