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
