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
No storage or authentication in this prototype. Use synthetic data. No claim of policy eligibility or actual uncovered exposure.

Future contracts to agree before coding:
- POST /api/extract-profile -> draft fields, evidence and missing fields; never auto-confirm.
- GET /api/plans -> sample/partner provenance, limits, exclusions, wording version.
- POST /api/policy-question -> grounded answer and source references, or insufficient information.
- POST /api/claim-draft -> editable draft and missing documents, never claim approval.
