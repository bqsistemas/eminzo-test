import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LOOPBACK_HOST } from "../src/server/port.ts";
import { SERVICE_VERSION } from "../src/shared/version.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith(".test.ts") ? [] : [path];
  });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, LOOPBACK_HOST, () => {
      const address = s.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      s.close(() => resolve(port));
    });
  });
}

describe("service version", () => {
  it("AC-1: one shared constant, imported by the panel and the service, never by src/server from the panel", () => {
    expect(SERVICE_VERSION).toBe("1.0.0");
    const files = sources(src).map((path) => [relative(root, path), readFileSync(path, "utf8")]);
    const rel = (p: string) => files.filter(([name]) => name?.startsWith(p));
    const shared = "src/shared/version.ts";
    const declares = files.filter(([, text]) => /SERVICE_VERSION\s*=/.test(text ?? ""));
    expect(declares.map(([name]) => name)).toEqual([shared]);
    for (const [name, text] of files) {
      if (name !== shared) expect(text, name).not.toContain(SERVICE_VERSION);
    }
    const imports = (p: string) =>
      rel(p).some(([, text]) => /from\s+"(?:\.\.\/)+shared\/version\.ts"/.test(text ?? ""));
    expect(imports("src/web/")).toBe(true);
    expect(imports("src/server/")).toBe(true);
    for (const [name, text] of rel("src/web/")) {
      expect(text, name).not.toMatch(/(?:from|import)\s*\(?\s*["'][^"']*server\//);
    }
  });

  it("AC-4: the service logs the version at startup, answers only ok and stops on SIGTERM", async () => {
    const port = await freePort();
    const child = spawn(process.execPath, ["src/server/main.ts"], {
      cwd: root,
      env: { ...process.env, SERVICE_PORT: String(port), SERVICE_DEGRADED: "" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const exited = new Promise<number | null>((resolve) => child.once("exit", resolve));
    const timer = setTimeout(() => child.kill("SIGKILL"), 15_000);
    try {
      const line = await new Promise<string>((resolve, reject) => {
        let out = "";
        child.stdout.on("data", (chunk) => {
          out += String(chunk);
          if (out.includes("\n")) resolve(out);
        });
        child.once("exit", () => reject(new Error(`service exited early: ${out}`)));
      });
      expect(line).toContain(`listening on http://${LOOPBACK_HOST}:${port}`);
      expect(line).toContain(SERVICE_VERSION);
      const res = await fetch(`http://${LOOPBACK_HOST}:${port}/api/status`);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('{"status":"ok"}');
    } finally {
      child.kill("SIGTERM");
      const code = await exited;
      clearTimeout(timer);
      expect(code).toBe(0);
    }
  }, 30_000);
});
