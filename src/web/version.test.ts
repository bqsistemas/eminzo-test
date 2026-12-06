// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { SERVICE_VERSION } from "../shared/version.ts";
import { renderStatus, type StatusView } from "./status.ts";
import { renderVersion } from "./version.ts";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const VIEWS: StatusView[] = ["loading", "working", "degraded", "unavailable"];

function versionEl(): HTMLElement {
  const el = document.querySelector<HTMLElement>("#service-version");
  if (el === null) throw new Error("no #service-version");
  return el;
}

describe("service version", () => {
  beforeEach(() => {
    document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? "";
  });

  it("AC-2: #service-version is the next sibling of #service-status and shows the version", () => {
    renderVersion(versionEl());
    expect(document.querySelectorAll("#service-version")).toHaveLength(1);
    const el = document.querySelector("main.panel > #service-version");
    expect(el).not.toBeNull();
    expect(document.querySelector("#service-status")?.nextElementSibling).toBe(el);
    expect(el?.textContent).toBe(`Service version: ${SERVICE_VERSION}`);
    expect(el?.children).toHaveLength(0);
    for (const name of ["role", "aria-live", "aria-atomic", "aria-busy", "data-state"]) {
      expect(el?.hasAttribute(name)).toBe(false);
    }
  });

  it("AC-2: rendering any status view does not change #service-version", () => {
    renderVersion(versionEl());
    const before = versionEl().outerHTML;
    const status = document.querySelector<HTMLElement>("#service-status");
    if (status === null) throw new Error("no #service-status");
    for (const view of VIEWS) {
      renderStatus(status, view);
      expect(versionEl().outerHTML).toBe(before);
      expect(status.textContent).not.toContain(SERVICE_VERSION);
    }
  });
});
