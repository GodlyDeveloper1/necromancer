---
inclusion: fileMatch
fileMatchPattern: ["web/**/*.ts", "web/**/*.css", "web/**/*.html"]
---

# The Graveyard — design language

The site must not look AI-generated or templated. No glassmorphism, no purple gradients, no hero-with-three-cards, no emoji icons, no shadows, no grey backgrounds, no linear gradients. Flat, solid, loud.

## Palette (primaries only, plus bone and void)
- `--void: #0A0A0A` page background
- `--bone: #F4F1E8` main text / paper
- `--blood: #FF2A1F` fatal, alive heartbeat, CTAs
- `--yolk: #FFD400` grave, highlights, the "resurrected" state
- `--ecto: #1F4BFF` haunting, links, soul data
Solid fills only. Borders are 2px solid. Each section owns one primary colour as a full-bleed block.

## Type
- **Montserrat** only (Google Fonts, weights 200, 400, 800, 900).
- Headlines: 900, uppercase, tight tracking (-0.04em), huge (clamp 3.5rem → 11rem).
- Data and numbers: 200 weight, very large ("7 FATAL").
- Epitaphs: 400 italic, centered, like engraving.

## Signature elements
1. **The ECG line.** A single SVG polyline across the hero. Flatline (blood red) while the repo is dead; when the autopsy finishes and specs are generated it spikes into a heartbeat and turns yolk.
2. **Tombstones.** Each fatal finding is a tombstone card (rounded top, square bottom, 2px bone border) that rises out of the ground on scroll (GSAP ScrollTrigger, `y: 120 → 0`, slight random rotation settling to 0).
3. **The soul.** The legacy contract renders as floating ecto-blue tags that drift upward slowly and lock into a grid when you scroll to them.
4. **Exhume reveal.** Generated files appear as a file tree that "digs up": each line slides up from a mask with a 40ms stagger.
5. **Cursor lantern.** A soft circular reveal (solid, not gradient: use a hard-edged circle mask) that shows faint epitaph text hidden in the void background.

## Motion rules
- Every section has a scroll-linked entrance. Use GSAP + ScrollTrigger; `prefers-reduced-motion` disables all of it and shows final states.
- Durations 0.4–0.9s, `power3.out`. No bouncy springs.
- Marquee band of dead APIs ("YQL † 2019 · GOOGLE FEED API † 2016 · PARSE † 2017 · FLASH † 2020") scrolling at the section breaks.

## Layout
- Asymmetric grid: 12 columns, content often offset (cols 2–9), big numbers bleeding off the edge.
- Mobile first; works at 360px.
- Accessibility: contrast AA on all text, focus rings in yolk, every animation has a static fallback.
