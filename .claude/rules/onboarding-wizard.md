---
paths:
  - "components/OnboardingWizard.tsx"
  - "lib/onboardingEngine.ts"
---

# Onboarding wizard rules
- Explicit state machine: `link` -> `seed` -> `init` -> `done`. No implicit step state.
- Trigger on first launch or empty taste profile.
- Step 1: Trakt + Nuvio link (required to be skippable), Spotify/YouTube optional.
- Step 2: picks per section, live titles where available. Persist per step so a reload resumes. The count is under review (SPEC.md section 8, finding 1).
- Step 3: compute baseline taste vector, then 0-100 match scores, then redirect.
- OAuth tokens never reach client storage. Server routes only.
