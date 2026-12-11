# Learning: 039-opcion-demo-day-en
Issue: #39 · Outcome: merged · Rounds: 2 · Finished: 2026-12-10 · Engine: 0.4.0 · Guidance: 6f5662f003a5
## Reviews
- round 1 code: CHANGES. [blocker] src/web/demo-day.test.ts:63-72: la prueba de AC-4 no ejercita el comportamiento que dice probar. El mensaje que produce form…
## Lessons
- Una prueba de "se escribe como texto" debe fallar si el código usa innerHTML; con un texto sin etiquetas pasa en ambos casos.
- Las pruebas de AC-4 que solo crean su propio elemento hostil no ejercitan el código de la página.
## Guidance used
- ADR-0001 y ADR-0002: el módulo solo usa APIs del navegador, sin dependencias.
## Guidance conflicts
- None
## Spec deviations
- None
## Product map impact
- Panel: el sidebar tiene dos enlaces a otras páginas, "Repositorios relacionados" y "Demo Day".
- Páginas: el sitio tiene tres páginas; demo-day.html es estática en español, con un script que escribe la fecha de hoy, sin sidebar y con enlace de vuelta.
- Build: vite.config.ts emite tres entradas HTML.
