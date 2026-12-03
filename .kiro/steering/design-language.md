---
inclusion: fileMatch
fileMatchPattern: ["web/**/*.ts", "web/**/*.css", "web/**/*.html"]
---

# The Graveyard — design language (v2)

References: hyperbridge.network (black canvas, faint grid, big sentence-case headline, large rounded cards, icon stat row, framed code panel) and the Allowance bento (black / yellow / white tiles, Montserrat, big thin numbers, ring gauge, heavy motion). Not templated: no hero-with-three-cards, no glassmorphism, no emoji icons.

## Hard rules
- No gradients, no drop shadows, no grey background fills. Solid colours only; depth comes from 1px lines and spacing.
- Primary colours only for accents: yolk `#FFD400` (main accent, alive), blood `#FF2A1F` (fatal, dead), ecto `#3D6BFF` (haunting). Ink `#060606` canvas, card `#0C0C0C`, bone `#F4F1E8` text, dim `#A7A49B` secondary text.
- Lines: `rgba(244,241,232,.12)` default, `.28` on hover/emphasis. Faint 96px grid on the canvas via an SVG pattern (hard lines).

## Type
- Montserrat: 700 for headlines (sentence case, tracking -0.045em), 200 for big numbers, 400/500 body.
- JetBrains Mono for labels (uppercase, 0.16–0.2em tracking, 0.7rem), code, paths and statuses.

## Shapes
- Cards and tiles: 28px radius. Inner panels: 18px. Pills: fully round.
- Signature element: the **arch** — a tombstone-shaped portal (SVG path, 1.5px stroke) holding "Here lies …", the ECG line and the input. Its stroke draws in on load and turns yolk when the repo is resurrected.
- Results are a **bento**: vitality ring (4 cols × 2 rows), cause of death (8 cols, red outline), three count tiles, findings (7), soul chips (5), exhumed files (12).

## Motion (GSAP + ScrollTrigger)
- Headline words rise from a mask (stagger 0.06), arch stroke draws (1.6s), stats count up on scroll.
- ECG: flatline (blood) morphs into PQRST heartbeat (yolk) sweeping left to right.
- Bento tiles rise with stagger; ring gauge sweeps; numbers count; chips pop.
- 0.4–1.6s, power3/power4 out. `prefers-reduced-motion` shows final states.

## Accessibility
- AA contrast on all text, yolk focus rings, works at 360px.
