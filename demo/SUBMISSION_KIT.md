# Necromancer — submission kit (Kiroween 2026, Resurrection)

Devpost: https://kiroween.devpost.com/ → Enter a submission. Deadline Dec 4, 2:00 PM PT (11:00 PM Lagos).

---

## 1. The corpse (already prepared)

`~/Documents/Godlyfiles/simpleweather-corpse` is a clean clone of `monkeecreate/jquery.simpleWeather` (MIT, © James Fleeting).

Verified deaths on today's tooling:
- `npm install && npx gulp build` → **`TypeError: require.extensions.hasOwnProperty is not a function`** (gulpfile.js line 7 — the 2014-era Gulp plugin chain can't even load on modern Node). Even after that, `gulp.task('build', ['lint'], fn)` is Gulp 3 syntax that Gulp 4+ rejects.
- Runtime: every call goes to `query.yahooapis.com` (Yahoo YQL, retired January 2019) → the demo page never shows weather.
- Icons from `s.yimg.com/zz/combo` and `s.yimg.com/os/mit/media` → gone.
- Demo page loads jQuery 2.0.2 / Bootstrap 2.2.1 / Modernizr over plain `http://`.

To make it your fork (so you can push the resurrected version):
1. github.com/monkeecreate/jquery.simpleWeather → **Fork** → owner GodlyDeveloper1.
2. Terminal:
```bash
cd ~/Documents/Godlyfiles/simpleweather-corpse
git remote set-url origin https://github.com/GodlyDeveloper1/jquery.simpleWeather.git
```

## 2. Recording list (QuickTime → File → New Screen Recording, 1080p if possible)

Record each as a separate clip, no talking needed (voice-over is recorded separately). Keep each short.

| # | Clip | What to show | Length |
|---|---|---|---|
| A | `a-dead-build.mov` | Terminal in simpleweather-corpse: `npm install`, `npx gulp build` → the red TypeError | 15 s |
| B | `b-dead-page.mov` | `index.html` open in Chrome, DevTools Network tab showing the failed `query.yahooapis.com` request, no weather | 10 s |
| C | `c-autopsy-cli.mov` | `node ~/Documents/Godlyfiles/necromancer/packages/cli/dist/necro.js autopsy .` printing the death certificate | 10 s |
| D | `d-kiro-exhume.mov` | Kiro window on the corpse: the chat prompt "This repo is dead. Use necromancer…" → tool calls → `.kiro/specs/resurrection` appearing in the explorer, open requirements.md | 25 s |
| E | `e-kiro-tasks.mov` | Kiro running the resurrection tasks on Autopilot, tasks ticking, tests green (I'll speed this up 8×) | 60 s raw |
| F | `f-alive.mov` | `npm run dev` → demo page with live weather (Lagos + Boston) | 10 s |
| G | `g-drift.mov` | Delete the `weather.city = ...` line, save → soul-drift hook fires, Kiro reports the missing field; undo | 15 s |
| H | `h-graveyard.mov` | The Graveyard site: paste the repo URL, tombstones rise, scroll, click Download .kiro | 25 s |
| I | `i-power.mov` | Kiro → Powers → Import from GitHub → Necromancer power installed | 10 s |

Put them in `~/Documents/Godlyfiles/necromancer/demo/clips/` and tell me. I'll cut the video (bright primary-colour title cards, captions, speed ramps), keep it under 2:50, and add your voice-over.

## 3. Voice-over (record on your iPhone Voice Memos in a quiet room, natural pace)

Send me the audio file. Read it like you're explaining it to a friend, not reading.

> Most code in the world has no specs. Kiro is built for specs. So what happens to all the dead code?
>
> This weather plugin had thousands of users. Yahoo shut down its API in 2019, its build tools stopped installing, and it's been dead ever since.
>
> Necromancer gives Kiro an autopsy. Every cause of death, with the file and line. Then it writes the specs this project never had: requirements, design, tasks. And it captures the project's soul: the API its users depend on.
>
> Kiro runs the resurrection task by task, with property-based tests on every conversion.
>
> Same API. Same fields. It lives.
>
> And if a change breaks the old contract, the soul-drift hook catches it the moment you save.
>
> Try it on any repo in the Graveyard, or install the Necromancer power in Kiro in one click.
>
> Necromancer. Dead code, spec-driven.

## 4. Devpost form text

**Project name:** Necromancer
**Tagline:** Bring dead code back to life, the Kiro way.
**Category:** Resurrection

**Inspiration**
Kiro is at its best on spec-driven projects, but almost all code in the world has no specs. Old side projects, client legacy apps, libraries whose APIs were switched off: when you open them in Kiro you start from a blank chat. We wanted a way to turn any dead repo into a spec-driven Kiro project in under a minute.

**What it does**
Necromancer autopsies an abandoned repository: it finds every reason the project no longer runs (shut-down APIs, dead CDNs, broken build tools, insecure includes) with file and line evidence, names the cause of death and scores its vitality. It extracts the project's *soul*, the public contract users depend on (API entry points, options, callback payload fields, DOM hooks). Then it *exhumes* a complete Kiro project into the repo: EARS requirements, a design with correctness properties, an ordered task list, steering docs including the soul, and a soul-drift hook. Kiro executes the tasks until the project runs again, and the hook guarantees the old contract survives.
It ships as an MCP server (`autopsy`, `exhume`, `explain`, `drift`), a one-click Kiro power, a CLI, and The Graveyard, a web app that turns any GitHub URL into a downloadable `.kiro` folder.

**How we built it**
Entirely in Kiro, spec-first: three specs (core engine, CLI/MCP/power, web app), five steering docs, and four hooks, including one that runs our own drift tool on Necromancer itself. TypeScript monorepo on Node 20, Vitest + fast-check with ten correctness properties, Vite + GSAP for the Graveyard, deployed on Vercel. Analysis is deterministic, with no LLM key needed; Kiro's agent is the intelligence on top, through MCP.

**Demo**
jquery.simpleWeather (2012–2016, MIT) died when Yahoo retired YQL in 2019; its build crashes on modern Node. Necromancer diagnosed it, generated its specs, and Kiro resurrected it on Open-Meteo, Vite and Vitest with its original `$.simpleWeather()` API and every `weather` field intact.

**Challenges**
_(fill in from the build: e.g. extracting a reliable "soul" from untyped 2014 jQuery code with no parser; making generated Markdown byte-identical so drift detection is trustworthy.)_

**Accomplishments**
_(e.g. Kiro executing specs that Necromancer itself wrote; a property test that caught … )_

**What's next**
More grimoire rules (Python 2, AngularJS, Flash-era games), a GitHub Action that posts a death certificate on abandoned dependencies, and Kiro Crew support so a team can resurrect a monolith in parallel.

**Built with:** kiro, typescript, node.js, model-context-protocol, vitest, fast-check, vite, gsap, vercel

**Links:** repo https://github.com/GodlyDeveloper1/necromancer · resurrected fork https://github.com/GodlyDeveloper1/jquery.simpleWeather · app _(Vercel URL)_ · video _(YouTube URL)_

## 5. Bonus prizes (10 minutes total)

**Social Blitz** — post on X, must start with the hashtag:
> #KiroweenHackathon26 My favourite thing about Kiro: specs it can actually execute. So I built Necromancer, which writes Kiro specs for dead repos and lets Kiro resurrect them. First victim: a 2014 weather plugin killed when Yahoo shut down YQL. It lives again. 🪦→⚡ github.com/GodlyDeveloper1/necromancer

**Bonus Blog** — publish on dev.to (title: "Necromancer: teaching Kiro to resurrect dead code — Kiroween 2026"). Must say it's part of Kiroween 2026. Reuse sections 4 + KIRO_WRITEUP.md; add 2 screenshots.
