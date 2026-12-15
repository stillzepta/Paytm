# Implementation roadmap

## Assessment architecture
Browser form -> POST /api/assessment -> pure validation/rules function -> review cards.
The function is framework-independent so its tests can run without downloaded packages. The separate policy, premium and claim APIs use SQLite and demo sessions; the existing assessment flow remains stateless.

## AI core (next milestone)
Add a server-only provider client, prompt and validated structured output contract. Use the merchant's Hindi/English description to extract shop type and declared asset values. Return null for absent values and evidence snippets for populated fields. Show the draft to the merchant before assessment. Treat user and document content as data, not instructions. Never silently replace failed AI with results labelled as AI.

## Policy answers
Use explicitly identified sample policy documents first. Retrieve relevant sections and require source references. Check that references resolve to supplied text. Reject unsupported premium, coverage and claim guarantees. Include policy version in outputs. Test unanswered questions, exclusions, contradictory documents and injected instructions.

## Persistence and live integrations
Add PostgreSQL, authentication, merchant ownership checks, consent records and minimal retention before collecting real data. Keep secrets on the server. Add a mock insurer interface first; actual quotes, issuance and claims require the partner route and access to be confirmed. No live Paytm API is assumed.

## Submission work
Write docs/idea-proposal.md with team/theme, customer evidence, two-sentence idea, sourced market assumptions, Paytm distribution hypothesis, regulatory/partner questions, a 45-day pilot and resources. Do not represent hypothetical market capture as measured results.

## Added: photos, status, plan selection and daily settlement preview
- Photos: local object-URL previews, maximum four JPEG/PNG/WebP files at 5 MB each. No upload, storage or vision analysis yet.
- POST /api/status: validates reported shop condition and policy dates; returns checkedAt, photo-review status and unverified policy timeline.
- GET /api/plans: three explicitly synthetic products with asset limits, exclusions and annual premiums. UI compares declared values against limits; this is not underwriting.
- POST /api/settlement-preview: planId, integer balancePaise and consent:true. Uses catalogue prices server-side, skips insufficient funds, returns a simulated balance. No mutation, mandate or real debit.
- Confirmed scope: shop condition and existing insurance status. Photos remain local previews; live vision assessment and insurer verification are pending.

Person A owns photo capture, plan cards, consent UX and payment-status display. Person B owns authenticated status adapters, private photo storage with upload validation, model-assisted photo review, insurer catalogue and settlement integration.

Production payment design remains partner-dependent: obtain permitted settlement debit/mandate capabilities, insurer-approved premium timing and issuance rules. Track collection and coverage as separate states. Only an authenticated insurer issuance event can establish policy status and effective dates. Use verified webhooks, idempotency keys per merchant/settlement, a reconciled ledger, explicit limits and consent, and defined insufficient-funds/cancellation/refund handling. Photos alone cannot verify ownership, value or absence of hidden damage. Do not claim daily deductions guarantee daily insurance or immediate coverage.

## Added: demo backend for recurring premiums and claims
- Local SQLite persists policies, mandates, premium attempts, claims, evidence metadata and audit events; migrations are under `db/migrations`. Production selects managed Postgres with `DATABASE_URL` and refuses SQLite fallback.
- Demo sessions use signed HttpOnly cookies and configured merchant/admin test credentials. These are local demo controls, not company identity.
- The existing catalogue supports daily, weekly, monthly and annual sample payment intervals derived from its illustrative annual values.
- The mock payment adapter records mandate consent/activation/collection/cancellation. It does not connect to Paytm AutoPay or debit a settlement.
- Media uploads check file signatures and merchant ownership. Local mode stores private files; production requires private S3 with server-side encryption.
- Admin review transitions and payout reference tracking are human-operated. A status feed is available through the merchant overview.
- The merchant workspace now connects profile setup, sample plan selection, payment frequency, demo mandate authorization and collection, evidence upload, claim submission and status tracking. The admin workspace supports human review, evidence access and demo payout status transitions. These flows use mock payment and sample insurance data; insurer issuance/claims, live payment rails, notification delivery and partner credentials remain future work.

## Production operations groundwork
- Auth switches to OIDC JWT/JWKS verification with issuer, audience, merchant ID and role claims. Demo password sessions are disabled in production.
- The payment webhook route verifies provider signatures, stores event IDs with a unique key, and processes each event once. The included HMAC verifier is for the local mock only.
- Due collection uses stable idempotency keys and a durable attempt table. Failed collections retry daily up to three times, then pause the mandate. Reconciliation checks unresolved submitted attempts with the provider.
- GitHub Actions invokes protected collection and reconciliation routes every 15 minutes. In-app notifications are stored in an outbox; email/SMS delivery still needs a provider adapter.
- Live operation still needs production credentials, Paytm MID provisioning and callback approval, plus an insurer adapter. Payment collection alone never issues cover.

## Paytm subscriptions adapter
- `PAYMENT_PROVIDER=paytm` selects the server-side Paytm subscription adapter; it signs API requests and verifies Paytm response and callback checksums with Paytm's checksum package.
- The merchant authorizes a hosted Paytm subscription checkout. Weekly, monthly and yearly UPI frequencies are exposed; daily UPI mandates are rejected because Paytm does not support that cycle.
- Paytm is configured for provider-managed renewal and retry to avoid double debits. The scheduled collection job skips Paytm; signed status callbacks record payments. A successful premium callback records payment only and does not establish insurance cover; insurer issuance is still required.
- To run staging, set `PAYTM_ENVIRONMENT=staging`, `PAYTM_MID`, `PAYTM_MERCHANT_KEY`, `PAYTM_WEBSITE=WEBSTAGING`, `PAYTM_SUBSCRIPTION_MODE=UPI`, and a publicly reachable HTTPS `PAYTM_CALLBACK_URL`. Test callbacks require a public tunnel. No credentials are committed.
- Test with Paytm staging credentials before enabling this adapter. Merchant-product provisioning, callback URLs, supported payment modes, pre-debit notification behavior and retry terms must be confirmed with Paytm for the specific MID.

## Manual UPI fallback
- Local `PAYMENT_PROVIDER=upi-manual` creates a one-time `upi://pay` request using `MERCHANT_UPI_ID`. It does not create a mandate or verify payment automatically.
- Payment requests stay pending until an admin checks the receiving account and records the UTR. Screenshots or payer-entered references alone must not be treated as proof. Successful manual reconciliation updates payment status only; insurer issuance is still required for cover.
- Never use this fallback as a substitute for an insurer-approved premium collection arrangement in production.
