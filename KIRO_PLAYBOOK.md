# Necromancer — Kiro playbook (Kiroween 2026)

**Deadline: Thu 4 Dec 2026, 2:00 PM Pacific = 11:00 PM Lagos. No extensions.** Aim to submit by 10:00 AM PT / 7:00 PM Lagos on Dec 4.

Category: **Resurrection** ("revive an obsolete technology, or reimagine one with modern tools").
Judging: Stage 1 pass/fail (fits theme + uses Kiro), then 5 × 20%: Potential Impact, Technological Implementation, Design, Innovation/Idea, Presentation.

Submission checklist (all required):
- [ ] Public GitHub repo `GodlyDeveloper1/necromancer`, `.kiro/` at root and NOT in `.gitignore`
- [ ] MIT `LICENSE` file, visible in the repo About section (GitHub detects it automatically)
- [ ] Working app URL (The Graveyard on Vercel)
- [ ] Demo video **under 3:00**, public on YouTube, no copyrighted music
- [ ] Text description of features
- [ ] Kiro write-up: IDE vs CLI vs Web vs Crew, custom agents, hooks, specs (vs vibe coding), steering, MCP, property-based testing, powers
- [ ] Category: Resurrection
- Bonus (cheap wins): Social Blitz (post starting with `#KiroweenHackathon26` + favourite Kiro thing), Bonus Blog (dev.to post mentioning Kiroween 2026). Best Demo is automatic.

---

## 0. One-time setup (Terminal, ~5 min)

```bash
cd ~/Documents/Godlyfiles/necromancer
nvm install 20 && nvm use 20
node -v            # v20.x
git init -b main
git add . && git commit -m "chore: necromancer steering, specs, hooks and MCP config"
```
Create the repo at **github.com/new** → name `necromancer`, Public, **no** README/license (we have them). Then:
```bash
git remote add origin https://github.com/GodlyDeveloper1/necromancer.git
git push -u origin main
```
Commit often from now on (the git history is evidence the work happened inside the submission period).

## 1. Open in Kiro and check it sees everything

1. Kiro → File → Open Folder → `~/Documents/Godlyfiles/necromancer`.
2. Click the **Kiro ghost icon** in the activity bar.
   - **Specs:** `01-necro-core`, `02-cli-mcp-power`, `03-graveyard-web`.
   - **Agent Steering:** product, tech, structure (always), design-language (fileMatch on web/), necro-voice (manual).
   - **Agent Hooks:** Run core tests on save, Grimoire guard, Verify after each spec task, Necromancer eats its own cooking (disabled).
   - **MCP Servers:** `necromancer` (disabled for now — it doesn't exist yet).
3. **If any hook does not show up** (Kiro's hook format has changed between versions), open the Hooks panel → **+** → describe it in plain English, e.g. *"When any .ts file under packages/core/src or packages/core/test is saved, run `npm test -w @necromancer/core --silent`."* Kiro writes the hook file itself. Do the same for the others using the `description` and `prompt` text in each JSON file. Delete my JSON version if Kiro creates its own.

## 2. Day 1 (Wed 2 Dec) — the engine

### 2a. Spec 01 — Necromancer Core
Open `.kiro/specs/01-necro-core/tasks.md`. Before starting, in Kiro chat (Spec mode) send:

> Review #spec:01-necro-core against #steering and the actual simpleWeather source at https://github.com/monkeecreate/jquery.simpleWeather. Tighten anything ambiguous in design.md, then stop. Don't write code yet.

(If `#spec:` isn't offered, just open requirements.md and say "review this spec".) Accept or edit its changes — that refinement is part of the spec-driven story.

Then click **Start task** above task 1. Use **Supervised** mode for tasks 1–3 (you want to see the diffs; good screenshots for the write-up), then switch to **Autopilot** for 4–7. After each task the *Verify after each spec task* hook runs build + tests.

Task 3.1 needs the dead code. If Kiro can't fetch it, run in Terminal:
```bash
cd /tmp && git clone --depth 1 https://github.com/monkeecreate/jquery.simpleWeather
mkdir -p ~/Documents/Godlyfiles/necromancer/packages/core/test/fixtures/simpleweather
cd jquery.simpleWeather && cp jquery.simpleWeather.js gulpfile.js index.html package.json bower.json MIT-LICENSE.txt ~/Documents/Godlyfiles/necromancer/packages/core/test/fixtures/simpleweather/
```

Checkpoint: `npm test -w @necromancer/core` green, including the property tests. Commit + push.

### 2b. Spec 02 — CLI + MCP (tasks 1–3)
Start tasks 1 → 3.4. For task 3.5, open `.kiro/settings/mcp.json`, set `"disabled": false`, save; in the Kiro panel → MCP Servers → click retry/reconnect on `necromancer`. You should see 4 tools. Test in chat:

> Use the necromancer autopsy tool on packages/core/test/fixtures/simpleweather and summarise the cause of death.

Then enable the *Necromancer eats its own cooking* hook (`"enabled": true` or toggle in panel). Commit + push.

**End of Day 1 goal:** `node packages/cli/dist/necro.js autopsy https://github.com/monkeecreate/jquery.simpleWeather` prints the death certificate.

## 3. Day 2 (Thu 3 Dec) — the resurrection (this is the demo)

### 3a. Make the corpse
1. On GitHub, **Fork** `monkeecreate/jquery.simpleWeather` to `GodlyDeveloper1`.
2. Terminal:
```bash
cd ~/Documents/Godlyfiles
git clone https://github.com/GodlyDeveloper1/jquery.simpleWeather simpleweather-corpse
cd simpleweather-corpse
npm install          # pulls gulp "latest"
npx gulp build       # dies: Gulp 4+ rejects the Gulp 3 ['lint'] dependency array
```
3. Open `index.html` in Chrome → no weather, console shows the dead `query.yahooapis.com` request. **Screen-record both deaths now** (QuickTime → New Screen Recording). This is the "before" shot.

### 3b. Give Kiro Necromancer globally
Add the server to your user-level config so any project can use it. Kiro → Command Palette (⇧⌘P) → "Kiro: Open user MCP config" (or edit `~/.kiro/settings/mcp.json`):
```json
{
  "mcpServers": {
    "necromancer": {
      "command": "node",
      "args": ["/Users/godlydeveloper/Documents/Godlyfiles/necromancer/packages/mcp/dist/necromancer-mcp.js"],
      "disabled": false,
      "autoApprove": ["autopsy", "explain", "drift"]
    }
  }
}
```
(Later the power replaces this.)

### 3c. Resurrect it — in a new Kiro window on `simpleweather-corpse`
Send in chat (Vibe mode is fine for this one message — it's the user experience we're selling):

> This repo is dead. Use necromancer to run an autopsy, explain jquery.simpleWeather.js, then exhume it into this workspace.

Kiro calls `autopsy` → `explain` → `exhume`. The `.kiro/` folder appears with `specs/resurrection`, steering incl. `soul.md`, `hooks/soul-drift.json`, plus `NECROMANCER.md`. Open the spec → **Run all tasks** (Autopilot). Kiro swaps YQL for Open-Meteo (+ its geocoding API), replaces Yahoo icons, kills Bower/Gulp 3 for Vite + Vitest, upgrades the demo to HTTPS, keeps `$.simpleWeather({...})` and every `weather.*` field.

Then:
```bash
npm install && npm test && npm run dev
```
Open the demo — live weather for Lagos and Boston. **Record it.** Then deliberately delete the `weather.city = ...` line and save → the soul-drift hook fires and Kiro says the soul is slipping (`simpleWeather.payload.weather.city` missing). **Record that too** — it's the best 15 seconds of the video. Undo.

Commit the resurrected fork (it's a second public proof repo; link it in the submission).

**If the generated tasks stall**, fix in the *Necromancer* repo (better rules/templates via spec 01), re-run exhume with `force`. Every fix makes the product better — note them for the write-up.

### 3d. Spec 03 — The Graveyard (afternoon/evening)
Start tasks 1 → 7 in Autopilot. The `design-language.md` steering auto-loads for `web/**` files. If the look drifts toward generic, say in chat:

> #design-language This looks templated. Make the hero headline 11rem Montserrat 900, put the ECG full-bleed, solid blood-red block for the problem section, no shadows or gradients.

Deploy:
```bash
cd ~/Documents/Godlyfiles/necromancer/web
npx vercel            # first time: link project, root = web
npx vercel --prod
```
Put the URL in README.

## 4. Day 3 morning (Fri 4 Dec, before 10 AM PT / 7 PM Lagos)

1. Spec 02 tasks 4–6: power + distribution. Import the power in Kiro from GitHub (`https://github.com/GodlyDeveloper1/necromancer`, subfolder `power/necromancer`), screenshot it activating.
2. Optional, if time: install **Kiro CLI** and run one resurrection step there (`kiro-cli chat`, ask it to run the necromancer drift tool) — gives you a real IDE-vs-CLI paragraph.
3. Record + upload video. 4. Write `KIRO_WRITEUP.md` (skeleton provided). 5. Submit on Devpost. 6. Social post + dev.to blog.

## 5. Video script (target 2:40)

| Time | Shot | Voice-over (record your own voice — human, not TTS) |
|---|---|---|
| 0:00–0:12 | Black screen, flat red ECG line, "DEAD CODE RISES" | "Most code in the world has no specs. Kiro is built for specs. So what happens to all the dead code?" |
| 0:12–0:35 | Corpse: gulp error, blank weather demo, dead YQL request | "This weather plugin had thousands of users. Yahoo shut its API in 2019, its build tool changed, and it's been dead since." |
| 0:35–1:05 | Kiro chat → autopsy → explain → exhume; `.kiro` tree appearing | "Necromancer gives Kiro an autopsy. Every cause of death, with file and line. Then it writes the specs this project never had — requirements, design, tasks — and captures its soul: the API its users depend on." |
| 1:05–1:40 | Run all tasks, sped up 8×; tests green | "Kiro executes the resurrection, task by task, with property-based tests on every conversion." |
| 1:40–1:58 | Demo page alive with live weather | "Same API. Same fields. It lives." |
| 1:58–2:15 | Delete `weather.city`, hook fires | "And if a change breaks the old contract, the soul-drift hook catches it on save." |
| 2:15–2:35 | The Graveyard: paste URL, tombstones rise, download .kiro | "Try it on any repo at the Graveyard, or install the Necromancer power in one click." |
| 2:35–2:45 | Logo + URL | "Necromancer. Dead code, spec-driven." |

Music: none, or royalty-free you have rights to. Keep it under 3:00 — judges may stop watching at 3:00.

## 6. Devpost text description (paste and adjust)

**Necromancer brings dead code back to life, the Kiro way.** Kiro shines on spec-driven projects, but most code has no specs. Necromancer autopsies an abandoned repo (cause of death with file:line evidence), extracts its soul (the public contract users depend on), and exhumes a complete Kiro project: EARS requirements, a design with correctness properties, an ordered task list, steering docs, and a soul-drift hook. Kiro then executes the tasks until the project runs again. It ships as an MCP server, a one-click Kiro power, a CLI, and a web app (The Graveyard) that turns any GitHub URL into a downloadable `.kiro` folder. Demo: jquery.simpleWeather, dead since Yahoo shut down YQL in 2019, resurrected on Open-Meteo with its original API intact.
