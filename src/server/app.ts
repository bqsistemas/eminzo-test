import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  CONTRACT_VERSION,
  CONTRACT_VERSION_PATH,
  type ContractVersionResponse,
} from "../shared/contract-version.ts";
import { STATUS_PATH, type StatusResponse } from "../shared/status.ts";

type ErrorResponse = { error: "not_found" | "method_not_allowed" | "internal_error" };
type OkResponse = StatusResponse | ContractVersionResponse;

/** Each known path and the body its GET answers, matched exactly. */
type Routes = ReadonlyMap<string, OkResponse>;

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
  const status: StatusResponse =
    options.degraded === true ? { status: "degraded" } : { status: "ok" };
  const version: ContractVersionResponse = { version: CONTRACT_VERSION };
  const routes: Routes = new Map<string, OkResponse>([
    [STATUS_PATH, status],
    [CONTRACT_VERSION_PATH, version],
  ]);
  return createServer((request, response) => {
    try {
      route(request, response, routes);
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

function route(request: IncomingMessage, response: ServerResponse, routes: Routes): void {
  const body = routes.get(pathOf(request.url));
  if (body === undefined) {
    send(response, 404, { error: "not_found" });
    return;
  }
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    send(response, 405, { error: "method_not_allowed" });
    return;
  }
  send(response, 200, body);
}

/** The request target without its query string; matched exactly, never normalised. */
function pathOf(url: string | undefined): string {
  const target = url ?? "";
  const query = target.indexOf("?");
  return query === -1 ? target : target.slice(0, query);
}

function send(response: ServerResponse, status: number, body: OkResponse | ErrorResponse): void {
  const json = JSON.stringify(body);
  response.writeHead(status, { ...BASE_HEADERS, "Content-Length": Buffer.byteLength(json) });
  response.end(json);
}
