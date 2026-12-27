---
paths:
  - "components/SwipeDeck.tsx"
  - "lib/swipeEngine.ts"
  - "components/HouseStage.tsx"
  - "components/ContactSheet.tsx"
  - "lib/contactSheet.ts"
---

# Swipe deck rules
- Framer Motion drag with spring physics. Right = like/queue, left = pass, up = 30s preview.
- Each swipe emits one event {itemId, action, ts} to swipeEngine; engine updates taste vector.
- Provide button and keyboard alternatives (arrow keys). Undo last swipe.
- Reduced motion: replace fling with fade.
