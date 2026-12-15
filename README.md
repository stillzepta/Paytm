# Dukaan Suraksha
Independent Paytm product concept: merchant business protection review.

Merchant portal for merchant business protection. The existing responsive app provides a rules-based protection assessment, a sample cover comparison and a daily settlement preview. The backend includes demo backend workflows for recurring premiums and claim review.

## Run locally

Requires Node.js 22.13 or newer. Copy `.env.example` to `.env.local`, replace the demo passwords and set a long random `APP_SECRET`, then run:

```sh
npm install
npm run dev
```

Demo identities use the configured merchant/admin emails. The seeded merchant ID is `merchant_demo`. The UI's existing assessment and daily deduction preview remain illustrative. The newly added policy, mandate, claim, evidence and admin APIs are available to a frontend integration through the API contract.
## Verification
Dependencies installed and production build/type checking pass. Domain tests cover assessment, status, settlement simulation and chat adapter behavior. Local server ports are blocked in this execution environment, so browser verification remains outstanding.

## Assistant setup
Copy .env.example to .env.local and set GEMINI_API_KEY and GEMINI_MODEL for the connected assistant. Without them, chat is an explicitly labelled local guide. See docs/apis.md for integrations and deployment prerequisites.

## What the backend demo does

- Stores policies, mandates, premium collection records, claims and audit history in local SQLite using `db/migrations`.
- Requires a signed HttpOnly merchant or admin demo session for policy, claim and admin APIs.
- Accepts private JPEG, PNG, WebP and MP4 evidence uploads up to 15 MB, checks file signatures, and enforces merchant ownership.
- Models a merchant-authorized recurring cadence (daily, weekly, monthly or yearly), mock collection outcomes, cancellation, claim review and payout status.

All plan amounts remain synthetic. Mock mandate, collection and payout states do not authorize or move money and do not establish insurance coverage. Local SQLite and local evidence files are single-process demo storage. Do not enter real customer data.

## Production adapter configuration

The server selects PostgreSQL when `DATABASE_URL` is set; production refuses to fall back to SQLite. Evidence uploads use private S3 when `S3_BUCKET` is set; production refuses local-file fallback. Configure OIDC issuer, audience and JWKS URL with `AUTH_MODE=oidc`; demo password login is disabled in production. Use workload credentials/IAM for the bucket and server-side encryption. GitHub Actions can call protected collection and reconciliation jobs every 15 minutes using `APP_BASE_URL` and `CRON_SECRET` repository secrets.

These are adapter paths, not live insurance/payment integrations. A partner-approved payment adapter must implement the provider's current mandate, collection, webhook signature/normalization and reconciliation contract. The included payment provider is a local mock and will not run in production. Notifications are available in-app; email/SMS delivery needs a configured provider.

## Workflow

See [API contract](docs/api-contract.md), [demo script](docs/demo-script.md), [implementation notes](docs/implementation.md) and the team's [workflow](docs/workflow.md). Real Paytm AutoPay/settlement and insurer integrations require partner APIs and credentials, verified webhooks, reconciliation and insurer policy/claims handling. The frontend still needs to connect its screens to the new authenticated workflows.
