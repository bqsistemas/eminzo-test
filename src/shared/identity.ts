// The identity contract shared by the service and any client. The service implements it.
// It must not import Node or DOM APIs: both type checks compile this file.

/** The path of the identity query. */
export const IDENTITY_PATH = "/api/identity";

/** The service name, the only place it is written. */
export const SERVICE_NAME = "eminzo-test";

/** The body of a successful `GET IDENTITY_PATH`. */
export type IdentityResponse = { name: string };
