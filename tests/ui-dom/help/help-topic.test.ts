// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { beforeAll, describe, expect, it } from "vitest";
import { render } from "svelte/server";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import { registerCatalog, type Locale } from "../../../src/ui/i18n/i18n.svelte.ts";
import HelpTopic from "../../../src/ui/help/HelpTopic.svelte";
import type { Block, HelpTopic as Topic, Inline } from "../../../src/ui/help/tree.ts";

const text = (value: string): Inline => ({ kind: "text", text: value });

function topic(body: Block[]): Topic {
  return { id: "privacy", quadrant: "reference", title: "Privacy", body };
}

function html(body: Block[], locale: Locale = "en", mac = false): string {
  return render(HelpTopic, { props: { topic: topic(body), locale, mac, onfollow: () => undefined } }).body;
}

/** The markup without Svelte's hydration comments and the classes of its scoped styles. */
function clean(markup: string): string {
  return markup
    .replace(/<!--[^]*?-->/g, "")
    .replace(/ class="svelte-[a-z0-9]+"/g, "")
    .replace(/ svelte-[a-z0-9]+"/g, '"');
}

beforeAll(() => {
  registerCatalog("de", de);
  registerCatalog("en", en);
});

describe("HelpTopic", () => {
  it("renders every node kind", () => {
    const out = clean(
      html([
        { kind: "heading", level: 2, children: [text("Section")] },
        { kind: "heading", level: 3, anchor: "plan", children: [text("Sub")] },
        { kind: "paragraph", children: [{ kind: "strong", children: [text("bold")] }, { kind: "em", children: [text("it")] }, { kind: "codeSpan", text: "x" }] },
        { kind: "list", ordered: true, start: 3, tight: true, items: [[{ kind: "paragraph", children: [text("tight item")] }]] },
        { kind: "list", ordered: false, start: 1, tight: false, items: [[{ kind: "paragraph", children: [text("loose item")] }]] },
        { kind: "table", head: [[text("A")], [text("B")]], rows: [[[text("1")], [text("2")]]] },
        { kind: "code", text: "let x = 1;", language: "js" },
      ]),
    );
    expect(out).toMatch(/<h2 tabindex="-1" data-help-title="">Privacy<\/h2>/);
    expect(out).toContain("<h3>Section</h3>");
    expect(out).toMatch(/<h4 data-anchor="plan" tabindex="-1">Sub<\/h4>/);
    expect(out).toContain("<p><strong>bold</strong><em>it</em><code>x</code></p>");
    expect(out).toMatch(/<ol start="3"><li>tight item<\/li><\/ol>/);
    expect(out).toMatch(/<ul><li><p>loose item<\/p><\/li><\/ul>/);
    expect(out).toMatch(/<div class="scroll" role="group" aria-label="Table"><table><thead><tr><th scope="col">A<\/th><th scope="col">B<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td>2<\/td><\/tr><\/tbody><\/table><\/div>/);
    expect(out).toMatch(/<div class="scroll" role="group" aria-label="Code"><pre><code>let x = 1;<\/code><\/pre><\/div>/);
    expect(clean(html([{ kind: "table", head: [[text("A")]], rows: [] }], "de"))).toContain('aria-label="Tabelle"');
  });

  it("renders links", () => {
    const body: Block[] = [
      {
        kind: "paragraph",
        children: [
          { kind: "link", topic: "privacy", children: [text("first")] },
          { kind: "external", href: "https://example.org/", children: [text("site")] },
          { kind: "link", topic: "privacy", anchor: "plan", children: [text("second")] },
        ],
      },
    ];
    const out = clean(html(body));
    expect(out).toContain('<a href="#privacy" data-help-link="0">first</a>');
    expect(out).toContain('<a href="#privacy" data-help-link="1">second</a>');
    expect(out).toContain('<a href="https://example.org/" target="_blank" rel="noopener noreferrer">site <span>(web page, opens a new tab)</span></a>');
    expect(clean(html(body, "de"))).toContain("site <span>(Webseite, öffnet einen neuen Tab)</span></a>");
  });

  it("numbers the links in lists and tables in document order", () => {
    const link = (label: string): Inline => ({ kind: "link", topic: "privacy", children: [text(label)] });
    const out = clean(
      html([
        { kind: "paragraph", children: [link("a")] },
        { kind: "list", ordered: false, start: 1, tight: true, items: [[{ kind: "paragraph", children: [link("b")] }]] },
        { kind: "table", head: [[link("c")]], rows: [[[link("d")]]] },
        { kind: "paragraph", children: [link("e")] },
      ]),
    );
    const links = [...out.matchAll(/data-help-link="(-?\d+)">([a-e])</g)].map((match) => [match[2], match[1]]);
    expect(links).toEqual([
      ["a", "0"],
      ["b", "1"],
      ["c", "2"],
      ["d", "3"],
      ["e", "4"],
    ]);
  });

  it("leaves the start out of a list that starts at 1", () => {
    const out = clean(html([{ kind: "list", ordered: true, start: 1, tight: true, items: [[{ kind: "paragraph", children: [text("one")] }]] }]));
    expect(out).toContain("<ol><li>one</li></ol>");
  });

  it("renders labels and keys per language and platform", () => {
    const body: Block[] = [{ kind: "paragraph", children: [{ kind: "ui", text: "Neuer Plan" }] }];
    expect(clean(html(body, "de"))).toContain("<p>„Neuer Plan“</p>");
    expect(clean(html([{ kind: "paragraph", children: [{ kind: "ui", text: "New plan" }] }]))).toContain("<p>“New plan”</p>");
    const key: Block[] = [{ kind: "paragraph", children: [{ kind: "key", action: "undo" }] }];
    expect(clean(html(key, "de"))).toContain("<kbd><kbd>Strg</kbd>+<kbd>Z</kbd></kbd>");
    expect(clean(html(key, "en"))).toContain("<kbd><kbd>Ctrl</kbd>+<kbd>Z</kbd></kbd>");
    expect(clean(html(key, "en", true))).toContain("<kbd><kbd>Cmd</kbd>+<kbd>Z</kbd></kbd>");
  });

  it("renders a group's shortcuts", () => {
    const out = clean(html([{ kind: "shortcuts", group: "views" }]));
    expect(out).toContain('<th scope="col">Key</th><th scope="col">Action</th>');
    const rows = [...out.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((match) => [match[1], match[2]]);
    expect(rows).toEqual([
      ["<kbd><kbd>V</kbd></kbd>", en["shortcut.view"]],
      ["<kbd><kbd>W</kbd></kbd>", en["shortcut.align"]],
      ["<kbd><kbd>K</kbd></kbd>", en["shortcut.weeks"]],
    ]);
    const redo = clean(html([{ kind: "shortcuts", group: "calendar" }], "de"));
    expect(redo).toContain("<kbd><kbd>Strg</kbd>+<kbd>Y</kbd></kbd>, <kbd><kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>Z</kbd></kbd>");
    expect(clean(html([{ kind: "shortcuts", group: "views" }], "de"))).toContain('<th scope="col">Taste</th><th scope="col">Aktion</th>');
  });

  it("escapes text", () => {
    const out = html([{ kind: "paragraph", children: [text("<script>")] }]);
    expect(out).toContain("&lt;script>");
    expect(out).not.toContain("<script>");
  });
});
