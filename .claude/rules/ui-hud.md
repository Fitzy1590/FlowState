---
paths:
  - "components/**/*.tsx"
  - "app/**/*.tsx"
  - "app/**/*.css"
  - "tailwind.config.ts"
---

# UI / HUD rules
- Design pipeline order: `design-taste-frontend` (taste) -> `unslop:unslop` -> `impeccable:impeccable`. Run all three before finishing any UI change.
- 14 themes, switched via CSS variables on `<html data-theme>`: Art Deco, Space Age, Solarpunk, Her OS1, Isotype, Bento Grid, Dark Industrial, Tokyo Midnight Cyber, plus 6 more to be named in SPEC.md section 9 (open item).
- Default palette: Deep Slate #0F172A, Cyber Teal #00F2FE, Emerald #10B981, Amber #F59E0B.
- Banned: plain gray boxes, purple-to-pink gradients, neon blob shadows, emoji as UI icons or button labels (use SVG icons).
- 44px min touch targets, 8px grid. Inter/Outfit for UI, JetBrains Mono for metrics.
- Respect `prefers-reduced-motion`.
