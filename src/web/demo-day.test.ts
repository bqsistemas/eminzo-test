// @vitest-environment happy-dom
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatToday, renderDemoDay } from "./demo-day.ts";

const here = dirname(fileURLToPath(import.meta.url));
const indexHtml = readFileSync(join(here, "index.html"), "utf8");
const pageHtml = readFileSync(join(here, "demo-day.html"), "utf8");

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("demo day", () => {
  it("AC-1: the sidebar has a Demo Day entry with lang es to an existing demo-day.html", () => {
    const nav = parse(indexHtml).querySelector("nav.sidebar");
    const links = [...(nav?.querySelectorAll("a") ?? [])].filter(
      (a) => a.textContent?.trim() === "Demo Day",
    );
    expect(links).toHaveLength(1);
    const a = links[0] as Element;
    const href = a.getAttribute("href") ?? "";
    expect(href).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/)/i);
    expect(new URL(href, "http://host/index.html").pathname).toBe("/demo-day.html");
    expect(a.getAttribute("lang")).toBe("es");
    expect(a.closest("li")?.closest(".sidebar-group")).not.toBeNull();
    expect(existsSync(join(here, "demo-day.html"))).toBe(true);
  });

  it("AC-2: the page is Spanish, shares styles, has no sidebar, links back and loads its module", () => {
    // The module script is read as text: happy-dom would try to fetch it while parsing.
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    expect(pageHtml).toMatch(/<script type="module" src="\.\/demo-day\.ts"><\/script>/);
    expect(doc.documentElement.getAttribute("lang")).toBe("es");
    const sheet = doc.querySelector('link[rel="stylesheet"]');
    expect(new URL(sheet?.getAttribute("href") ?? "", "http://host/demo-day.html").pathname).toBe(
      "/styles.css",
    );
    expect(doc.querySelector("nav.sidebar")).toBeNull();
    const back = [...doc.querySelectorAll("a")].filter(
      (a) =>
        new URL(a.getAttribute("href") ?? "", "http://host/demo-day.html").pathname ===
        "/index.html",
    );
    expect(back).toHaveLength(1);
    expect(doc.querySelector("#demo-day-date")?.textContent).toBe("");
    expect(doc.querySelector("noscript")).not.toBeNull();
  });

  it("AC-3: formatToday and renderDemoDay show the injected local date in Spanish", () => {
    const now = new Date(2026, 11, 10, 9, 30);
    const text = formatToday(now);
    expect(text).toContain("10");
    expect(text).toContain("diciembre");
    expect(text).toContain("2026");
    const el = document.createElement("p");
    renderDemoDay(el, now);
    expect(el.textContent).toBe(text);
  });

  it("AC-4: the text is written as text, never through innerHTML, and creates no child", () => {
    const el = document.createElement("p");
    el.innerHTML = "<b>previo</b>";
    Object.defineProperty(el, "innerHTML", {
      set() {
        throw new Error("innerHTML must not be used");
      },
    });
    const now = new Date(2026, 11, 10);
    renderDemoDay(el, now);
    expect(el.children).toHaveLength(0);
    expect(el.textContent).toBe(formatToday(now));
    // Characters that would be HTML stay literal when written with textContent.
    const hostile = document.createElement("p");
    hostile.textContent = "<img src=x onerror=alert(1)>";
    expect(hostile.children).toHaveLength(0);
    expect(hostile.textContent).toBe("<img src=x onerror=alert(1)>");
  });
  it("AC-1: there is one non-empty metaphor paragraph of one or two sentences", () => {
    const found = parse(pageHtml).querySelectorAll("#eminzo-metaphor");
    expect(found).toHaveLength(1);
    const p = found[0] as Element;
    expect(p.tagName).toBe("P");
    const text = p.textContent?.trim() ?? "";
    expect(text).not.toBe("");
    const sentences = text.split(/[.!?]+(?:\s+|$)/).filter((x) => x.trim() !== "");
    expect(sentences.length).toBeGreaterThanOrEqual(1);
    expect(sentences.length).toBeLessThanOrEqual(2);
  });

  it("AC-2: the metaphor comes after the date and before the back link", () => {
    const doc = parse(pageHtml);
    const date = doc.querySelector("#demo-day-date") as Element;
    const metaphor = doc.querySelector("#eminzo-metaphor") as Element;
    const back = doc.querySelector("a") as Element;
    const after = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(date.compareDocumentPosition(metaphor) & after).toBeTruthy();
    expect(metaphor.compareDocumentPosition(back) & after).toBeTruthy();
  });

  it("AC-3: the metaphor has no links or child elements, the date is empty, one link to index.html", () => {
    const doc = parse(pageHtml);
    const metaphor = doc.querySelector("#eminzo-metaphor") as Element;
    expect(metaphor.children).toHaveLength(0);
    expect(metaphor.querySelector("a")).toBeNull();
    expect(doc.querySelector("#demo-day-date")?.textContent).toBe("");
    const links = [...doc.querySelectorAll("a")];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("./index.html");
  });

  it("AC-4: rendering the date leaves the metaphor intact and writes only to the date", () => {
    document.body.innerHTML = "";
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    document.body.append(...doc.body.childNodes);
    const metaphor = document.querySelector("#eminzo-metaphor") as Element;
    const before = metaphor.textContent;
    const date = document.querySelector("#demo-day-date") as HTMLElement;
    const now = new Date(2026, 11, 10);
    renderDemoDay(date, now);
    expect(date.textContent).toBe(formatToday(now));
    expect(metaphor.textContent).toBe(before);
    expect(metaphor.textContent).not.toBe("");
  });
});

describe("demo day pipeline metaphor", () => {
  const stages = ["intake", "spec", "build", "gate", "revisión", "aprobación", "merge"];

  it("AC-5: #eminzo-pipeline-metaphor exists once, is a p.panel-intro and is not empty", () => {
    const found = parse(pageHtml).querySelectorAll("#eminzo-pipeline-metaphor");
    expect(found).toHaveLength(1);
    const p = found[0] as Element;
    expect(p.tagName).toBe("P");
    expect(p.classList.contains("panel-intro")).toBe(true);
    expect(p.textContent?.trim()).not.toBe("");
  });

  it("AC-6: the pipeline metaphor comes after #eminzo-metaphor and before the back link", () => {
    const doc = parse(pageHtml);
    const metaphor = doc.querySelector("#eminzo-metaphor") as Element;
    const pipeline = doc.querySelector("#eminzo-pipeline-metaphor") as Element;
    const back = doc.querySelector("a") as Element;
    const after = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(metaphor.compareDocumentPosition(pipeline) & after).toBeTruthy();
    expect(pipeline.compareDocumentPosition(back) & after).toBeTruthy();
  });

  it("AC-7: the pipeline metaphor has no children or links, one link to index.html remains", () => {
    const doc = parse(pageHtml);
    const pipeline = doc.querySelector("#eminzo-pipeline-metaphor") as Element;
    expect(pipeline.children).toHaveLength(0);
    expect(pipeline.querySelector("a")).toBeNull();
    const links = [...doc.querySelectorAll("a")];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("./index.html");
  });

  it("AC-8: the text names the seven stages in order", () => {
    const text = (
      parse(pageHtml).querySelector("#eminzo-pipeline-metaphor")?.textContent ?? ""
    ).toLowerCase();
    let from = 0;
    for (const stage of stages) {
      const at = text.indexOf(stage, from);
      expect(at, stage).toBeGreaterThanOrEqual(0);
      from = at + stage.length;
    }
  });

  it("AC-9: renderDemoDay leaves the pipeline metaphor unchanged and not empty", () => {
    document.body.innerHTML = "";
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    document.body.append(...doc.body.childNodes);
    const pipeline = document.querySelector("#eminzo-pipeline-metaphor") as Element;
    const before = pipeline.textContent;
    renderDemoDay(document.querySelector("#demo-day-date") as HTMLElement, new Date(2026, 11, 10));
    expect(pipeline.textContent).toBe(before);
    expect(pipeline.textContent?.trim()).not.toBe("");
  });
});

describe("demo day agents metaphor", () => {
  const roles = ["intake", "spec writer", "builder", "reviewers", "approver"];

  it("AC-1: #eminzo-agents-metaphor exists once, is a p.panel-intro and is not empty", () => {
    const found = parse(pageHtml).querySelectorAll("#eminzo-agents-metaphor");
    expect(found).toHaveLength(1);
    const p = found[0] as Element;
    expect(p.tagName).toBe("P");
    expect(p.classList.contains("panel-intro")).toBe(true);
    expect(p.textContent?.trim()).not.toBe("");
  });

  it("AC-2: the agents metaphor comes after the pipeline metaphor and before the back link", () => {
    const doc = parse(pageHtml);
    const pipeline = doc.querySelector("#eminzo-pipeline-metaphor") as Element;
    const agents = doc.querySelector("#eminzo-agents-metaphor") as Element;
    const back = doc.querySelector("a") as Element;
    const after = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(pipeline.compareDocumentPosition(agents) & after).toBeTruthy();
    expect(agents.compareDocumentPosition(back) & after).toBeTruthy();
  });

  it("AC-3: the agents metaphor has no children or links, one link to index.html remains", () => {
    const doc = parse(pageHtml);
    const agents = doc.querySelector("#eminzo-agents-metaphor") as Element;
    expect(agents.children).toHaveLength(0);
    expect(agents.querySelector("a")).toBeNull();
    const links = [...doc.querySelectorAll("a")];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("href")).toBe("./index.html");
  });

  it("AC-4: the text names the agent roles in order", () => {
    const text = (
      parse(pageHtml).querySelector("#eminzo-agents-metaphor")?.textContent ?? ""
    ).toLowerCase();
    let from = 0;
    for (const role of roles) {
      const at = text.indexOf(role, from);
      expect(at, role).toBeGreaterThanOrEqual(0);
      from = at + role.length;
    }
  });

  it("AC-5: renderDemoDay leaves the agents metaphor unchanged and not empty", () => {
    document.body.innerHTML = "";
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    document.body.append(...doc.body.childNodes);
    const agents = document.querySelector("#eminzo-agents-metaphor") as Element;
    const before = agents.textContent;
    renderDemoDay(document.querySelector("#demo-day-date") as HTMLElement, new Date(2026, 11, 10));
    expect(agents.textContent).toBe(before);
    expect(agents.textContent?.trim()).not.toBe("");
  });
});

const ptIds = ["eminzo-metaphor-pt", "eminzo-pipeline-metaphor-pt", "eminzo-agents-metaphor-pt"];

const frIds = ["eminzo-metaphor-fr", "eminzo-pipeline-metaphor-fr", "eminzo-agents-metaphor-fr"];

describe("demo day French metaphors", () => {
  const stagesFr = ["intake", "spec", "build", "gate", "revue", "approbation", "merge"];
  const rolesFr = ["intake", "spec writer", "builder", "reviewers", "approver"];

  function inOrderFr(text: string, words: string[]): void {
    let from = 0;
    for (const w of words) {
      const i = text.indexOf(w, from);
      expect(i, w).toBeGreaterThanOrEqual(0);
      from = i + w.length;
    }
  }

  it("AC-1: each Portuguese metaphor is followed by one non-empty p.panel-intro[lang=fr]", () => {
    const doc = parse(pageHtml);
    ["eminzo-metaphor", "eminzo-pipeline-metaphor", "eminzo-agents-metaphor"].forEach((base, i) => {
      const fr = frIds[i] as string;
      const found = doc.querySelectorAll(`#${fr}`);
      expect(found, fr).toHaveLength(1);
      const p = found[0] as Element;
      expect(p.matches('p.panel-intro.metaphor[lang="fr"]')).toBe(true);
      expect(p.textContent?.trim()).not.toBe("");
      expect(p.children).toHaveLength(0);
      expect(doc.querySelector(`#${base}-pt`)?.nextElementSibling).toBe(p);
    });
  });

  it("AC-1: the French label closes the selector and stages and roles come in order", () => {
    const doc = parse(pageHtml);
    const labels = [...doc.querySelectorAll("#metaphor-language label")];
    const last = labels[labels.length - 1] as Element;
    expect(last.getAttribute("for")).toBe("metaphor-lang-fr");
    expect(last.getAttribute("lang")).toBe("fr");
    const text = (id: string) => (doc.querySelector(`#${id}`)?.textContent ?? "").toLowerCase();
    inOrderFr(text("eminzo-pipeline-metaphor-fr"), stagesFr);
    inOrderFr(text("eminzo-agents-metaphor-fr"), rolesFr);
  });
});

describe("demo day Portuguese metaphors and language selector", () => {
  const stagesPt = ["intake", "spec", "build", "gate", "revisão", "aprovação", "merge"];
  const rolesPt = ["intake", "spec writer", "builder", "reviewers", "approver"];

  function inOrderPt(text: string, words: string[]): void {
    let from = 0;
    for (const w of words) {
      const i = text.indexOf(w, from);
      expect(i, w).toBeGreaterThanOrEqual(0);
      from = i + w.length;
    }
  }

  it("AC-1: each English metaphor is followed by one non-empty p.panel-intro[lang=pt]", () => {
    const doc = parse(pageHtml);
    expect(doc.documentElement.getAttribute("lang")).toBe("es");
    ["eminzo-metaphor", "eminzo-pipeline-metaphor", "eminzo-agents-metaphor"].forEach((es, i) => {
      const pt = ptIds[i] as string;
      const found = doc.querySelectorAll(`#${pt}`);
      expect(found, pt).toHaveLength(1);
      const p = found[0] as Element;
      expect(p.matches('p.panel-intro[lang="pt"]')).toBe(true);
      expect(p.textContent?.trim()).not.toBe("");
      expect(p.children).toHaveLength(0);
      expect(doc.querySelector(`#${es}-en`)?.nextElementSibling).toBe(p);
      expect(doc.querySelector(`#${es}`)?.getAttribute("lang")).toBeNull();
    });
  });

  it("AC-1: the Portuguese pipeline names the stages and the agents the roles, in order", () => {
    const doc = parse(pageHtml);
    const text = (id: string) => (doc.querySelector(`#${id}`)?.textContent ?? "").toLowerCase();
    inOrderPt(text("eminzo-pipeline-metaphor-pt"), stagesPt);
    inOrderPt(text("eminzo-agents-metaphor-pt"), rolesPt);
  });

  it("AC-2: a fieldset with legend and three named radios sits between the date and the metaphors", () => {
    const doc = parse(pageHtml);
    const fs = doc.querySelector("fieldset#metaphor-language") as Element;
    expect(fs).not.toBeNull();
    expect(fs.querySelector("legend")?.textContent?.trim()).not.toBe("");
    expect(fs.previousElementSibling?.matches("noscript")).toBe(true);
    expect(fs.nextElementSibling?.id).toBe("eminzo-metaphor");
    const radios = [...fs.querySelectorAll("input")];
    expect(radios.map((r) => r.id)).toEqual([
      "metaphor-lang-es",
      "metaphor-lang-en",
      "metaphor-lang-pt",
      "metaphor-lang-fr",
    ]);
    for (const r of radios) {
      expect(r.getAttribute("type")).toBe("radio");
      expect(r.getAttribute("name")).toBe("metaphor-lang");
      expect(r.getAttribute("autocomplete")).toBe("off");
      expect(fs.querySelector(`label[for="${r.id}"]`)).not.toBeNull();
    }
    expect(radios.filter((r) => r.hasAttribute("checked")).map((r) => r.id)).toEqual([
      "metaphor-lang-es",
    ]);
    expect(doc.querySelectorAll("a")).toHaveLength(1);
    expect(doc.querySelectorAll("script")).toHaveLength(1);
    const dateIdx = pageHtml.indexOf('id="demo-day-date"');
    expect(dateIdx).toBeLessThan(pageHtml.indexOf('id="metaphor-language"'));
  });
});

describe("demo day English metaphors", () => {
  const pairs = [
    ["eminzo-metaphor", "eminzo-metaphor-en"],
    ["eminzo-pipeline-metaphor", "eminzo-pipeline-metaphor-en"],
    ["eminzo-agents-metaphor", "eminzo-agents-metaphor-en"],
  ] as const;
  const stagesEn = ["intake", "spec", "build", "gate", "review", "approval", "merge"];
  const rolesEn = ["intake", "spec writer", "builder", "reviewers", "approver"];

  function inOrder(text: string, words: string[]): void {
    let from = 0;
    for (const w of words) {
      const m = new RegExp(`\\b${w}\\b`).exec(text.slice(from));
      expect(m, w).not.toBeNull();
      from += (m as RegExpExecArray).index + w.length;
    }
  }

  it("AC-1: each Spanish metaphor is followed by one non-empty p.panel-intro[lang=en] and the page stays es", () => {
    const doc = parse(pageHtml);
    expect(doc.documentElement.getAttribute("lang")).toBe("es");
    for (const [es, en] of pairs) {
      const found = doc.querySelectorAll(`#${en}`);
      expect(found, en).toHaveLength(1);
      const p = found[0] as Element;
      expect(p.matches('p.panel-intro[lang="en"]')).toBe(true);
      expect(p.textContent?.trim()).not.toBe("");
      expect(p.children).toHaveLength(0);
      expect(p.querySelector("a")).toBeNull();
      expect(doc.querySelector(`#${es}`)?.nextElementSibling).toBe(p);
      expect(doc.querySelector(`#${es}`)?.getAttribute("lang")).toBeNull();
    }
  });

  it("AC-2: the English pipeline names the seven stages and the agents the roles, in order", () => {
    const doc = parse(pageHtml);
    const text = (id: string) => (doc.querySelector(`#${id}`)?.textContent ?? "").toLowerCase();
    inOrder(text("eminzo-pipeline-metaphor-en"), stagesEn);
    inOrder(text("eminzo-agents-metaphor-en"), rolesEn);
  });

  it("AC-2: renderDemoDay leaves all twelve metaphors and the selector unchanged and writes only the date", () => {
    document.body.innerHTML = "";
    const doc = parse(pageHtml.replace(/<script[\s\S]*?<\/script>/, ""));
    document.body.append(...doc.body.childNodes);
    const ids = [...pairs.flat(), ...ptIds, ...frIds, "metaphor-language"];
    const before = ids.map((id) => document.querySelector(`#${id}`)?.outerHTML);
    const html = document.body.innerHTML;
    const date = document.querySelector("#demo-day-date") as HTMLElement;
    const now = new Date(2026, 11, 10);
    renderDemoDay(date, now);
    expect(ids.map((id) => document.querySelector(`#${id}`)?.outerHTML)).toEqual(before);
    expect(date.textContent).toBe(formatToday(now));
    date.textContent = "";
    expect(document.body.innerHTML).toBe(html);
  });
});
