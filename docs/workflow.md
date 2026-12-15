# Two-person workflow

## Person A: Krishna — merchant experience and product
Own src/app/page.tsx, src/app/globals.css, src/components, demo script, and idea proposal.
1. Run the current flow with sample data; improve mobile usability.
2. Add conversational input and a confirmation form for AI-extracted values.
3. Add plan comparison with visible exclusions and source excerpts.
4. Add an incident form and editable claim draft.
5. Interview merchants and write the eight-section one-page proposal.

## Person B: backend and AI
Own src/app/api, src/server, tests, future database migrations and partner adapters.
1. Extend validation and agree shared TypeScript contracts with Person A.
2. Implement server-only LLM extraction using a documented provider SDK.
3. Validate model output; preserve missing fields; require merchant confirmation.
4. Add policy retrieval and answers citing exact policy sections.
5. Add persistence with authentication and merchant-level access controls before real data.
6. Add insurer adapter; retain a labelled mock until a partner sandbox exists.

## Shared sequence
1. Install dependencies and verify build together; commit the lockfile.
2. Freeze API example requests and responses before independent feature work.
3. Integrate extraction -> confirmation -> assessment first.
4. Integrate policy comparison and grounded questions second.
5. Integrate claim drafting third. Drafting is not claim submission.
6. Rehearse one kirana journey, unknown values, API failure and unsupported questions.

## Git routine
This checkout is based on `origin/main` at `1a67c14`; current work is on `codex/paytm-upstream`. Continue using small feature branches/pull requests:
- feat/merchant-experience
- feat/ai-assessment
Use small pull requests, reviewed by the other teammate. Avoid concurrent edits to shared contracts and package.json. Pull main before each feature. Never force-push shared branches.

## Completion gates
Every feature: valid input, missing input, error state, mobile view, relevant test, clear demo-vs-live label.
Before submission: npm test, npm run typecheck, npm run build, manual end-to-end demo.
