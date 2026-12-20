import { describe, expect, it } from "vitest";
import { GREET_PATH, isGreetResponse } from "./greet.ts";

describe("the greet contract", () => {
  it("AC-6: the route is /api/greet", () => {
    expect(GREET_PATH).toBe("/api/greet");
  });
});

describe("isGreetResponse", () => {
  it.each([{ greeting: "Hola, Jhon" }, { greeting: "Hola, José" }])("AC-6: accepts %j", (value) => {
    expect(isGreetResponse(value)).toBe(true);
  });

  it.each([
    {},
    { greeting: 1 },
    { greeting: null },
    { greeting: true },
    { message: "Hola, Jhon" },
    Object.create({ greeting: "Hola, Jhon" }),
    null,
    ["Hola, Jhon"],
    "Hola, Jhon",
    undefined,
  ])("AC-6: rejects %j", (value) => {
    expect(isGreetResponse(value)).toBe(false);
  });
});
