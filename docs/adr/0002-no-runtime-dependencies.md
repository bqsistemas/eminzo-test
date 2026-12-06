# 2. No runtime dependencies

## Status

Accepted

## Context

The project is small and is used to exercise the factory. Every runtime dependency adds supply
chain surface, update work and install weight. The service needs little beyond HTTP.

## Decision

`package.json` has only `devDependencies`, all exact versions. The service uses `node:` modules
only (for example `node:http`). The panel's code is bundled by Vite at build time and ships no
third-party code at runtime.

## Consequences

- No `dependencies` entry is added; a feature that seems to need one is solved with the
  platform or reported for a decision.
- Dependency updates only affect the development tooling.
