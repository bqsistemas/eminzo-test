# Learning: 053-metaforas-de-demo-day
Issue: #53 · Outcome: merged · Rounds: 2 · Finished: 2026-12-19 · Engine: 0.5.0 · Guidance: 018a09facdf0
## Tests
- Test files: 0 added, 1 changed; test lines added: 58
- Gate durations: round 2: 33s; round 1: 36s
- Gate on normal load: 33s (32866 ms)
## Reviews
- round 1 ui: CHANGES. [blocker][design] src/web/demo-day.html:18-21 (y :26-29, :34-37): la metáfora española y su traducción p.panel-intro[lang="en"] quedan s…
## Lessons
- Cuando el spec dice "sin CSS nuevo" pero pide que dos párrafos se vean agrupados, prever el espaciado entre ellos desde el diseño.
- Buscar palabras en los tests con límites de palabra, no con subcadenas.
## Guidance used
- ADR-0001 y ADR-0002.
## Guidance conflicts
- None
## Spec deviations
- Se agrega una regla CSS pequeña en styles.css aunque el spec dice "sin CSS nuevo": lo exige AC-5 (las parejas se ven juntas), por el blocker ui de la ronda 1.
## Product map impact
- Demo Day: cada metáfora de Eminzo se muestra en español y con su traducción al inglés (lang="en") justo después.
