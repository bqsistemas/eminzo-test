import type { Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { IDENTITY_PATH } from "../shared/identity.ts";
import { isStatusResponse, STATUS_PATH } from "../shared/status.ts";
import { createApp, readDegraded } from "./app.ts";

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

function corsHeaders(response: Response): string[] {
  return [...response.headers.keys()].filter((name) => name.startsWith("access-control-allow-"));
}

function looksLikeStackTrace(text: string): boolean {
  return /\n\s+at\s/.test(text) || /\b[A-Za-z]*Error:/.test(text) || text.includes("node:");
}

describe("GET /api/status", () => {
  it.each([
    STATUS_PATH,
    `${STATUS_PATH}?`,
    `${STATUS_PATH}?probe=1`,
    `${STATUS_PATH}?a=1&b=%3Cx%3E`,
  ])(
    "AC-2: GET %s answers 200 with a JSON body the contract accepts and status ok",
    async (path) => {
      const response = await fetch(`${origin}${path}`);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");

      const body: unknown = await response.json();
      expect(isStatusResponse(body)).toBe(true);
      expect(body).toEqual({ status: "ok" });
    },
  );
});

describe("unknown routes and methods", () => {
  it.each([
    "/",
    "/api",
    "/api/",
    `${STATUS_PATH}/`,
    `${STATUS_PATH}/extra`,
    "/API/STATUS",
    "/api/statusx",
    "/favicon.ico",
  ])("AC-3: GET %s answers 404 without CORS headers or a stack trace", async (path) => {
    const response = await fetch(`${origin}${path}`, {
      headers: { Origin: "http://evil.example" },
    });
    const text = await response.text();

    expect(response.status).toBe(404);
    expect(corsHeaders(response)).toEqual([]);
    expect(looksLikeStackTrace(text)).toBe(false);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])(
    "AC-3: %s on /api/status answers 405 with Allow: GET and no CORS headers",
    async (method) => {
      const response = await fetch(`${origin}${STATUS_PATH}`, {
        method,
        headers: {
          Origin: "http://evil.example",
          "Access-Control-Request-Method": "GET",
        },
        ...(method === "POST" || method === "PUT" || method === "PATCH"
          ? { body: '{"status":"down"}' }
          : {}),
      });
      const text = await response.text();

      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(corsHeaders(response)).toEqual([]);
      expect(looksLikeStackTrace(text)).toBe(false);
    },
  );

  it("AC-3: a GET with an Origin header still carries no CORS headers", async () => {
    const response = await fetch(`${origin}${STATUS_PATH}`, {
      headers: { Origin: "http://evil.example" },
    });
    await response.arrayBuffer();

    expect(response.status).toBe(200);
    expect(corsHeaders(response)).toEqual([]);
  });
});

describe("readDegraded", () => {
  it.each([
    [undefined, false],
    ["", false],
    ["0", false],
    ["true", false],
    ["TRUE", false],
    [" 1", false],
    ["1 ", false],
    ["01", false],
    ["2", false],
    ["1", true],
  ])("AC-2: SERVICE_DEGRADED=%j gives %s without throwing or logging", (value, expected) => {
    const log = vi.spyOn(console, "log");
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    try {
      expect(readDegraded({ SERVICE_DEGRADED: value })).toBe(expected);
      expect(log).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});

async function listen(app: Server): Promise<string> {
  await new Promise<void>((resolve) => app.listen(0, "127.0.0.1", resolve));
  const address = app.address();
  if (address === null || typeof address === "string") throw new Error("no TCP address");
  return `http://127.0.0.1:${address.port}`;
}

async function close(app: Server): Promise<void> {
  app.closeAllConnections();
  await new Promise<void>((resolve) => app.close(() => resolve()));
}

describe("a degraded service", () => {
  let degraded: Server;
  let degradedOrigin: string;

  beforeAll(async () => {
    degraded = createApp({ degraded: true });
    degradedOrigin = await listen(degraded);
  });

  afterAll(() => close(degraded));

  it.each([STATUS_PATH, `${STATUS_PATH}?probe=1`])(
    "AC-3: GET %s answers 200 with exactly status degraded",
    async (path) => {
      const response = await fetch(`${degradedOrigin}${path}`);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(corsHeaders(response)).toEqual([]);
      const text = await response.text();
      expect(text).toBe('{"status":"degraded"}');
      expect(isStatusResponse(JSON.parse(text))).toBe(true);
    },
  );

  it("AC-3: other routes stay 404 and other methods 405 with Allow: GET", async () => {
    const notFound = await fetch(`${degradedOrigin}/other`);
    await notFound.arrayBuffer();
    expect(notFound.status).toBe(404);

    const notAllowed = await fetch(`${degradedOrigin}${STATUS_PATH}`, { method: "POST" });
    await notAllowed.arrayBuffer();
    expect(notAllowed.status).toBe(405);
    expect(notAllowed.headers.get("allow")).toBe("GET");
  });
});

describe("the mode is fixed when the service is created", () => {
  const saved = process.env.SERVICE_DEGRADED;

  afterEach(() => {
    if (saved === undefined) delete process.env.SERVICE_DEGRADED;
    else process.env.SERVICE_DEGRADED = saved;
  });

  it("AC-4: neither the environment later, the query nor a header turn a normal service degraded", async () => {
    const app = createApp();
    const appOrigin = await listen(app);
    try {
      process.env.SERVICE_DEGRADED = "1";
      for (const [path, headers] of [
        [STATUS_PATH, {}],
        [`${STATUS_PATH}?degraded=1`, {}],
        [STATUS_PATH, { "X-Service-Degraded": "1" }],
      ] as const) {
        const response = await fetch(`${appOrigin}${path}`, { headers });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
      }
    } finally {
      await close(app);
    }
  });
});

describe("GET /api/identity", () => {
  it.each([
    IDENTITY_PATH,
    `${IDENTITY_PATH}?`,
    `${IDENTITY_PATH}?probe=1`,
    `${IDENTITY_PATH}?a=1&b=%3Cx%3E`,
  ])("AC-1: GET %s answers 200 with exactly the service name", async (path) => {
    const response = await fetch(`${origin}${path}`, {
      headers: { Origin: "http://evil.example" },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(corsHeaders(response)).toEqual([]);

    const text = await response.text();
    expect(text).toBe('{"name":"eminzo-test"}');
    expect(JSON.parse(text)).toEqual({ name: "eminzo-test" });
  });

  it.each(["POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])(
    "AC-2: %s on /api/identity answers 405 with Allow: GET and no CORS headers",
    async (method) => {
      const response = await fetch(`${origin}${IDENTITY_PATH}`, {
        method,
        headers: {
          Origin: "http://evil.example",
          "Access-Control-Request-Method": "GET",
        },
        ...(method === "POST" || method === "PUT" || method === "PATCH"
          ? { body: '{"name":"other"}' }
          : {}),
      });
      const text = await response.text();

      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(corsHeaders(response)).toEqual([]);
      expect(looksLikeStackTrace(text)).toBe(false);
      if (method !== "HEAD") {
        expect(JSON.parse(text)).toEqual({ error: "method_not_allowed" });
      }
    },
  );

  it.each([`${IDENTITY_PATH}/`, `${IDENTITY_PATH}/extra`, "/api/identityx", "/API/IDENTITY"])(
    "AC-3: GET %s answers 404 without CORS headers or a stack trace",
    async (path) => {
      const response = await fetch(`${origin}${path}`, {
        headers: { Origin: "http://evil.example" },
      });
      const text = await response.text();

      expect(response.status).toBe(404);
      expect(JSON.parse(text)).toEqual({ error: "not_found" });
      expect(corsHeaders(response)).toEqual([]);
      expect(looksLikeStackTrace(text)).toBe(false);
    },
  );

  it("AC-4: a degraded service still answers the same identity", async () => {
    const app = createApp({ degraded: true });
    const appOrigin = await listen(app);
    try {
      const identity = await fetch(`${appOrigin}${IDENTITY_PATH}`);
      expect(identity.status).toBe(200);
      expect(await identity.text()).toBe('{"name":"eminzo-test"}');

      const status = await fetch(`${appOrigin}${STATUS_PATH}`);
      expect(status.status).toBe(200);
      expect(await status.json()).toEqual({ status: "degraded" });
    } finally {
      await close(app);
    }
  });
});
