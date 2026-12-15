# Assessment API v1
POST /api/assessment, Content-Type: application/json

Request:
```json
{"name":"Sharma Kirana","type":"kirana","stock":"500000","equipment":"75000","existingCover":"unknown"}
```
Types: kirana | salon | retail. Existing cover: yes | no | unknown.
Stock and equipment accept nonnegative numbers or numeric strings up to 1 billion. Blank, null or absent means unknown. Name: 1–100 characters after trimming.

200 response: mode (rules-demo), merchant, amounts (number or null), areas (title/detail/status), questions (string array), notice.
400 response: {"error":"human-readable validation error"}.
The assessment request is stateless and does not require login. Use synthetic data. It does not establish policy eligibility or an actual uncovered exposure.

Future contracts to agree before coding:
- POST /api/extract-profile -> draft fields, evidence and missing fields; never auto-confirm.
- GET /api/plans is implemented as a labelled synthetic catalogue with limits, exclusions and price assumptions.
- POST /api/policy-question -> grounded answer and source references, or insufficient information.
- POST /api/claim-draft -> editable draft and missing documents, never claim approval.

## Status review
POST /api/status accepts condition (unknown | no-visible-damage | visible-damage), insurance (unknown | yes | no), optional startDate/endDate (YYYY-MM-DD). Dates are merchant-reported, compared using the India calendar date, and never imply verified coverage. Returns policyTimeline, policyStatus, shopCondition, photoReview, nextStep, checkedAt and coverageActive:null. Invalid inputs return 400. Existing damage produces a review warning.

## Demo recurring protection and claims

The following private endpoints require the configured demo cookie in local mode or a verified OIDC Bearer token in production. Plans remain public. Sample amounts and provider actions are simulated.

| Method and path | Purpose | Request |
|---|---|---|
| `POST /api/auth/login` | Sign in as configured demo merchant/admin | `{email,password}` |
| `POST /api/auth/logout` | Clear demo session | — |
| `GET /api/auth/me` | Current demo identity | — |
| `POST /api/merchant/profile` | Save authenticated merchant profile | `{name,type,city}` |
| `GET /api/policies` | Merchant's policies | — |
| `POST /api/policies` | Select a plan and cadence | `{planId,frequency}` |
| `POST /api/autopay/mandates` | Record explicit recurring consent | `{policyId,consent:true}` |
| `POST /api/autopay/mandates/:id/activate` | Simulate mandate authorization | — |
| `POST /api/autopay/mandates/:id/collect` | Simulate scheduled premium collection | `{success:true}` |
| `POST /api/autopay/mandates/:id/cancel` | Stop demo mandate | — |
| `POST /api/evidence` | Upload one private, signature-checked image/video (15 MB max) | multipart `file` |
| `GET /api/evidence/:id` | Download evidence for its owner or admin | — |
| `POST /api/claims` | Submit a claim for an active policy with uploaded evidence | `{policyId,incidentType,description,incidentAt,estimatedLossPaise,evidence}` |
| `GET /api/claims` | Merchant's claims | — |
| `GET /api/admin/claims` | Admin review queue | — |
| `PATCH /api/admin/claims/:id` | Human review and payout status transition | `{action,note?,payoutReference?}` |
| `GET /api/admin/audit` | Admin audit log | — |
| `GET /api/merchant/overview` | Merchant policy, mandate, payment, claim and notification summary | — |
| `GET /api/notifications` | Merchant in-app notification feed | — |
| `POST /api/webhooks/payment` | Verify and idempotently process normalized provider events | Provider signature header and signed event body |
| `POST /api/cron/collect-due` | Dispatch due collection attempts using stable idempotency keys | `Authorization: Bearer <CRON_SECRET>` |
| `POST /api/cron/reconcile` | Reconcile submitted attempts with provider status | `Authorization: Bearer <CRON_SECRET>` |

Claim transitions are `submitted -> in_review -> approved/rejected`, optionally `in_review -> needs_information -> in_review`, and `approved -> payout_processing -> paid`. No AI or automatic coverage decision is made.

Without `DATABASE_URL`, local mode uses SQLite; production requires managed Postgres. Without `S3_BUCKET`, local mode uses private disk storage; production requires private S3. The mock webhook verifier uses HMAC only for local demonstration. Production needs a provider-specific signature verifier and event normalizer. The collection and reconciliation routes are scheduled by the included GitHub Actions workflow using `APP_BASE_URL` and `CRON_SECRET`. No Paytm or insurer adapter is included.

Normalized mock payment events use `{eventId,type,mandateReference,paymentReference?,idempotencyKey?,amountPaise?}` with `mandate.activated`, `mandate.cancelled`, `collection.succeeded` or `collection.failed`. A production adapter must map and verify the partner's actual callback schema.
