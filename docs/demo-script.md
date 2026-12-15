# Backend demo walkthrough

1. Sign in as the merchant with `POST /api/auth/login` and save the session cookie.
2. Save merchant details with `POST /api/merchant/profile`. Choose a sample plan from `GET /api/plans`, then call `POST /api/policies` with its ID and a cadence.
3. Record explicit consent with `POST /api/autopay/mandates`, then call `POST /api/autopay/mandates/{id}/activate` to simulate authorization.
4. Simulate a failed collection with `{"success":false}` to see the retry date, then call again with `{"success":true}` to simulate a successful premium and activate the demo policy.
5. Upload a synthetic image/video to `POST /api/evidence`; use returned metadata to submit `POST /api/claims` for the active policy.
6. Sign in as admin, inspect `GET /api/admin/claims`, and use `PATCH /api/admin/claims/{claimId}` to start review, approve/reject, and track payout.
7. Sign in as merchant again and refresh `GET /api/merchant/overview` for payment, claim and notification status.

The collection endpoint is a manual demo control, not a scheduler. Production mandates and collections must be performed by a partner-approved provider; verified callbacks and reconciliation determine actual payment status. Human review controls claim decisions in this demo.
