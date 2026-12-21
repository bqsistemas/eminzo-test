// The contract-version contract shared by the service and any consumer. The service implements it.
// It must not import Node or DOM APIs: both type checks compile this file.

/** The path of the contract version query. */
export const CONTRACT_VERSION_PATH = "/api/contract-version";

/** The version of the service contract, fixed in this module. */
export const CONTRACT_VERSION = "1.0";

/** The body of a successful `GET CONTRACT_VERSION_PATH`. */
export type ContractVersionResponse = { version: typeof CONTRACT_VERSION };

/** Runtime guard for an untrusted body, kept in line with `ContractVersionResponse`. */
export function isContractVersionResponse(value: unknown): value is ContractVersionResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  if (!Object.hasOwn(value, "version")) return false;
  return "version" in value && value.version === CONTRACT_VERSION;
}
