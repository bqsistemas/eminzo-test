# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Source of truth

`factory/project.md` is the project map every agent reads: stack, commands, module map, UI
contract and conventions. It is imported below so it is always in context; do not duplicate its
content here. When a change alters the stack, the commands or the modules, update
`factory/project.md` in the same branch.

@factory/project.md

## Commands (quick reference)

```sh
nvm use                                   # Node.js 24 is required (engine-strict)
npm ci
npm run verify                            # lint -> typecheck -> test -> build, stops at first failure
npx vitest run src/web/status.test.ts     # one Vitest file
npx vitest run -t "AC-3"                  # Vitest tests whose name matches
npm run browser:install                   # once, downloads Chromium
npx playwright test test/browser/status.spec.ts   # one browser spec
sh factory/checks.sh                      # exactly what the factory gate runs
```

## Things that break builds in non-obvious ways

- **Module map is tested.** `test/docs.test.ts` fails `npm test` if any tracked file is not
  covered by a backticked path, folder or glob in the `## Module map` of `factory/project.md`.
  Tests, `*.md`, lockfiles and dot paths are exempt. Adding or moving a source/config file means
  adding a Module map line.
- **Docs are tested.** Every `npm run <script>` cited in `README.md` or `factory/project.md` must
  exist in `package.json`, and specific headings/strings in `## Stack`, `## Commands` and
  `## UI contract` are asserted. Rename sections or scripts carefully.
- **Wrong Node major.** Any Node other than 24 makes `npm ci` stop with `EBADENGINE`. A shell
  whose nvm `default` alias points elsewhere shadows the right version: check `node -v` first.
- **TypeScript is `erasableSyntaxOnly`.** The service runs from source with Node's native type
  stripping, so no `enum`, `namespace` or constructor parameter properties. Relative imports keep
  the `.ts` extension.
- **Three tsconfigs.** `typecheck` runs server, web and test configs separately; the web config
  has DOM types and no Node types, the server config the reverse. `src/shared/` must compile under
  both, so it imports neither Node nor DOM.
- **Vitest vs Playwright.** Vitest only picks `*.test.ts` under `src/` and `test/`; Playwright
  only picks `test/browser/*.spec.ts`. Browser tests are not part of `npm test` or `verify`, but
  the gate runs them.
- **`.worktrees/` lives inside the checkout.** Factory job worktrees sit under `.worktrees/`, so
  every tool (Vitest, Biome, tsconfig includes) is scoped to explicit paths. Keep new tool configs
  scoped the same way.

## Factory workflow

This repo exercises the Eminzo software factory. GitHub issues labeled `factory` become jobs on
branches `factory/<job-id>`, built in `.worktrees/<job-id>`, and land on `main` through pull
requests. The gate runs the **main checkout's** `factory/checks.sh` inside the job worktree, so a
job that changes `checks.sh` is still gated by the old copy until it merges. Never commit factory
runtime state (`factory/board.json`, `factory/jobs/`, `.worktrees/`, `factory/config.local.json`).
