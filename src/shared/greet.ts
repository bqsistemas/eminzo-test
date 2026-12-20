// The greet contract. The service implements it; no client consumes it yet.
// It must not import Node or DOM APIs: both type checks compile this file.

/** The path of the greet query; the name travels in the `name` query parameter. */
export const GREET_PATH = "/api/greet";

/** The body of a successful `GET GREET_PATH?name=<name>`: `Hola, <name>`. */
export type GreetResponse = { greeting: string };

/** Runtime guard for an untrusted body, kept in line with `GreetResponse`. */
export function isGreetResponse(value: unknown): value is GreetResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  if (!Object.hasOwn(value, "greeting")) return false;
  return "greeting" in value && typeof value.greeting === "string";
}
