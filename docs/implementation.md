# Implementation roadmap

## Current architecture
Browser form -> POST /api/assessment -> pure validation/rules function -> review cards.
The function is framework-independent so its tests can run without downloaded packages.

## AI core (next milestone)
Add a server-only provider client, prompt and validated structured output contract. Use the merchant's Hindi/English description to extract shop type and declared asset values. Return null for absent values and evidence snippets for populated fields. Show the draft to the merchant before assessment. Treat user and document content as data, not instructions. Never silently replace failed AI with results labelled as AI.

## Policy answers
Use explicitly identified sample policy documents first. Retrieve relevant sections and require source references. Check that references resolve to supplied text. Reject unsupported premium, coverage and claim guarantees. Include policy version in outputs. Test unanswered questions, exclusions, contradictory documents and injected instructions.

## Persistence and live integrations
Add PostgreSQL, authentication, merchant ownership checks, consent records and minimal retention before collecting real data. Keep secrets on the server. Add a mock insurer interface first; actual quotes, issuance and claims require the partner route and access to be confirmed. No live Paytm API is assumed.

## Submission work
Write docs/idea-proposal.md with team/theme, customer evidence, two-sentence idea, sourced market assumptions, Paytm distribution hypothesis, regulatory/partner questions, a 45-day pilot and resources. Do not represent hypothetical market capture as measured results.

## Repository access recovery
A GitHub connection named Primary was reported by the integration, but repository reads returned 404. Check that the repository URL exists and that the GitHub connection/installation has access to stillzepta/Paytm. Account authentication and repository permission are separate. The coding environment also cannot resolve github.com, so local cloning requires working network access. After access is restored, clone into a fresh directory and integrate this starter on a branch to preserve any remote history.

## Added: photos, status, plan selection and daily settlement preview
- Photos: local object-URL previews, maximum four JPEG/PNG/WebP files at 5 MB each. No upload, storage or vision analysis yet.
- POST /api/status: validates reported shop condition and policy dates; returns checkedAt, photo-review status and unverified policy timeline.
- GET /api/plans: three explicitly synthetic products with asset limits, exclusions and annual premiums. UI compares declared values against limits; this is not underwriting.
- POST /api/settlement-preview: planId, integer balancePaise and consent:true. Uses catalogue prices server-side, skips insufficient funds, returns a simulated balance. No mutation, mandate or real debit.
- Confirmed scope: shop condition and existing insurance status. Photos remain local previews; live vision assessment and insurer verification are pending.

Person A owns photo capture, plan cards, consent UX and payment-status display. Person B owns authenticated status adapters, private photo storage with upload validation, model-assisted photo review, insurer catalogue and settlement integration.

Production payment design remains partner-dependent: obtain permitted settlement debit/mandate capabilities, insurer-approved premium timing and issuance rules. Track collection and coverage as separate states. Only an authenticated insurer issuance event can establish policy status and effective dates. Use verified webhooks, idempotency keys per merchant/settlement, a reconciled ledger, explicit limits and consent, and defined insufficient-funds/cancellation/refund handling. Photos alone cannot verify ownership, value or absence of hidden damage. Do not claim daily deductions guarantee daily insurance or immediate coverage.
