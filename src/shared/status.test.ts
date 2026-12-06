import { describe, expect, it } from "vitest";
import { isStatusResponse } from "./status.ts";

describe("isStatusResponse", () => {
  it.each([{ status: "ok" }, { status: "degraded" }])("AC-1: accepts %j", (value) => {
    expect(isStatusResponse(value)).toBe(true);
  });

  it.each([
    { status: "Degraded" },
    { status: "DEGRADED" },
    { status: " degraded" },
    { status: "degraded " },
    { status: true },
    { status: 1 },
    { state: "ok" },
    Object.create({ status: "ok" }),
    null,
    ["degraded"],
    "degraded",
    undefined,
  ])("AC-1: rejects %j", (value) => {
    expect(isStatusResponse(value)).toBe(false);
  });
});
