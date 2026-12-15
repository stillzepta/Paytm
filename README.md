# Dukaan Suraksha
Independent Paytm product concept: merchant business protection review.

Merchant portal for merchant business protection. The existing responsive app provides a rules-based protection assessment, a sample cover comparison and a daily settlement preview. The backend includes demo backend workflows for recurring premiums and claim review.

## Run locally

Requires Node.js 22.13 or newer. Copy `.env.example` to `.env.local`, replace the demo passwords and set a long random `APP_SECRET`, then run:

```sh
npm install
npm run dev
```

Sign in with the configured merchant/admin email and password. The merchant workspace connects profile setup, sample plan selection, frequency choice, simulated AutoPay authorization and first collection, private evidence upload, claim submission and status tracking. The admin workspace can review claims, inspect evidence and record demo payout status. All transactions and insurance products are simulations; no funds move and no policy is issued.

For a local one-time UPI demonstration, set `PAYMENT_PROVIDER=upi-manual` and `MERCHANT_UPI_ID` in `.env.local`. Transfers remain pending until an admin checks the receiving account and enters the UTR. This mode has no AutoPay and never proves insurer coverage.

The protection assessment and daily deduction preview remain illustrative. See the API contract for backend details.
## Verification
Run `npm run typecheck`, `npm test` and `npm run build` to verify changes locally.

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

The Paytm subscription adapter is available behind `PAYMENT_PROVIDER=paytm`, but needs an enabled Paytm MID, merchant key, approved callback URL and successful staging verification. Keep `PAYMENT_PROVIDER=mock` for the local demo. Payment confirmation does not issue insurance cover. Notifications are available in-app; email/SMS delivery needs a configured provider.

## Workflow

See [API contract](docs/api-contract.md), [demo script](docs/demo-script.md), [implementation notes](docs/implementation.md) and the team's [workflow](docs/workflow.md). Real Paytm AutoPay/settlement and insurer integrations require partner APIs and credentials, verified webhooks, reconciliation and insurer policy/claims handling. Demo credentials must never be used in production.
