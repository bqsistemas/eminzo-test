---
name: panel-states
description: Use when adding or changing a state of the panel's service status region (src/web/status.ts, the #service-status element in src/web/index.html).
---

# Panel states

The status region is `#service-status` in `src/web/index.html`, driven by `src/web/status.ts`.
Follow these rules for every state you add or change.

1. **One `data-state` value per state.** Add it to the `StatusView` union and set it in
   `renderStatus()` (`container.dataset.state`). Existing values: `loading`, `working`,
   `degraded`, `unavailable`.
2. **English text.** The panel is `lang="en"` and the existing texts are English. Give the state
   an entry in `STATUS_TEXT`. The text, not the colour, tells the state.
3. **Text only.** Write with `textContent`, never HTML, and never put response data in the DOM.
4. **Reuse the live region.** Render inside the existing `#service-status` (`role="status"`,
   `aria-live="polite"`, `aria-atomic="true"`). Never add another live region.
5. **Keep `aria-busy` right.** It is `"true"` only while `loading`.
6. **Exhaustive `switch`.** A new `status` value must be handled in `viewOf()`; its
   `const unhandled: never` branch must keep compiling.
7. **Contract in one place.** Change the status contract only in `src/shared/status.ts`
   (`StatusResponse`, `isStatusResponse`).
8. **Tests.** One Vitest test per state in `src/web/status.test.ts` (happy-dom), named after its
   AC (`AC-N: ...`). When the state is visible in the real panel, add a Playwright spec in
   `test/browser/` too.
9. **Docs.** Update `## UI contract` in `factory/project.md` when the list of `data-state`
   values changes.
