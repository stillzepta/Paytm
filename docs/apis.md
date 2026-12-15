# Service integration plan

## Assistant — implemented adapter
Gemini generateContent: https://ai.google.dev/api/generate-content
Set GEMINI_API_KEY and GEMINI_MODEL in .env.local, then restart. Keep keys server-side. Without configuration, POST /api/chat returns mode:local-guide and explicit workflow guidance. The connected path supports bounded conversation history and a provider timeout. It does not execute transactions, inspect photos or verify policies. No live credential was supplied, so the provider path is tested with a mock response only.
Before public deployment add authentication, distributed rate limits, usage budgets, retention controls and monitoring. The current endpoint is for local development, not an unauthenticated public paid-AI service.

## Shop photo review — proposed
Gemini image understanding: https://docs.cloud.google.com/gemini/platform/models/capabilities/image-understanding
Use image inputs to suggest visible conditions, with merchant confirmation and human review. Current photos stay on-device. Add private storage, signed uploads, server-side file validation and consent before sending images to a provider. Vision cannot verify hidden damage, ownership or valuation.

## Existing insurance — partner integration required
Obtain the selected insurer or licensed distribution partner's documented policy-status and quotation APIs. Track verified source, policy version and last checked timestamp. OCR-extracted dates are reported document data, not proof that a policy is currently valid. No generic live policy verification API has been assumed.

## Settlements — documented read API, debit capability unconfirmed
https://www.paytmpayments.com/docs/api/settlement-api
The Settlement API supplies settlement details; it is not permission to deduct premiums.
https://www.paytmpayments.com/docs/split-settlement
Explore split settlement only with Paytm's confirmation that this merchant-insurance use case is supported and the necessary partner onboarding is complete.
https://www.paytmpayments.com/docs/subscription
Recurring collections are another route to discuss; they are not the same as netting a premium from merchant settlements. Keep actual mandate, collection, reconciliation and insurer issuance states separate.
