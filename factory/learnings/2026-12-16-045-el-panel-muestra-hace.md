# Learning: 045-el-panel-muestra-hace
Issue: #45 · Outcome: merged · Rounds: 1 · Finished: 2026-12-16 · Engine: 0.4.2 · Guidance: 3a0ae4dca63c
## Tests
- Test files: 1 added, 1 changed; test lines added: 142
- Gate durations: round 1: 50s
- Gate on normal load: 50s (50244 ms)
## Guidance used
- AGENTS.md/CLAUDE.md, ADR-0001 y ADR-0002 (solo imports de src/shared/, sin dependencias), skill panel-states (la línea queda fuera de la live region).
## Guidance conflicts
- None
## Spec deviations
- None
## Product map impact
- Product and functional context: el panel muestra, al terminar la consulta, hace cuánto se hizo y ese texto se actualiza cada segundo en el navegador; la cons…
- UI contract: #status-age es un párrafo lang="es" después de #service-version, fuera de la live region, oculto mientras loading y escrito con textContent cada…
