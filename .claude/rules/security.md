---
paths:
  - "app/api/**"
  - "lib/server/**"
  - "middleware.ts"
---

# API and auth rules
- Provider keys are read server-side only. Never return them, tokens or password hashes.
- Every route validates and length-caps its input, and rate-limits anything that spends an upstream quota.
- `middleware.ts` refuses cross-origin writes on `/api/*`. State changes must never use GET.
- SQL is parameterised only.
