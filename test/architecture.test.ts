import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const serverDir = join(repoRoot, "src", "server");
const webDir = join(repoRoot, "src", "web");

const SPECIFIER_PATTERNS = [
  /\b(?:import|export)\s[^"'`;]*?\bfrom\s*["']([^"']+)["']/g,
  /\bimport\s*["']([^"']+)["']/g,
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
];

/**
 * Import specifiers in `source` (static `import` / `export ... from`, side-effect imports and
 * dynamic `import("...")`) that resolve into `src/server/`, as written in the source.
 * `fromFile` is the absolute path of the file the source belongs to.
 */
function serverImports(source: string, fromFile: string): string[] {
  const hits: string[] = [];
  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1] ?? "";
      if (!specifier.startsWith(".")) continue;
      const target = resolve(dirname(fromFile), specifier);
      if (target === serverDir || target.startsWith(`${serverDir}/`)) hits.push(specifier);
    }
  }
  return hits;
}

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsFiles(path);
    return entry.name.endsWith(".ts") ? [path] : [];
  });
}

const fromWeb = join(webDir, "status.ts");

describe("serverImports", () => {
  it("catches a static import of the service", () => {
    const source = 'import { createApp } from "../server/app.ts";';

    expect(serverImports(source, fromWeb)).toEqual(["../server/app.ts"]);
  });

  it("catches a type-only import and a re-export from the service", () => {
    const source = [
      'import type { Server } from "../server/app.ts";',
      'export { readPort } from "../server/port.ts";',
    ].join("\n");

    expect(serverImports(source, fromWeb)).toEqual(["../server/app.ts", "../server/port.ts"]);
  });

  it("catches a multi-line import and a side-effect import of the service", () => {
    const source =
      'import {\n  createApp,\n} from "../server/app.ts";\nimport "../server/main.ts";';

    expect(serverImports(source, fromWeb)).toEqual(["../server/app.ts", "../server/main.ts"]);
  });

  it("catches a dynamic import of the service", () => {
    const source = 'const app = await import("../server/app.ts");';

    expect(serverImports(source, fromWeb)).toEqual(["../server/app.ts"]);
  });

  it("catches an import from a nested panel folder", () => {
    const source = 'import { createApp } from "../../server/app.ts";';

    expect(serverImports(source, join(webDir, "deep", "x.ts"))).toEqual(["../../server/app.ts"]);
  });

  it("accepts an import of the shared contract", () => {
    const source = 'import { isStatusResponse } from "../shared/status.ts";';

    expect(serverImports(source, fromWeb)).toEqual([]);
  });

  it("accepts a package import whose name contains server", () => {
    const source = 'import { x } from "server";\nimport y from "node:http";';

    expect(serverImports(source, fromWeb)).toEqual([]);
  });
});

describe("ADR-0001: the panel never imports the service", () => {
  it("no file under src/web/, tests included, imports from src/server/", () => {
    const violations = tsFiles(webDir).flatMap((file) =>
      serverImports(readFileSync(file, "utf8"), file).map(
        (specifier) => `${relative(repoRoot, file)} imports "${specifier}"`,
      ),
    );

    expect(
      violations,
      `The panel (src/web/) must not import the service (src/server/). Share code through src/shared/ instead (ADR-0001):\n${violations.join("\n")}`,
    ).toEqual([]);
  });
});
