# 1. The panel does not import the service

## Status

Accepted

## Context

The repository holds a Node.js service (`src/server/`) and a browser panel (`src/web/`). The
panel is bundled by Vite for the browser; the service runs on Node. The `tsconfig` for the panel
has DOM types and no Node types, and the service has the reverse. An import from the panel into
the service pulls Node-only code into the browser bundle and couples the two sides.

## Decision

The panel (`src/web/`) never imports the service (`src/server/`), in source files or in tests.
Code that both sides need lives in `src/shared/`, which imports neither Node nor DOM. Tests that
need the real service start it from `test/`.

Enforced by: test/architecture.test.ts

## Consequences

- The panel bundle never contains service code.
- A change to the status contract goes through `src/shared/status.ts` only.
- Tests that exercise the panel against the real service live in `test/`, not in `src/web/`.
