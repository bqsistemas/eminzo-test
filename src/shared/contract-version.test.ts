import { describe, expect, it } from "vitest";
import {
  CONTRACT_VERSION,
  CONTRACT_VERSION_PATH,
  isContractVersionResponse,
} from "./contract-version.ts";

describe("contract version", () => {
  it("CV-6: the path is /api/contract-version and the version is 1.0", () => {
    expect(CONTRACT_VERSION_PATH).toBe("/api/contract-version");
    expect(CONTRACT_VERSION).toBe("1.0");
  });

  it("CV-6: accepts exactly { version: '1.0' }", () => {
    expect(isContractVersionResponse({ version: "1.0" })).toBe(true);
    expect(isContractVersionResponse(JSON.parse('{"version":"1.0"}'))).toBe(true);
  });

  it.each([
    null,
    undefined,
    ["1.0"],
    "1.0",
    1,
    {},
    { version: "2.0" },
    { version: "1.0 " },
    { version: "1" },
    { version: 1 },
    { Version: "1.0" },
    Object.create({ version: "1.0" }),
  ])("CV-6: rejects %j", (value) => {
    expect(isContractVersionResponse(value)).toBe(false);
  });
});
