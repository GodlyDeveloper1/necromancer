# Implementation Plan: The Graveyard

- [ ] 1. Scaffold `web/` (Vite vanilla-ts), add to workspaces, tokens.css + Montserrat, reduced-motion helper.
  - _Requirements: 2.4, 4.2_

- [ ] 2. API
  - [ ] 2.1 `api/autopsy.ts`: validate URL, `fromGitHub`, `runAutopsy`, `extractSoul`, `exhume`, return JSON; 400/413 handling; in-memory cache; cache headers.
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - [ ] 2.2 Property test 10 (URL validation).
    - _Requirements: 1.2_

- [ ] 3. Hero + ECG flatline/heartbeat, input, demo-corpse button.
  - _Requirements: 2.1, 2.3, 3.1_

- [ ] 4. Scroll story sections (problem, autopsy, soul, exhume, drift, power) with ScrollTrigger entrances and the dead-API marquee.
  - _Requirements: 2.2_

- [ ] 5. Results view
  - [ ] 5.1 Epitaph, vitality, cause of death.
    - _Requirements: 3.1_
  - [ ] 5.2 Tombstones.
    - _Requirements: 3.2_
  - [ ] 5.3 Soul tags.
    - _Requirements: 3.3_
  - [ ] 5.4 File tree + tabbed viewer.
    - _Requirements: 3.4_
  - [ ] 5.5 Download .kiro zip.
    - _Requirements: 3.5_
  - [ ] 5.6 Property test 9 (zip completeness).
    - _Requirements: 3.5_
  - [ ] 5.7 `?repo=` deep link auto-run.
    - _Requirements: 3.6_

- [ ] 6. Footer, error states, mobile pass at 360 px, Lighthouse pass.
  - _Requirements: 4.1, 4.2, 4.3_

- [ ] 7. Deploy to Vercel with `npx vercel` from `web/` and set the production URL in README.
  - _Requirements: 1.1_
