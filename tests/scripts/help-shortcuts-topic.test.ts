// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { buildHelp } from "../../scripts/build/help/build.ts";
import { readHelpInput } from "../../scripts/build/help/sources.ts";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../../src/ui/state/shortcut-table.ts";
import type { Block, HelpTopic, Inline } from "../../src/ui/help/tree.ts";

/** The topic `keyboard-shortcuts` of both app languages, from the pages in docs/user/. */
async function topics(): Promise<[string, HelpTopic][]> {
  const { data, errors } = buildHelp(await readHelpInput("."));
  expect(errors).toEqual([]);
  return ["en", "de"].map((language) => {
    const topic = data[language]?.topics["keyboard-shortcuts"];
    expect(topic, language).toBeDefined();
    return [language, topic!];
  });
}

/** The actions of the `key` nodes in a list of inlines, in order. */
function keysOfInlines(inlines: readonly Inline[]): string[] {
  return inlines.flatMap((inline) => {
    if (inline.kind === "key") return [inline.action];
    return "children" in inline ? keysOfInlines(inline.children) : [];
  });
}

/** The actions of the `key` nodes in a list of blocks, in order. */
function keysOfBlocks(blocks: readonly Block[]): string[] {
  return blocks.flatMap((block) => {
    switch (block.kind) {
      case "heading":
      case "paragraph":
        return keysOfInlines(block.children);
      case "list":
        return block.items.flatMap((item) => keysOfBlocks(item));
      case "table":
        return [...block.head, ...block.rows.flat()].flatMap((cell) => keysOfInlines(cell));
      default:
        return [];
    }
  });
}

describe("the topic keyboard-shortcuts", () => {
  it("names exactly the single-key shortcuts in the switch's section", async () => {
    const single = SHORTCUTS.filter((entry) => entry.single).map((entry) => entry.action);
    for (const [language, topic] of await topics()) {
      const start = topic.body.findIndex((block) => block.kind === "heading" && block.anchor === "single-key");
      expect(start, language).toBeGreaterThanOrEqual(0);
      const after = topic.body.findIndex((block, index) => index > start && block.kind === "heading");
      const section = topic.body.slice(start + 1, after === -1 ? undefined : after);
      expect(keysOfBlocks(section), language).toEqual(single);
    }
  });

  it("shows every group", async () => {
    for (const [language, topic] of await topics()) {
      const groups = topic.body.flatMap((block) => (block.kind === "shortcuts" ? [block.group] : []));
      expect(groups, language).toEqual([...SHORTCUT_GROUPS]);
    }
  });
});
