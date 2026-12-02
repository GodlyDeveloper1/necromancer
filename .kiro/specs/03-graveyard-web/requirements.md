# Requirements: The Graveyard (web app)

## Introduction

The Graveyard is the public face of Necromancer and the working app URL for judges. Anyone pastes a public GitHub URL, watches a live autopsy, sees the soul and the generated Kiro spec, and downloads the `.kiro` folder as a zip ready to drop into the repo and open in Kiro. It must follow #[[file:.kiro/steering/design-language.md]].

## Requirements

### Requirement 1 — Autopsy API
1.1 THE system SHALL expose `POST /api/autopsy` `{ url }` on Vercel (Node runtime) returning `{ autopsy, soul, files: Record<path, content> }`.
1.2 IF the URL is not a public `github.com/<owner>/<repo>` URL THEN THE API SHALL return 400 with a human message.
1.3 THE API SHALL finish within 10 s for repos under 5 MB and return 413 for repos over the core limits.
1.4 THE API SHALL cache results per `owner/repo@ref` in memory for the function's lifetime and send `Cache-Control: s-maxage=3600`.

### Requirement 2 — Landing and story
2.1 THE home page SHALL open with the flatline ECG hero, the headline "DEAD CODE RISES" and the input field.
2.2 THE page SHALL include a scroll story: (1) the problem (most code has no specs), (2) the autopsy, (3) the soul, (4) exhumation into Kiro, (5) drift hook keeping it alive, (6) install the Kiro power.
2.3 THE page SHALL show a "Try the demo corpse" button pre-filled with `https://github.com/monkeecreate/jquery.simpleWeather`.
2.4 WHEN `prefers-reduced-motion` is set THE page SHALL render all final states without animation.

### Requirement 3 — Results view
3.1 WHEN an autopsy returns THE page SHALL animate the ECG from flatline to heartbeat, then show epitaph, vitality, and cause of death.
3.2 THE page SHALL render each fatal and grave finding as a tombstone with title, `file:line`, evidence in monospace and the cure.
3.3 THE page SHALL render the soul as tags grouped by entry (options, payload fields, DOM).
3.4 THE page SHALL show the generated files in a tree with a viewer (tabs for requirements, design, tasks, steering, hook).
3.5 THE page SHALL offer "Download .kiro" producing a zip (jszip) of every generated file, named `<repo>-necromancer.zip`.
3.6 THE results SHALL be shareable via `/?repo=<owner>/<repo>` which auto-runs the autopsy.

### Requirement 4 — Quality
4.1 Lighthouse performance ≥ 90 and accessibility ≥ 95 on the home page (desktop).
4.2 THE page SHALL work at 360 px wide.
4.3 THE footer SHALL link the GitHub repo, the Kiro power install instructions and the MIT license.
