// @vitest-environment happy-dom
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/app.ts";
import { mountStatus, renderStatus } from "../src/web/status.ts";

function makeContainer(): HTMLElement {
  document.body.innerHTML = "";
  const container = document.createElement("p");
  container.id = "service-status";
  document.body.append(container);
  return container;
}

/** Moves the happy-dom page to `url`, so fetch sees that page origin. */
function setPageUrl(url: string): void {
  const api: unknown = Reflect.get(window, "happyDOM");
  if (typeof api !== "object" || api === null || !("setURL" in api)) {
    throw new Error("this test needs the happy-dom environment");
  }
  const { setURL } = api;
  if (typeof setURL !== "function") throw new Error("happyDOM.setURL is missing");
  setURL.call(api, url);
}

function textOf(view: "loading" | "working" | "degraded" | "unavailable"): string {
  const probe = document.createElement("p");
  renderStatus(probe, view);
  return probe.textContent ?? "";
}

describe("against the real service", () => {
  let server: Server;
  let origin: string;

  beforeAll(async () => {
    server = createApp();
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("no TCP address");
    origin = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it.each([
    ["pointed at the service origin", true],
    ["with a relative query, as the page does behind the Vite proxy", false],
  ])(
    "AC-4: mountStatus %s shows loading first and then working with visible text",
    async (_name, absolute) => {
      // In the browser the page and /api share one origin (the Vite proxy). happy-dom enforces the
      // same-origin policy like a browser, so the page is put on the service origin here.
      setPageUrl(`${origin}/`);
      const container = makeContainer();

      const mounted = mountStatus(container, absolute ? { baseUrl: origin } : {});

      expect(container.dataset.state).toBe("loading");
      expect(container.textContent?.trim()).not.toBe("");

      await mounted;

      expect(container.dataset.state).toBe("working");
      const text = container.textContent?.trim() ?? "";
      expect(text).not.toBe("");
      expect(text).toMatch(/working/i);
      expect(text).not.toBe(textOf("loading"));
    },
  );

  it("AC-5: mountStatus against a real degraded service ends degraded", async () => {
    const degraded = createApp({ degraded: true });
    await new Promise<void>((resolve) => degraded.listen(0, "127.0.0.1", resolve));
    try {
      const address = degraded.address();
      if (address === null || typeof address === "string") throw new Error("no TCP address");
      const degradedOrigin = `http://127.0.0.1:${address.port}`;
      setPageUrl(`${degradedOrigin}/`);
      const container = makeContainer();

      await mountStatus(container, { baseUrl: degradedOrigin });

      expect(container.dataset.state).toBe("degraded");
      expect(container.getAttribute("aria-busy")).toBe("false");
      expect(container.textContent).toBe(textOf("degraded"));
      expect(container.children).toHaveLength(0);
    } finally {
      degraded.closeAllConnections();
      await new Promise<void>((resolve) => degraded.close(() => resolve()));
    }
  });

  it("a page on another origin cannot read the status: the service sends no CORS headers", async () => {
    setPageUrl("http://localhost:5999/");
    const container = makeContainer();

    await mountStatus(container, { baseUrl: origin });

    expect(container.dataset.state).toBe("unavailable");
  });
});
