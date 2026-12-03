# Necromancer power

Use this power when the user opens an old, broken, abandoned or undocumented repository, or asks to revive, modernise or migrate legacy code.

## Tools
- `autopsy { target }` — why the repo no longer runs: cause of death, vitality 0–100, findings with file:line and a cure. Call first.
- `explain { target, file }` — findings, public entry points and the cure plan for one file. Call before editing a legacy file.
- `exhume { target, outDir?, force? }` — writes `.kiro/specs/resurrection/`, steering (including `soul.md`), `.kiro/hooks/soul-drift.json`, `NECROMANCER.md` and `necromancer.soul.json`. Never overwrites unless `force`.
- `drift { target }` — alive / drifting / relapsed against the stored soul. Call after every meaningful edit.

`target` is the absolute path of the workspace folder, or a `https://github.com/<owner>/<repo>` URL (then `exhume` needs `outDir`).

## Workflow
Follow the `resurrect` skill: autopsy → explain the entry file → exhume → let the user review the spec → execute tasks in order → drift must be `alive` before calling it done.

## Rules
- The soul (legacy public contract) is sacred. Never remove or rename an entry point, option or payload field unless a requirement says so.
- Prefer the cure named in each finding. Keep the old file names for public entry points.
