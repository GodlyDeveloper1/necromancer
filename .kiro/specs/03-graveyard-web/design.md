# Design: The Graveyard

## Stack
Vite + vanilla TypeScript (no framework; small, fast, full control of motion). GSAP + ScrollTrigger. jszip. Vercel function at `web/api/autopsy.ts` importing `@necromancer/core` (bundled by Vercel).

```
web/
├── index.html
├── src/
│   ├── main.ts            boot, routing (?repo=), reduced-motion switch
│   ├── api.ts             postAutopsy(url)
│   ├── ecg.ts             flatline -> heartbeat SVG animation
│   ├── sections/          hero.ts, story.ts, results.ts, tombstones.ts, soul.ts, files.ts, power.ts
│   ├── zip.ts             downloadKiro(files, name)
│   └── styles/            tokens.css, base.css, sections/*.css
├── api/autopsy.ts         Vercel Node function
└── vercel.json            { "functions": { "api/autopsy.ts": { "maxDuration": 15 } } }
```

Vercel project root = `web/`; install command `cd .. && npm install`, build command `cd .. && npm run build -w @necromancer/core && npm run build -w web`.

## Visual system
Tokens from the design-language steering file. Sections alternate full-bleed solid colour blocks: void hero → blood "problem" → void autopsy → ecto "soul" → yolk "exhume" (void text) → void "drift" → bone footer.

## ECG
One `<svg viewBox="0 0 1200 200">` polyline. Dead: points form a flat line with tiny noise. Alive: points tween (GSAP attr tween on a proxy array) into a repeating PQRST pattern; stroke blood → yolk; a dot travels along it with `MotionPathPlugin`.

## Tombstones
CSS: `border-radius: 50% 50% 0 0 / 30% 30% 0 0; border: 2px solid var(--bone)`. Enter with ScrollTrigger batch: `from { y: 120, rotate: random(-6, 6), opacity: 0 }` to rest. Severity stripe colour on top border: fatal blood, grave yolk.

## Error states
Bad URL → the input shakes once (x ±8, 3 cycles) and an epitaph-styled message appears: "Nothing buried here." Rate limit → "The crypt is busy. Try again in a minute."

## Correctness properties
- **Property 9 — Zip completeness.** For any files record, the zip produced by `buildZip(files)` contains exactly the same paths with identical contents. _Validates: 3.5_
- **Property 10 — URL validation.** For any string, `parseGitHubUrl` accepts it iff it matches `^https://github\.com/[\w.-]+/[\w.-]+(/tree/[\w./-]+)?/?$`. _Validates: 1.2_
