# Project context

Every factory agent reads this before working. Keep it short and current: agents use
it as a map instead of searching the repo. The builder updates it in the same branch
when a change alters the stack, the commands or the modules; the gate flags a
`Module map` that misses added or moved files.

## Snapshot

- 2026-12-28, after the dark and light themes with a switch on the three pages.
- `eminzo-test` is a repository used to exercise the Eminzo software factory. It now holds a
  TypeScript base: a Node.js service with one status query, a web panel that shows it, a type
  contract shared by both, tests, and a `factory/checks.sh` that really checks every change.

## Product and functional context

- Confirmed: one end-to-end flow. The panel (`src/web/`) queries `GET /api/status` once when the
  page opens and shows one of four states: checking (loading), working, degraded, unavailable. When the query ends it also shows how long ago it was made, a text updated every second in the browser (the query stays a single one). The service
  (`src/server/`) answers `{ "status": "ok" }`, or `{ "status": "degraded" }` when it started with `SERVICE_DEGRADED=1`. The route and the body shape live in one module,
  `src/shared/status.ts`; the service implements it and the panel consumes and validates it.
- Confirmed: the three pages open in a dark theme and a button switches to a light one and back; the choice is kept only in the browser (`localStorage`).
- Confirmed: no authentication, persistence in the service, other routes or screens, periodic refresh, retry,
  deployment, containers or CI workflow. The built panel is not served in production.
- Unknown: the product the project will become, its users/actors, domain concepts, business rules
  and external integrations. Take them only from a job's `issue.md` and `spec.md`; never invent
  product scope beyond what a job asks for.
- The factory: GitHub issues labeled `factory` become jobs that end as pull requests against
  `origin/main`.

## Stack

- Runtime: Node.js 24 (LTS), pinned by `.nvmrc` (`24`) and `engines.node` (`^24.11.0`) in
  `package.json`; `.npmrc` sets `engine-strict=true`, so npm refuses another major.
- Package manager: npm, one package (no workspaces), `package-lock.json` committed.
  `.npmrc` sets `save-exact=true`.
- Language: TypeScript 7 (`typescript` 7.0.2, the native compiler), strict, ES modules
  (`"type": "module"`), `erasableSyntaxOnly`, relative imports with the `.ts` extension. In
  development the service runs from source with Node's native type stripping (no `tsx`).
- Only `devDependencies`, all exact: Vite 8.3.8 (panel dev server and bundle), Vitest 5.1.0
  (tests), Biome 2.6.8 (lint and format), happy-dom 21.0.4 (DOM for the panel tests only),
  `@types/node` 24.19.2, `@playwright/test` 1.65.1 (Playwright drives Chromium only; the browser binary lives in Playwright's per-user cache, outside the repo). No runtime dependency: the service uses `node:http` only.
- Factory tooling (not part of the product): `eminzo` CLI, engine range `0.4.x` in
  `factory/config.json`; `git` and `gh` for branches and pull requests.

## Commands

- Install: `npm ci` (Node.js 24 must be the `node` in `PATH`; with nvm, `nvm use`).
- Run: two processes, each in its own terminal. `npm run dev:server` starts the service from
  source in watch mode on `127.0.0.1:$SERVICE_PORT` (default 3000). `npm run dev:web` starts the
  Vite dev server on `127.0.0.1:$WEB_PORT` (default 5173, `strictPort`) and proxies `/api` to
  `127.0.0.1:$SERVICE_PORT`, so set the same `SERVICE_PORT` for both. An invalid port (not an
  integer from 1 to 65535) stops the process with an error. `SERVICE_DEGRADED=1` (read once at
  start; any other value is ignored) starts the service in degraded mode.
- Lint: `npm run lint` (Biome check, never writes); `npm run format` applies the fixes.
- Typecheck: `npm run typecheck` (`tsc` with `tsconfig.server.json`, `tsconfig.web.json` and
  `tsconfig.test.json`, no emit).
- Test: `npm test` (`vitest run`). One test file alone: `npx vitest run <path>`.
- Build: `npm run build` (panel bundle in `dist/web`, service JavaScript in `dist/server`).
- Verify: `npm run verify` runs lint, typecheck, test and build in that order and stops at the
  first failure.
- Browser tests: `npm run browser:install` (once, needs the network: downloads Chromium) and
  `npm run test:browser` (starts the service and the panel on free loopback ports, runs
  `test/browser/*.spec.ts` in Chromium, stops everything). Not part of `npm test` or `verify`.
- Gate: `factory/checks.sh` in full mode runs `npm ci --ignore-scripts --no-audit --no-fund`,
  then lint, typecheck, test, build, `npm run browser:install` and `npm run test:browser` as
  separate steps (the browser steps need the network to fetch Chromium the first time); the first failure stops it with a
  non-zero exit. It uses the `node` and `npm` in the gate's `PATH`: that must be Node.js 24, or
  `npm ci` stops with `EBADENGINE`. It needs the network for `npm ci`.

## Module map

One line per module or folder: its path in backticks, then what it does. Use a folder
(`src/`) or a glob (`lib/*`, `office*.js`) to cover a group. Keep it complete: the gate
flags files a job adds or moves that no line mentions.

- `src/shared/status.ts`: the status contract: `STATUS_PATH`, `StatusResponse` (`"ok" | "degraded"`) and the
  `isStatusResponse` runtime guard. No Node or DOM imports; both type checks compile it.
- `src/shared/version.ts`: `SERVICE_VERSION`, the only place the service version is written; the panel and the service import it. No imports.
- `src/shared/duration.ts`: `formatDuration(ms)`, short English text for a duration; pure, no imports.
- `src/shared/plural.ts`: `pluralize(count, singular, plural)`, text with the count and the right form; pure, no imports.
- `src/server/app.ts`: `AppOptions`, `readDegraded()` (true only for `SERVICE_DEGRADED === "1"`) and `createApp(options)`, the `node:http` server (not listening): `GET /api/status`
  answers 200 JSON (`ok`, or `degraded` when created with `degraded: true`), another method 405 with `Allow: GET`, any other path 404; no CORS headers.
- `src/server/main.ts`: service entry point: reads `SERVICE_PORT` and, once, `SERVICE_DEGRADED`, listens on `127.0.0.1`,
  writes `SERVICE_VERSION` in its startup line, closes cleanly on SIGINT and SIGTERM.
- `src/server/port.ts`: `readPort()` and the loopback host and default ports, shared by
  `src/server/main.ts` and `vite.config.ts`.
- `src/web/index.html`: the panel page: a `nav.sidebar` with anchor links to the examples and two links to other pages (`related-repositories.html`, `demo-day.html`), the static `#session-user` block (simulated user, emoji and `Jhon Barrantes`) as its last child, the static `#greeting`, the `#service-status` live region, the empty `#service-version` paragraph after it and the hidden `#status-age` paragraph (`lang="es"`) after that.
- `src/web/theme.ts`: the theme of the three pages: `THEME_KEY`, `readStoredTheme()` (`null` when missing, invalid or the storage fails), `currentTheme()`, `applyTheme(theme, button)` (`data-theme` and the button text) and `mountThemeToggle(button)`, which shows `#theme-toggle`, saves the choice only when it is used and applies the saved theme again when Back or Forward restores the page.
- `src/web/related-repositories.html`: static Spanish page (`lang="es"`, only the theme scripts) listing fictional example repositories, with a link back to the panel.
- `src/web/demo-day.html`: Spanish page (`lang="es"`, no sidebar) with the empty `#demo-day-date` paragraph, a `<noscript>` fallback, a `fieldset#metaphor-language` (`legend` plus three native radios `#metaphor-lang-es|en|pt`, `name="metaphor-lang"`, `autocomplete="off"`, Spanish `checked`) and nine static metaphor paragraphs (`p.panel-intro.metaphor`): for each of `#eminzo-metaphor` (what Eminzo is), `#eminzo-pipeline-metaphor` (an order going through the seven pipeline stages) and `#eminzo-agents-metaphor` (an orchestra naming intake, spec writer, builder, reviewers, approver) the Spanish paragraph is followed by its `-en` (`lang="en"`) and `-pt` (`lang="pt"`) translations; the language is switched only with CSS (`:has()` on the checked radio), a link back to the panel and its module script.
- `src/web/demo-day.ts`: `formatToday(now)` (Spanish message with the local date) and `renderDemoDay(container, now)` (`textContent`); on load writes today's date into `#demo-day-date`.
- `src/web/demo-day.test.ts`: tests the sidebar link, the page and the module with an injected date.
- `src/web/related-repositories.test.ts`: reads both pages and this file from disk to test the link, the page and its docs.
- `test/web-build.test.ts`: runs a real Vite build into a temp folder and checks the three pages are emitted.
- `src/web/styles.css`: the styles of the three pages: dark palette as `:root` variables, light palette in `:root[data-theme="light"]`, font stacks, focus ring and the two-zone sidebar layout.
- `src/web/theme.test.ts`: reads the styles from disk to test the two palettes and their contrast.
- `src/web/theme-toggle.test.ts`: tests `theme.ts`, the button markup and the inline script, which must be identical in the three pages.
- `src/web/sidebar.test.ts`: reads the page and styles from disk to test the sidebar.
- `src/web/events.test.ts`: reads the page and styles from disk to test the Eventos link and block.
- `src/web/samuel.test.ts`: reads the page, the styles and this file from disk to test the Samuel link, block and docs.
- `src/web/new.test.ts`: reads the page, the styles and this file from disk to test the Nuevo link, block and docs.
- `src/web/greeting.test.ts`: reads the page and styles from disk to test the greeting.
- `src/web/status.ts`: `loadStatus()` (never rejects, validates the body), `renderStatus()`
  (text only, `data-state`) and `mountStatus()`.
- `src/web/version.ts`: `renderVersion()` writes `Service version: <SERVICE_VERSION>` with `textContent`.
- `src/web/version.test.ts`, `test/version.test.ts`: the panel line, the shared constant and the service startup line.
- `src/web/main.ts`: panel entry: mounts the status region, writes the version and, when the query ends, shows `#status-age`.
- `src/web/status-age.ts`, `src/web/status-age.test.ts`: `formatStatusAge(elapsedMs)` (`Consultado hace <n> s`, via `formatDuration`) and `showStatusAge()`, which shows `#status-age` and rewrites it every second from the browser clock; the test also checks the `index.html` markup.
- `src/**/*.test.ts`, `test/`: Vitest tests (service, panel, contract mutation with `tsc`,
  `factory/checks.sh` with a fake `npm`, docs and manifest) and `test/browser/*.spec.ts` (status, events, samuel, new, related repositories, demo day, `design.spec.ts` for the dark design, `theme.spec.ts` for the theme switch and the light theme), the
  Playwright tests (never run by Vitest) with `test/browser/ports.ts`, which picks six free ports, and `test/browser/contrast.ts`, which measures the contrast of the visible text.
- `playwright.config.ts`: Playwright: one Chromium project, `test/browser`, `*.spec.ts` only; starts
  two services (normal and `SERVICE_DEGRADED=1`) and three panels (one proxied to a dead port) with `webServer` on free loopback ports.
- `package.json`: manifest: engines, exact `devDependencies` and the scripts above.
- `package-lock.json`: npm lockfile.
- `.npmrc`: `engine-strict=true`, `save-exact=true`.
- `.nvmrc`: the pinned Node.js major.
- `tsconfig*.json`: `tsconfig.json` holds the shared compiler options and references the
  service, panel and test configs.
- `biome.json`: Biome lint and format; skips `dist/`, `node_modules/`, `.worktrees/`,
  `factory/jobs/`, tool-managed files (`factory/config.json`, `.claude/`, `.atl/`) and Markdown.
- `vite.config.ts`: Vite: root `src/web`, build to `dist/web` with three HTML entries (`index.html`, `related-repositories.html`, `demo-day.html`), loopback dev server with the `/api`
  proxy.
- `vitest.config.ts`: Vitest: tests only under `src/` and `test/`.
- `README.md`: what the project is, requirements, install, run and check commands.
- `.gitignore`: ignores `node_modules/`, `dist/` and the factory runtime state
  (`factory/board.json`, `factory/jobs/`, `.worktrees/`, `factory/config.local.json`) and
  Playwright's output (`test-results/`, `playwright-report/`).
- `.claude/settings.json`: Claude Code project permissions (allows `eminzo` commands).
- `.atl/`: AI tooling skill registry; not part of the product.
- `factory/config.json`: factory configuration (base `origin/main`, concurrency, rounds,
  routing, models, language `es`, auto-merge on).
- `factory/checks.sh`: the deterministic checks the gate runs in each job's worktree (see
  `Commands`). Focused mode skips only a diff of `docs/` or `CHANGELOG.md`; anything else runs
  full.
- `factory/project.md`: this file, the project context every factory agent reads.

## UI contract

- Three pages. `src/web/index.html` is the panel, `lang="en"`; all its UI copy is English, except the `#greeting`
  paragraph and the `Eventos`, `Samuel`, `Nuevo`, related-repositories and `Demo Day` sidebar entries, which are Spanish and carry `lang="es"`.
  `src/web/related-repositories.html` is a static page, `lang="es"`, whose only JavaScript is the theme, with fictional repositories
  (`ul.repo-list`, `li.repo`) on example domains only and a link back to the panel; it has no sidebar.
  `src/web/demo-day.html` is a Spanish page (`lang="es"`, no sidebar) whose `demo-day.ts` module writes today's local date (browser clock, once) into `#demo-day-date` with `textContent`; `<noscript>` gives a fallback, a static paragraph `#eminzo-metaphor` shows a short Spanish metaphor of Eminzo below the date, a static paragraph `#eminzo-pipeline-metaphor` right after it tells the pipeline stages as a metaphor, a static paragraph `#eminzo-agents-metaphor` right after that presents Eminzo and its agents as an orchestra, each of these three is followed right after by its English (`lang="en"`) and Portuguese (`lang="pt"`) translations, only one language is visible at a time (Spanish when the page opens or reloads), chosen with a `fieldset#metaphor-language` of three native radios and switched only with CSS (`:has()` on the checked radio, `display: none` on the other six paragraphs so screen readers skip them), which works without JavaScript, the choice is not stored (no `localStorage`, cookies, URL parameter or hash), the radios show a `--color-ring` focus outline, and a link goes back to the panel.
- Stable ids and selectors: `#service-status` is the status region (`role="status"`,
  `aria-live="polite"`, `aria-atomic="true"`, `aria-busy` while loading). Its `data-state` is
  `loading`, `working`, `degraded` or `unavailable`; `degraded` has no CSS rule of its own and looks like the base `.status`. The text tells the state, the colour only reinforces it.
- `#service-version` is a paragraph right after `#service-status`, outside the live region (no `role`, no `aria-*`). The script writes it once with `textContent` from `SERVICE_VERSION`; it does not depend on the state or on the API.
- `#status-age` is a paragraph (`lang="es"`) right after `#service-version`, outside the live region (no `role`, no `aria-*`), `hidden` while the state is `loading`. When the query ends (any result) the script shows it and writes `Consultado hace <n> s` with `textContent`, updated every second from the browser clock; the query itself stays a single one.
- `#greeting` is a static, centered `Hola, Mundo` paragraph (`lang="es"`) before the status region; no
  `role`, no `aria-live`, not written by script.
- Text is always written with `textContent`, never as HTML; nothing from a response body reaches
  the DOM.
- Layout: two zones, the sidebar and the content (`max-width: 40rem`, centred in its zone); below
  about 48rem the sidebar stacks above the content using CSS only. No horizontal overflow on
  narrow screens; no animation.
- Sidebar: `nav.sidebar` with an accessible name, before `main.panel`. Stable selectors:
  `.sidebar-group` (one `h2.sidebar-group-title` and one `ul.sidebar-links`). `#session-user.sidebar-user` is the last child of the nav: a static, informational block (`span.sidebar-user-icon` with `aria-hidden="true"` and `span.sidebar-user-name` `Jhon Barrantes`, a simulated session user), not a group and not a link; from 48rem the sidebar is a column of `100vh` and the block sits at the bottom (`margin-top: auto`). Each entry is one
  anchor link to an id that exists in the page, except two entries that navigate to `related-repositories.html` and `demo-day.html`; no script, no collapse button. Fonts are stacks only (`JetBrains Mono` for titles, `IBM Plex Sans` for text, system fallbacks), with no font files and no third-party origins. Links and buttons show a 2px `--color-ring` outline on keyboard focus; text keeps a 4.5:1 contrast or more in both themes.
- Themes: dark is the default, whatever the system prefers, and is the absence of `data-theme` on `html`; `data-theme="light"` turns on the light theme. The 11 palette colours are variables in `src/web/styles.css`, declared in `:root` (dark) and `:root[data-theme="light"]` (light), and every rule uses `var(--color-*)`; a colour added to one palette goes in both.
- Theme switch: `button#theme-toggle.theme-toggle` is the first element of `main.panel` in the three pages. Its text is its accessible name and says the theme it switches to, in the language of the page, taken from `data-label-light` and `data-label-dark`. It is `hidden` in the HTML and `src/web/theme.ts` shows it, so it does not appear without JavaScript. Only using it writes `dark` or `light` to `localStorage` (`panel-theme`); a missing or invalid value, or a storage that fails, means dark.
- Saved theme: the same blocking inline script in the `head` of the three pages, before the styles, applies a saved light theme before the first paint. It never writes. Change it in the three pages at once, with the same key as `src/web/theme.ts`.
- Events: the sidebar entry `a[href="#events"]` (`Eventos`, `lang="es"`) opens `aside#events.events` (`Espacio para eventos`, `lang="es"`) in `main.panel` with CSS `:target` only: hidden by default, right-aligned when targeted; no script, no close control.
- Samuel: the sidebar entry `a[href="#samuel"]` (`Samuel`, `lang="es"`) opens `aside#samuel.samuel` (`Bienvenido Samuel`, `lang="es"`), right after `#events` in `main.panel`, with CSS `:target` only: hidden by default, right-aligned when targeted, so only one of `#events`, `#samuel` and `#new` shows at a time; no script, no close control.
- New: the sidebar entry `a[href="#new"]` (`Nuevo`, `lang="es"`) opens `aside#new.new` (`Hola mundo`, `lang="es"`), right after `#samuel` in `main.panel`, with CSS `:target` only: hidden by default, right-aligned when targeted; no script, no close control. It is separate from `#greeting`.
- Same origin: the page reaches the service only through the dev server's `/api` proxy; the
  service sends no CORS headers.

## Conventions

- Commits: Conventional Commits (`chore: ...`, `feat: ...`, `fix: ...`), as in the history.
- Branches: `factory/<job-id>` for factory jobs; human branches use `<type>/<topic>`
  (for example `chore/enable-factory`). Changes reach `main` only through pull requests.
- Never commit factory runtime state (the paths in `.gitignore`), build output or secrets.
- Dependencies: `devDependencies` only, exact versions, installed with `npm ci`; check
  `npm audit` by hand when changing them (the gate does not run it).
- Tests: next to the code as `src/**/*.test.ts`; cross-cutting tests in `test/`. Name a test after
  the acceptance criterion it proves (`AC-1: ...`). Panel tests opt into happy-dom with a
  `// @vitest-environment happy-dom` comment; the rest run in Node.
- Tools are scoped to explicit paths (`src/`, `test/`, the tsconfig includes) because job
  worktrees live under `.worktrees/` inside the main checkout.
- Browser tests live in `test/browser/*.spec.ts`, one file per screen, named after the AC they
  prove. Vitest never runs them; `npm run test:browser` does.
- Changing the status contract means changing `src/shared/status.ts`; the panel's exhaustive
  `switch` in `src/web/status.ts` must then handle every `status` value.
- Architecture decisions live in `docs/adr/` (Nygard). An accepted ADR names its check with
  `Enforced by:`.
- Company skills live in `.claude/skills/` and `.agents/skills/`, as identical copies.

<!-- eminzo:setup-complete -->
