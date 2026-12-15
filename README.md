# Dukaan Suraksha
Independent Paytm hackathon concept: merchant business protection review.

## Implemented
- Responsive Next.js onboarding and assessment screen.
- POST /api/assessment with server-side validation.
- Explicit unknown values and follow-up questions; no invented premiums.
- Rules-based demo (not AI), no persistence, purchase or claim submission.
- Standalone domain tests using Node's built-in test runner.

## Local setup
Use Node.js 22 or newer.

```sh
npm install
npm test
npm run typecheck
npm run dev
```
Open http://localhost:3000. Use synthetic data only.
Run `npm run build` before deploying. Commit the generated package-lock.json after installing successfully; CI can then use npm ci.

## Current verification limitations
Dependencies could not be installed in the coding environment because network DNS was unavailable and npm's cache was incomplete. The Next.js build and browser UI therefore still need verification. Domain tests do not need dependencies.

## Collaboration
See docs/workflow.md for ownership and stages, docs/api-contract.md for the endpoint, and docs/implementation.md for the AI and partner roadmap.

## GitHub
Target repository: https://github.com/stillzepta/Paytm.git
The connector returned 404, so remote contents and write access are unverified. No push has been performed. Do not overwrite remote history: clone the remote into a separate directory once access is fixed, then copy these starter files into a feature branch.

## Extended demo
After completing the assessment, preview shop photos, review reported shop condition and policy dates, compare three sample plans and simulate one daily settlement deduction with explicit consent. No photos are transmitted, and no real status verification, insurance issuance or funds movement occurs. Fourteen domain tests cover assessment and settlement rules. Browser/build verification still requires successful dependency installation.
