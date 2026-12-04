// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { buildHelp, type HelpInput } from "../../scripts/build/help/build.ts";
import type { PageSource } from "../../scripts/build/help/convert.ts";
import { recordSync } from "../../scripts/build/help/sync.ts";
import { TYPST_SCHEMA } from "../../src/ui/print/typst/schema.ts";

/** A page at `docs/user/<language>/<quadrant>/<topic>.md`, given as `<language>/<quadrant>/<topic>`. */
function page(at: string, ...lines: string[]): PageSource {
  return { path: `docs/user/${at}.md`, text: `${lines.join("\n")}\n` };
}

/** The input of a set of pages, with the German hashes recorded and the order of the English topics. */
function input(pages: readonly PageSource[], help?: unknown): HelpInput {
  let syncJson = "{}\n";
  for (const { path } of pages) {
    const [, , language, ...rest] = path.split("/");
    if (language === "en") continue;
    const english = pages.find((other) => other.path === `docs/user/en/${rest.join("/")}`);
    if (english !== undefined) syncJson = recordSync(syncJson, language!, rest.join("/"), english.text);
  }
  const ids = pages.filter(({ path }) => path.startsWith("docs/user/en/")).map(({ path }) => /([^/]+)\.md$/.exec(path)![1]!);
  return {
    pages,
    helpJson: JSON.stringify(help ?? { order: [...new Set(ids)], aliases: {} }),
    syncJson,
    catalogs: { en: {}, de: {} },
    actions: new Set(),
    groups: new Set(),
    typst: TYPST_SCHEMA,
  };
}

/** An English page and its German twin with the same lines but the title. */
function twins(at: string, ...lines: string[]): PageSource[] {
  return [page(`en/${at}`, "# Title", "", ...lines), page(`de/${at}`, "# Titel", "", ...lines)];
}

describe("buildHelp", () => {
  it("builds the data of both app languages", () => {
    const pages = [...twins("reference/x", "Text."), ...twins("howto/y", "See [x](x).")];
    const result = buildHelp(input(pages, { order: ["y", "x"], aliases: { old: "x" } }));
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(Object.keys(result.data).sort()).toEqual(["de", "en"]);
    expect(result.data.en?.topics.x?.title).toBe("Title");
    expect(result.data.de?.topics.x?.title).toBe("Titel");
    expect(result.data.de?.topics.y?.quadrant).toBe("howto");
    for (const data of Object.values(result.data)) {
      expect(data.order).toEqual(["y", "x"]);
      expect(data.aliases).toEqual({ old: "x" });
    }
  });

  it("reports the errors of the pages", () => {
    const result = buildHelp(input([...twins("reference/x", "Text."), page("en/reference/y", "# Y", "", "<div>x</div>"), page("de/reference/y", "# Y")]));
    expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/en\/reference\/y\.md:3: raw HTML/)]);
  });

  it("fails a missing twin either way", () => {
    const pages = [...twins("reference/x", "Text."), page("en/reference/only-en", "# Only"), page("de/howto/nur-de", "# Nur")];
    const result = buildHelp(input(pages, { order: ["x", "only-en"], aliases: {} }));
    expect(result.errors).toEqual([
      expect.stringMatching(/^docs\/user\/en\/reference\/only-en\.md:1: .*docs\/user\/de\/reference\/only-en\.md/),
      expect.stringMatching(/^docs\/user\/de\/howto\/nur-de\.md:1: .*docs\/user\/en\/howto\/nur-de\.md/),
    ]);
  });

  it("fails a topic ID used twice across quadrants", () => {
    const result = buildHelp(input([...twins("howto/x", "Text."), ...twins("reference/x", "Text.")]));
    expect(result.errors).toEqual([
      expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:1: .*docs\/user\/en\/howto\/x\.md/),
      expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:1: .*docs\/user\/de\/howto\/x\.md/),
    ]);
  });

  it("fails links and anchors that don't resolve in the same language", () => {
    const missing = buildHelp(input([...twins("reference/x", "See [y](y), [x](x#nope) and [here](#gone).")]));
    expect(missing.errors).toEqual([
      expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:3: .*"y"/),
      expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:3: .*"nope"/),
      expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:3: .*"gone"/),
      expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:3: .*"y"/),
      expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:3: .*"nope"/),
      expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:3: .*"gone"/),
    ]);
    // The anchor exists only in the English twin: the German link fails, and so does the twin check.
    const pages = [
      ...twins("reference/x", "See [y](y#a)."),
      page("en/reference/y", "# Y", "", "## Part {#a}"),
      page("de/reference/y", "# Y", "", "## Teil"),
    ];
    expect(buildHelp(input(pages)).errors).toEqual([
      expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:3: .*"a"/),
      expect.stringMatching(/^docs\/user\/de\/reference\/y\.md:3: .*headings/),
    ]);
  });

  it("compares the twins' headings, anchors, topic links and placeholders", () => {
    const pair = (en: string, de: string) =>
      buildHelp({
        ...input([page("en/reference/x", "# X", "", "## A {#a}", "", "## B {#b}", "", en), page("de/reference/x", "# X", "", "## A {#a}", "", "## B {#b}", "", de)]),
        catalogs: { en: { "a.label": "New", "b.label": "Open" }, de: { "a.label": "Neu", "b.label": "Öffnen" } },
      }).errors;
    // The count leaves out the title, so the third heading is the third after it.
    expect(pair("### C", "## C")).toEqual([
      "docs/user/de/reference/x.md:7: headings that differ from the English page's at heading 3: ## here, ### in docs/user/en/reference/x.md; give the translation the English page's headings, with their levels and anchors, in the same order.",
    ]);
    expect(pair("### C {#c}", "### C {#d}")).toEqual([expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:7: .*headings/)]);
    expect(pair("See [a](#a) and [b](#b).", "See [b](#b) and [a](#a).")).toEqual([expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:7: .*topic links/)]);
    expect(pair("Press {ui:a.label}.", "Press it.")).toEqual([expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:1: .*placeholders/)]);
    expect(pair("Text.\n\nPress {ui:a.label}, then {ui:a.label}.", "Text.\n\nPress {ui:a.label},\nthen {ui:b.label}.")).toEqual([
      "docs/user/de/reference/x.md:10: placeholders that differ from the English page's at placeholder 2: ui:b.label here, ui:a.label in docs/user/en/reference/x.md; use the English page's placeholders, in the same order.",
    ]);
    expect(pair("See [a](#a), press {ui:a.label}.", "Siehe [a](#a) und drücke {ui:a.label}.")).toEqual([]);
  });

  it("checks the order and the aliases", () => {
    const pages = [...twins("reference/x", "Text."), ...twins("reference/y", "Text.")];
    const errors = (help: unknown) => buildHelp(input(pages, help)).errors;
    const at = /^docs\/user\/help\.json: /;
    expect(errors({ order: ["x", "y"], aliases: { old: "x", older: "y" } })).toEqual([]);
    expect(errors({ order: ["x"], aliases: {} })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y", "z"], aliases: {} })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y", "x"], aliases: {} })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y"], aliases: { old: "z" } })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y"], aliases: { x: "y" } })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y"], aliases: { older: "old", old: "x" } })).toEqual([expect.stringMatching(at)]);
    expect(errors({ order: ["x", "y"], aliases: { x: "y", old: "x" } })).toEqual([expect.stringMatching(/"x" that is a current topic/)]);
    for (const help of [[], { order: "x", aliases: {} }, { order: ["x", "y"] }, { order: ["x", 1], aliases: {} }, { order: ["x", "y"], aliases: { a: 1 } }]) {
      expect(errors(help)).toEqual([expect.stringMatching(at)]);
    }
    expect(buildHelp({ ...input(pages), helpJson: "{" }).errors).toEqual([expect.stringMatching(at)]);
  });

  it("reports the sync errors", () => {
    const result = buildHelp({ ...input(twins("reference/x", "Text.")), syncJson: "{}\n" });
    expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:1: .*npm run help:sync -- de reference\/x\.md/)]);
  });

  it("warns for a further language and gives it no data", () => {
    const pages = [
      ...twins("reference/x", "Text."),
      ...twins("reference/y", "Text."),
      page("fr/reference/x", "# Titre", "", "<div>x</div>"),
      page("fr/howto/z", "# Z"),
    ];
    const result = buildHelp(input(pages));
    expect(result.errors).toEqual([]);
    expect(Object.keys(result.data).sort()).toEqual(["de", "en"]);
    expect(result.warnings).toEqual([
      expect.stringMatching(/^docs\/user\/fr\/reference\/x\.md:3: raw HTML/),
      expect.stringMatching(/^docs\/user\/en\/reference\/y\.md:1: .*docs\/user\/fr\/reference\/y\.md/),
      expect.stringMatching(/^docs\/user\/fr\/howto\/z\.md:1: .*docs\/user\/en\/howto\/z\.md/),
    ]);
  });
});
