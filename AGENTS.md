# AGENTS.md

Guidance for Codex and other agents that read `AGENTS.md`. Codex does not support `@` imports,
so this file points to the real sources instead of copying them.

## Read first

1. `factory/project.md`: the project map (stack, commands, module map, UI contract,
   conventions). Read it before touching anything.
2. `CLAUDE.md`: the quick command reference and the "Things that break builds in non-obvious
   ways" section. Read that section before changing config, tests or docs.

## Essentials

- Node.js 24 is required; check `node -v` first.
- `npm run verify` (lint, typecheck, test, build) must pass before you finish.
- Keep `factory/project.md` current in the same branch when the stack, commands or modules
  change.
- Architecture decisions are in `docs/adr/`; an accepted ADR binds.
- Company skills are in `.agents/skills/`.
