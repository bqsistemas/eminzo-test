import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { describe, expect, it } from "vitest";

describe("web build", () => {
  it("AC-4: builds both pages into the root of outDir", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "web-build-"));
    try {
      await build({
        configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
        logLevel: "silent",
        build: { outDir, emptyOutDir: true },
      });
      expect(existsSync(join(outDir, "index.html"))).toBe(true);
      expect(existsSync(join(outDir, "related-repositories.html"))).toBe(true);
      const page = readFileSync(join(outDir, "related-repositories.html"), "utf8");
      expect(page).toMatch(/<html[^>]*lang="es"/);
      expect(page).toMatch(/href="(\.\/)?index\.html"|href="\.?\/"/);
      const index = readFileSync(join(outDir, "index.html"), "utf8");
      expect(index).toContain("related-repositories.html");
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
