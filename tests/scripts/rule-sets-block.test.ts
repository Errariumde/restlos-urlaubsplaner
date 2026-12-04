// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scriptHashes } from "../../scripts/build/html";
import { BUNDLED_RULE_SETS, RULE_SETS_BLOCK_ID, RULE_SETS_DIR, embedRuleSets, restlos, restlosGallery } from "../../scripts/build/vite-restlos";

const PAGE = `<html><head><meta charset="utf-8"></head><body><div id="app"></div><script type="module">a()</script></body></html>`;

/** The text of the data block, as the page reads it with `textContent`. */
function blockText(html: string): string {
  const match = new RegExp(`<script type="application/json" id="${RULE_SETS_BLOCK_ID}">([\\s\\S]*?)</script>`).exec(html);
  if (!match?.[1]) throw new Error("no data block");
  return match[1];
}

describe("the rule sets data block", () => {
  it("carries the bundled rule sets in their order, compact and unchanged in content", () => {
    const files = BUNDLED_RULE_SETS.map((key) => ({ key, text: readFileSync(`${RULE_SETS_DIR}/${key}.regeln.json`, "utf8") }));
    const html = embedRuleSets(PAGE, files);
    expect(html.indexOf(`id="${RULE_SETS_BLOCK_ID}"`)).toBeLessThan(html.indexOf("</body>"));
    expect(JSON.parse(blockText(html))).toEqual(files.map(({ key, text }) => ({ key, file: JSON.parse(text) as unknown })));
    expect(blockText(html)).not.toContain("\n");
  });

  it("can't end its script element or open a comment", () => {
    const value = { name: "</script><script>alert(1)</script><!-- x", other: "</SCRIPT >" };
    const html = embedRuleSets(PAGE, [{ key: "a", text: JSON.stringify(value) }]);
    const text = blockText(html);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual([{ key: "a", file: value }]);
    // Still exactly two script elements: the module and the data block.
    expect(html.match(/<script\b/g)).toHaveLength(2);
  });

  it("gets no CSP hash, only executable scripts do", () => {
    expect(scriptHashes(embedRuleSets(PAGE, [{ key: "a", text: "{}" }]))).toEqual(scriptHashes(PAGE));
  });

  it("fails on a text that isn't JSON", () => {
    expect(() => embedRuleSets(PAGE, [{ key: "a", text: "{" }])).toThrow(SyntaxError);
  });

  it("is embedded by the app's and the gallery's plugins", () => {
    for (const plugins of [restlos(), restlosGallery()]) expect(plugins.map((plugin) => plugin.name)).toContain("restlos:rule-set-data");
  });
});
