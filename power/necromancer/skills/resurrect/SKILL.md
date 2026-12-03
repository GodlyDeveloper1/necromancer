---
name: resurrect
description: Resurrect a dead or abandoned repository into a spec-driven Kiro project with Necromancer's autopsy, exhume and drift tools, keeping its legacy public contract intact.
---

# Resurrect a dead repository

1. **Autopsy.** Call `autopsy` with the workspace's absolute path. Tell the user the epitaph, vitality and cause of death in two or three lines. Do not paste the whole JSON.
2. **Explain the heart.** Call `explain` on the file that defines the main public entry point (the first soul entry, or the cause-of-death file). Summarise what it does and what killed it.
3. **Exhume.** Call `exhume` on the workspace. Point the user to `NECROMANCER.md` and `.kiro/specs/resurrection/requirements.md`. Ask whether to adjust any requirement before starting.
4. **Run the spec.** Execute `.kiro/specs/resurrection/tasks.md` top to bottom. Task 2 locks the soul with contract and property tests; never weaken those tests to make a cure pass.
5. **Guard the soul.** After each cure, call `drift`. `drifting` means a contract path went missing or a default changed: restore it before moving on. `relapsed` means a dead host or tool is still referenced.
6. **Done** when `npm test` passes and `drift` reports `alive`. Finish with: `It lives. <n> requirements, <m> tasks, soul preserved (<k> fields).`
