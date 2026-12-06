import { describe, expect, it } from "vitest";
import { formatDuration } from "./duration.ts";

describe("formatDuration", () => {
  it("AC-1: values under 1000 ms are shown as whole ms", () => {
    expect(formatDuration(0)).toBe("0 ms");
    expect(formatDuration(999)).toBe("999 ms");
    expect(formatDuration(0.4)).toBe("0 ms");
  });

  it("AC-2: values from 1000 ms to under 60 s use seconds with at most one decimal", () => {
    expect(formatDuration(1500)).toBe("1.5 s");
    expect(formatDuration(2000)).toBe("2 s");
    expect(formatDuration(1500.7)).toBe("1.5 s");
  });

  it("AC-3: values from 60 s use minutes and whole seconds", () => {
    expect(formatDuration(61000)).toBe("1 min 1 s");
    expect(formatDuration(60000)).toBe("1 min 0 s");
    expect(formatDuration(3600000)).toBe("60 min 0 s");
  });

  it("AC-4: values just under a limit never show the limit", () => {
    expect(formatDuration(999.6)).toBe("1 s");
    expect(formatDuration(59999)).toBe("1 min 0 s");
  });

  it("AC-5: negative and non-finite values throw RangeError", () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => formatDuration(bad)).toThrow(RangeError);
    }
  });
});
