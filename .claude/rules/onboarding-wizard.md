---
paths:
  - "components/OnboardingWizard.tsx"
  - "lib/onboardingEngine.ts"
  - "components/onboarding/**"
---

# Onboarding wizard rules
- Explicit state machine: `link` -> `seed` -> `init` -> `done`. No implicit step state.
- Trigger on first launch or empty taste profile.
- Step 1: Trakt + Nuvio link (required to be skippable), Spotify/YouTube optional.
- Step 2: 10 picks per pillar, 6 pillars (60 total). Persist per step so a reload resumes.
- Step 3: compute baseline taste vector, then 0-100 match scores, then redirect.
- OAuth tokens never reach client storage. Server routes only.
