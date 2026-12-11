# Learning: 041-metafora-corta-de-eminzo
Issue: #41 · Outcome: merged · Rounds: 1 · Finished: 2026-12-11 · Engine: 0.4.0 · Guidance: d6eb6fd15e6b
## Gate
- round 1: FAIL (retry 1: Checks (full mode): exit 1 in 6s)
## Lessons
- No reutilizar las etiquetas AC-n de pruebas existentes en el mismo describe; usar un prefijo distinto para mantener la trazabilidad.
## Guidance used
- ADR-0001 y ADR-0002: sin imports ni dependencias nuevas.
## Guidance conflicts
- None
## Spec deviations
- None
## Product map impact
- src/web/demo-day.html: la página incluye, tras la fecha, un párrafo estático #eminzo-metaphor con una metáfora de Eminzo.
- UI contract (Demo Day): además de la fecha escrita por script, la página muestra una metáfora estática en español.
