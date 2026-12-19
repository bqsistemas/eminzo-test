# Learning: 047-usuario-en-sesion-simulado
Issue: #47 · Outcome: merged · Rounds: 1 · Finished: 2026-12-16 · Engine: 0.4.2 · Guidance: 4e0c2e5dec30
## Gate
- round 1: FAIL (retry 1: Checks (full mode): exit 1 in 35s (second run; the first exited 1 in 35s, log: checks.first-run.log))
## Tests
- Test files: 0 added, 2 changed; test lines added: 34
- Gate durations: round 1: 35s, 35s
- Gate on normal load: 35s (35347 ms)
## Lessons
- Al agregar un emoji o pictograma a una página, revisar los tests de navegador que prohíben pictogramas y listarlos en el alcance del spec.
## Guidance used
- AGENTS.md/CLAUDE.md del repo, ADR-001 y ADR-002 (sin imports ni dependencias nuevas).
## Guidance conflicts
- None
## Spec deviations
- None (el cambio en design.spec.ts es consecuencia directa del emoji que exige AC-1; el test sigue prohibiendo pictogramas en el resto de la página).
## Product map impact
- None
