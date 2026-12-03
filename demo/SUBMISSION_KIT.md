# Necromancer — submission kit (Kiroween 2026, Resurrection)

Devpost: https://kiroween.devpost.com/ → Enter a submission. **Deadline Thu 4 Dec, 2:00 PM PT = 11:00 PM Lagos.**

Kiro credits are used up, so every step below is free: the CLI does the live work, and Kiro is shown with the specs, steering, hooks and MCP panel open (viewing costs nothing).

---

## 0. One-time setup (Terminal)

```bash
cd ~/Documents/Godlyfiles/necromancer && npm install && npm run build
alias necro="node ~/Documents/Godlyfiles/necromancer/packages/cli/dist/necro.js"
```
(The alias lasts for that Terminal window. Run it again in any new window.)

## 1. Recording list — QuickTime → File → New Screen Recording

Record each as its own clip. No talking; the voice-over is separate. Make the Terminal font big (⌘ + a few times).

| # | File name | What to do on screen | Length |
|---|---|---|---|
| A | `a-dead-build.mov` | `cd ~/Documents/Godlyfiles/simpleweather-corpse` → `npm install` → `npx gulp build` → red crash | 15 s |
| B | `b-dead-code.mov` | Open `jquery.simpleWeather.js` in Kiro, scroll to line 24 (`query.yahooapis.com`) | 8 s |
| C | `c-autopsy.mov` | `necro autopsy .` → the death certificate prints | 10 s |
| D | `d-exhume.mov` | `necro exhume .` → files appear. Switch to Kiro (File → Open Folder → simpleweather-corpse), click `NECROMANCER.md`, then `.kiro/specs/resurrection/requirements.md`, `tasks.md`, `.kiro/steering/soul.md`, and the Kiro ghost panel showing the spec, steering and the **Soul drift check** hook | 30 s |
| E | `e-resurrect.mov` | Run the resurrection block in section 2 below: `npm test` shows **12 passed** (contract + property tests) and `necro drift .` says **✦ alive**, `necro autopsy .` says **100/100** | 25 s |
| F | `f-alive.mov` | `npm run dev`, open the localhost link in Chrome: live weather cards for Lagos, Boston, Tokyo… click **Show °C** | 15 s |
| G | `g-drift.mov` | In Kiro, delete the line `weather.city = place.city;` and save. Terminal: `necro drift .` → **⚠ drifting − simpleWeather.payload.weather.city**. Undo, save, `necro drift .` → alive | 20 s |
| H | `h-graveyard.mov` | Your Vercel site: click **Try the demo corpse**, scroll slowly: heartbeat, tombstones, the blue soul, the file viewer, click **Download .kiro** | 30 s |
| I | `i-kiro-workspace.mov` | Kiro on the `necromancer` folder: ghost panel → 3 specs (open `01-necro-core/tasks.md` with ticks), steering list, 4 hooks, MCP servers → `necromancer` with 4 tools | 20 s |
| J | `j-power.mov` (optional) | Kiro → Powers → Add Custom Power → Import power from GitHub → `https://github.com/GodlyDeveloper1/necromancer` (folder `power/necromancer`) | 10 s |

Put the clips in `~/Documents/Godlyfiles/necromancer/demo/clips/` and tell me. I'll edit them into the video (bright primary-colour title cards, captions, speed-ups) under 2:50.

## 2. The resurrection block (for clip E)

Run **after** clip D (the exhume must happen on the dead code first):

```bash
cd ~/Documents/Godlyfiles/simpleweather-corpse
git rm -q gulpfile.js bower.json component.json simpleweather.jquery.json .jshintrc
cp -R ../simpleweather-alive/. .
npm install
npm test
necro drift .
necro autopsy . | head -4
```

Then publish the resurrected fork:
1. github.com/monkeecreate/jquery.simpleWeather → **Fork** → owner GodlyDeveloper1.
2. Terminal:
```bash
cd ~/Documents/Godlyfiles/simpleweather-corpse
git remote set-url origin https://github.com/GodlyDeveloper1/jquery.simpleWeather.git
git add -A && git commit -m "v4.0.0: resurrected with Necromancer - same API, Open-Meteo data, modern build and tests"
git push origin HEAD:master
```

## 3. Voice-over (iPhone Voice Memos, quiet room, natural pace — send me the file)

> Most code in the world has no specs. Kiro is built for specs. So what happens to all the dead code?
>
> This weather plugin had thousands of users. Yahoo shut down its API in 2019, its build tools stopped installing, and it's been dead ever since.
>
> Necromancer performs an autopsy. Every cause of death, with the file and line. Then it writes the specs this project never had: requirements, design, tasks. And it captures the project's soul: the API its users still depend on.
>
> Following that spec, the plugin moves to a live weather service, a modern build, and property-based tests that prove the new math matches the old exactly.
>
> Same API. Same fields. It lives.
>
> And if a change breaks the old contract, Necromancer catches it straight away.
>
> Try it on any repo in the Graveyard, or install the Necromancer power in Kiro.
>
> Necromancer. Dead code, spec-driven.

## 4. Devpost form

**Project name:** Necromancer
**Tagline:** Bring dead code back to life, the Kiro way.
**Category:** Resurrection

**Inspiration**
Kiro is at its best on spec-driven projects, but almost all code in the world has no specs. Old side projects, client legacy apps, libraries whose APIs were switched off: open them in Kiro and you start from a blank chat. I wanted any dead repo to become a spec-driven Kiro project in under a minute.

**What it does**
Necromancer autopsies an abandoned repository: it finds every reason the project no longer runs (shut-down APIs, dead CDNs, broken build tools, insecure includes) with file and line evidence, names the cause of death and scores its vitality. It extracts the project's soul, the public contract users depend on (entry points, option defaults, callback payload fields, DOM hooks). Then it exhumes a complete Kiro project into the repo: EARS requirements, a design with correctness properties, an ordered task list, steering docs including the soul, and a soul-drift hook. Following that spec brings the project back, and drift checking guarantees the old contract survives.
It ships as a CLI, an MCP server (autopsy, exhume, explain, drift), a Kiro power, and The Graveyard, a web app that turns any GitHub URL into a downloadable .kiro folder.

**How I built it**
Spec-first in the Kiro IDE: three specs (core engine, CLI/MCP/power, web app), five steering docs (always, fileMatch and manual inclusion), and four hooks, including one that runs Necromancer's own drift tool on itself. TypeScript monorepo on Node 20, Vitest + fast-check with ten correctness properties, Vite + GSAP for the Graveyard, deployed on Vercel. Analysis is deterministic; Kiro's agent supplies the judgement through MCP.

**Demo**
jquery.simpleWeather died when Yahoo retired YQL in 2019, and its build crashes on modern Node. Necromancer diagnosed it (vitality 0/100, 8 fatal findings), generated its spec and soul (5 options, 35 payload fields), and following that spec it now runs on Open-Meteo with Vite and Vitest: vitality 100/100, soul alive, and property tests proving the temperature, heat-index and compass maths match the 2013 code exactly.

**Challenges**
Extracting a reliable soul from untyped 2013 jQuery with no parser (a brace-depth scanner plus helper-following, so refactoring the payload into a function isn't flagged as drift). Making generated Markdown byte-identical so drift and snapshots are trustworthy. A property test found a real bug: a key named `__proto__` was silently dropped by the soul serialiser. My Kiro free-tier credits ran out mid-build; because the specs were complete, the remaining tasks could be implemented against them without redesign.

**Accomplishments**
A dead repo going from 0/100 to 100/100 with its public API intact and mathematically proven equivalent where it matters. Necromancer writes the same artefacts Kiro itself uses (specs, steering, hooks), so its output is immediately actionable inside Kiro.

**What's next**
More grimoire rules (Python 2, AngularJS 1, Flash-era games), a GitHub Action that posts a death certificate for abandoned dependencies, and Kiro Crew support to resurrect large monoliths in parallel.

**Built with:** kiro, typescript, node.js, model-context-protocol, vitest, fast-check, vite, gsap, vercel, open-meteo

**Links:** repo https://github.com/GodlyDeveloper1/necromancer · resurrected fork https://github.com/GodlyDeveloper1/jquery.simpleWeather · MCP build https://github.com/GodlyDeveloper1/necromancer-mcp · app _(Vercel URL)_ · video _(YouTube URL)_

**Kiro write-up:** paste `KIRO_WRITEUP.md`.

## 5. Bonus prizes (10 minutes)

**Social Blitz** — X post, must start with the hashtag:
> #KiroweenHackathon26 My favourite thing about Kiro: specs it can actually execute. So I built Necromancer, which writes Kiro specs for dead repos. First patient: a jQuery weather plugin killed when Yahoo shut down YQL in 2019. Vitality 0 → 100, same API. github.com/GodlyDeveloper1/necromancer

**Bonus Blog** — dev.to post titled "Necromancer: writing Kiro specs for dead code (Kiroween 2026)". Must say it's part of Kiroween 2026. Reuse section 4 + KIRO_WRITEUP.md and two screenshots.
