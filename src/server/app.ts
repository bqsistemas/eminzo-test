import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { GREET_PATH, type GreetResponse } from "../shared/greet.ts";
import { STATUS_PATH, type StatusResponse } from "../shared/status.ts";

type ErrorResponse = {
  error: "not_found" | "method_not_allowed" | "missing_name" | "internal_error";
};

// Sent on every response. No CORS headers: the panel reaches the service through the Vite proxy,
// on the same origin, so no other origin is ever allowed to read these responses.
const BASE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export type AppOptions = { degraded?: boolean };

/** True only for the exact string "1"; anything else leaves the service in normal mode. */
export function readDegraded(env: Readonly<Record<string, string | undefined>>): boolean {
  return env.SERVICE_DEGRADED === "1";
}

/**
 * The HTTP service, not listening yet: the caller picks the host and port. The mode is fixed
 * here; no request can change it.
 */
export function createApp(options: AppOptions = {}): Server {
  const body: StatusResponse =
    options.degraded === true ? { status: "degraded" } : { status: "ok" };
  return createServer((request, response) => {
    try {
      route(request, response, body);
    } catch {
      // Never leak the error (message or stack) to the client.
      if (response.headersSent) {
        response.destroy();
      } else {
        send(response, 500, { error: "internal_error" });
      }
    }
  });
}

function route(request: IncomingMessage, response: ServerResponse, body: StatusResponse): void {
  switch (pathOf(request.url)) {
    case STATUS_PATH:
      if (allowOnlyGet(request, response)) send(response, 200, body);
      return;
    case GREET_PATH:
      if (allowOnlyGet(request, response)) greet(request, response);
      return;
    default:
      send(response, 404, { error: "not_found" });
  }
}

/** Answers 405 with `Allow: GET` and returns false unless the request is a GET. */
function allowOnlyGet(request: IncomingMessage, response: ServerResponse): boolean {
  if (request.method === "GET") return true;
  response.setHeader("Allow", "GET");
  send(response, 405, { error: "method_not_allowed" });
  return false;
}

/** `Hola, <name>` for the first `name` parameter, trimmed; 400 when it is missing or blank. */
function greet(request: IncomingMessage, response: ServerResponse): void {
  const name = new URLSearchParams(queryOf(request.url)).get("name")?.trim() ?? "";
  if (name === "") {
    send(response, 400, { error: "missing_name" });
    return;
  }
  send(response, 200, { greeting: `Hola, ${name}` });
}

/** The request target without its query string; matched exactly, never normalised. */
function pathOf(url: string | undefined): string {
  const target = url ?? "";
  const query = target.indexOf("?");
  return query === -1 ? target : target.slice(0, query);
}

/** The raw query string after the first `?`, or "" when there is none. */
function queryOf(url: string | undefined): string {
  const target = url ?? "";
  const query = target.indexOf("?");
  return query === -1 ? "" : target.slice(query + 1);
}

function send(
  response: ServerResponse,
  status: number,
  body: StatusResponse | GreetResponse | ErrorResponse,
): void {
  const json = JSON.stringify(body);
  response.writeHead(status, { ...BASE_HEADERS, "Content-Length": Buffer.byteLength(json) });
  response.end(json);
}
