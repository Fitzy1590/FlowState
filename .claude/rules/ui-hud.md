---
paths:
  - "components/**/*.tsx"
  - "app/**/*.tsx"
  - "app/**/*.css"
  - "tailwind.config.ts"
---

# UI / HUD rules
- House Lights is the default theme. A second identity vote is open (SPEC.md section 7): build none of its concepts until Luke picks. The House Lights layout lives in `app/house-lights.css` and `components/HouseStage.tsx`.
- Design pipeline order: `design-taste-frontend` (taste) -> `unslop:unslop` -> `impeccable:impeccable`. Run all three before finishing any UI change.
- Refinement order: spacing, color, icons, copy, type, layout, details, visuals, motion.
- Themes live in `lib/themes.ts` as CSS variables on `<html data-theme>`. Current set: 7, described in `docs/spec/design-history.md`. A concept must differ in layout and interaction, not only colour.
- Each concept has one display face, one body face (Inter, Roboto or Noto Sans) and one metric face (JetBrains Mono or Space Mono), self-hosted through `@fontsource`.
- Banned: plain gray boxes, purple-to-pink gradients, neon blob shadows, emoji as UI icons or button labels (use SVG icons).
- 44px min touch targets. Spacing steps 4, 8, 16, 24, 32.
- Tab and screen switches are instant (no transition). Motion is allowed only where it follows the finger, such as the swipe deck.
- Posters lead, text follows. On phones a title must be visible without scrolling past menus or settings.
- Respect `prefers-reduced-motion`. Text contrast at least 4.5:1 (`npm run audit:contrast`).
