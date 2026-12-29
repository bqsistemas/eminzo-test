import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { describe, expect, it } from "vitest";

describe("web build", () => {
  it("AC-4 and AC-5: builds the three pages into the root of outDir", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "web-build-"));
    try {
      await build({
        configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
        logLevel: "silent",
        build: { outDir, emptyOutDir: true },
      });
      expect(existsSync(join(outDir, "index.html"))).toBe(true);
      expect(existsSync(join(outDir, "related-repositories.html"))).toBe(true);
      expect(existsSync(join(outDir, "demo-day.html"))).toBe(true);
      const page = readFileSync(join(outDir, "related-repositories.html"), "utf8");
      expect(page).toMatch(/<html[^>]*lang="es"/);
      expect(page).toMatch(/href="(\.\/)?index\.html"|href="\.?\/"/);
      const demo = readFileSync(join(outDir, "demo-day.html"), "utf8");
      expect(demo).toMatch(/<script[^>]*type="module"[^>]*src="[^"]+\.js"/);
      const index = readFileSync(join(outDir, "index.html"), "utf8");
      expect(index).toContain("related-repositories.html");
      expect(index).toContain("demo-day.html");
      // The saved theme is applied by an inline script that must stay ahead of the styles.
      for (const html of [index, page, demo]) {
        const themeScript = html.indexOf('localStorage.getItem("landing-theme")');
        expect(themeScript).toBeGreaterThan(-1);
        expect(themeScript).toBeLessThan(html.indexOf('rel="stylesheet"'));
        expect(html).toMatch(/<script[^>]*type="module"[^>]*src="[^"]+\.js"/);
      }
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});
