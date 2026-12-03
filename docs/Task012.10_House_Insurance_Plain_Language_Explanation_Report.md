# Task 012.10 — Plain-language House Insurance policy explanation

## Stage 1 · Review extracted details

The existing AMI document identity, summary, page references and editable details remain the starting point. **Important details to review** highlights unresolved essentials and visibly ambiguous or conflicting entries, including occupancy, NHCover and important excesses. Each Edit button opens the disclosure and focuses the corresponding control. The disclosure starts closed. Leaving details unresolved is allowed. Invalid entries and reversed dates keep the existing validation, and editing a value requires a fresh confirmation.

Extracted values retain their PDF evidence. User entries and corrections have their own provenance label. A correction that matches document evidence can retain that reference, and a new value carries no PDF citation. Missing, unreadable, conflicting and deliberately blank entries remain distinguishable.

## Stage 2 · Your policy explained

| Section | What it explains |
| --- | --- |
| Your insurance at a glance | Identified insurer, product, dates, house sum insured, settlement basis, standard excess and premium, with references beside schedule facts. |
| Home sum insured | Rebuilding costs and property value, the meaning of the two recognised settlement bases, and the role of full wording and limits. |
| Premium | Annual cost and stated payment frequency, what a policy change can do to the bill, and why a zero adjusted premium does not establish a free year. |
| Excess | The amount a policyholder may pay towards an accepted claim, with special and other documented excesses listed separately. Important unresolved amounts remain visible. |
| Natural Hazards Cover | How NHCover can work with private cover and why the two figures cannot be added to determine a claim payment. The schedule’s amount is displayed separately, with its GST qualifier when stated. |
| Optional benefits | Each detected selection or user entry, its general purpose and where to verify conditions. YES indicates selection, NO leaves base cover to the wording, and UNKNOWN leaves the selection unresolved. |
| What still needs checking? | Follow-up based on gaps in the actual review, and the matching edition of full wording and any endorsements. |

The interface marks policy facts, general explanations and matters needing verification. PDF citations accompany evidence only. Benefits added by the user are labelled as such. General guidance never chooses a wording edition for the user.

## Fictional examples

- A schedule states a house sum insured of NZD 764,321 and the settlement basis **Sum insured replacement**. The explanation describes the relationship to repair and rebuild costs and directs the reader to the terms and limits in the applicable wording.
- An amended schedule states NZD 0.00 as the adjusted premium, with no annual premium established. The explanation preserves those separate outcomes and points to a renewal notice or premium statement for the same insurance period.
- A schedule lists **YES** for excess-free glass and bathroom fixtures, **NO** for heritage costs and an unreadable flooring selection. The explanation describes each benefit's purpose and leaves the flooring selection unresolved. A missing NHCover amount receives no substitute figure.

## Official reference sources

Public sources checked 3 December 2026.

- AMI’s description of home sum insured and how it differs from market and land value. [AMI · Your home’s sum insured](https://www.ami.co.nz/home-insurance/sum-insured)
- AMI explains how changes to a home policy can affect the premium. [AMI · Change home policy details](https://www.ami.co.nz/manage-your-policy/update-policy-details/change-home-policy-details)
- AMI’s source for general benefit purposes and settlement terminology. The optional-benefit section in edition AMI1713/1 08/24 is a reference example. The index provides the edition and application dates, and the user must match these to their own documents. [AMI · Home Plus and Contents Plus wording, AMI1713/1 08/24](https://www.ami.co.nz/content/dam/insurance-brands-nz/ami/nz/en/documents/home-contents/ami-home-plus-contents-plus-insurance-policy-wording-ami1713-1-0824.pdf) · [AMI · Policy documents by edition](https://www.ami.co.nz/policy-documents)
- The Natural Hazards Commission explains statutory home and limited land cover, its interaction with private insurance and why applicable rules can vary. The official guide also links to a Simplified Chinese factsheet. [Natural Hazards Commission Toka Tū Ake · About NHCover](https://www.naturalhazards.govt.nz/insurance-and-claims/about-nhcover/)

## Verification

English and Simplified Chinese share the same section structure and data decisions. Both use bilingual labels for provenance, premium and adjustment, excess categories, benefit selection and verification. Browser coverage uses fictional PDFs and includes keyboard focus into the editor, conflict evidence from two pages, corrections and reconfirmation, missing NHCover, the conditional checklist and general copy without PDF citations.

- `npm run check` passed ESLint, strict TypeScript, 420 unit tests and the data validators.
- `npm run test:e2e` passed all 160 desktop and mobile Chromium tests. The suite covers English and Simplified Chinese, keyboard editing, page references, privacy, mandatory reconfirmation, reset, cancellation, retry and manual entry. The House Insurance browser checks also cover layout at 320 pixels and automated WCAG accessibility checks.
- `npm run build` passed. The production export scan found no local AMI diagnostic features, fictional policy identifiers, Electricity Pricing Lab paths or private tariff markers.

## Limits and future expansion

The reader explains supported AMI digital house schedules using the existing classifier, field extraction and worker. A schedule alone cannot establish its complete wording, claim eligibility, exclusions or the sufficiency of cover. The benefit descriptions are edition-aware examples. No multi-document matching or other insurer support is included in this task.

For future expansion, collect permitted non-personal specimens with matching wording editions. Verify product and edition identification before linking clause-level explanations, keep schedule selections distinct from wording and endorsements, and reuse the provenance and bilingual tests when adding a provider.
