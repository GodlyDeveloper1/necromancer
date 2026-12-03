---
inclusion: auto
name: legacy-contract
description: Rules for modernising legacy or abandoned code without breaking its existing users. Use when upgrading, migrating or resurrecting old code.
---

# Legacy contract rules

- If `necromancer.soul.json` exists, it is the contract. Read `.kiro/steering/soul.md` before changing public code.
- Change internals freely; keep entry-point names, option names, defaults and callback payload fields.
- Replace dead services with maintained, keyless, HTTPS equivalents where possible, and map their responses onto the old payload shape.
- Every numeric conversion carried over from the old code gets a property test proving the new code matches it.
