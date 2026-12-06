import { describe, expect, it } from "vitest";
import { pluralize } from "./plural.ts";

describe("pluralize", () => {
  it("AC-1: one uses the singular form", () => {
    expect(pluralize(1, "repository", "repositories")).toBe("1 repository");
  });

  it("AC-2: zero and many use the plural form", () => {
    expect(pluralize(0, "repository", "repositories")).toBe("0 repositories");
    expect(pluralize(2, "repository", "repositories")).toBe("2 repositories");
  });

  it("AC-3: negative, fractional and non-finite counts throw RangeError", () => {
    for (const count of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => pluralize(count, "a", "b")).toThrow(RangeError);
    }
  });

  it("AC-4: -0 and the safe maximum work; beyond it throws", () => {
    expect(pluralize(-0, "a", "bs")).toBe("0 bs");
    expect(pluralize(Number.MAX_SAFE_INTEGER, "a", "bs")).toBe("9007199254740991 bs");
    expect(() => pluralize(Number.MAX_SAFE_INTEGER + 1, "a", "bs")).toThrow(RangeError);
  });
});
