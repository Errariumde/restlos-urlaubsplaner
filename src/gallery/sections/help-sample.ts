// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A help topic with every block and inline kind of the help tree (src/ui/help/tree.ts), for the gallery's help
// section. Each text is a whole entry of the gallery's catalogs: the inline kinds stand one to a table cell, so no
// sentence is put together from parts.
import type { Block, HelpTopic, Inline } from "../../ui/help/tree.ts";

type Translate = (key: string) => string;

/** JSON as a code block, the same in every language; not the shape of a plan file. */
const CODE = '{\n  "kind": "plan",\n  "days": [{ "date": "2027-06-14", "take": "1/2" }]\n}';

/** The sample topic, its texts in the gallery's language. */
export function helpSample(t: Translate): HelpTopic {
  const text = (value: string): Inline => ({ kind: "text", text: value });
  const paragraph = (value: string): Block => ({ kind: "paragraph", children: [text(value)] });
  /** A row of the table of inline kinds: the kind's name and an example of it. */
  const row = (kind: string, example: Inline): Inline[][] => [[text(kind)], [example]];

  return {
    id: "sample",
    quadrant: "reference",
    title: t("gallery.help.title"),
    body: [
      paragraph(t("gallery.help.intro")),
      { kind: "heading", level: 2, anchor: "inline", children: [text(t("gallery.help.inline"))] },
      {
        kind: "table",
        head: [[text(t("gallery.help.kind"))], [text(t("gallery.help.example"))]],
        rows: [
          row(t("gallery.help.strong"), { kind: "strong", children: [text(t("gallery.help.strongText"))] }),
          row(t("gallery.help.em"), { kind: "em", children: [text(t("gallery.help.emText"))] }),
          row(t("gallery.help.codeSpan"), { kind: "codeSpan", text: "Plan.urlaub.json" }),
          row(t("gallery.help.link"), { kind: "link", topic: "keyboard-shortcuts", anchor: "views", children: [text(t("gallery.help.linkText"))] }),
          row(t("gallery.help.external"), { kind: "external", href: "https://typst.app/docs/", children: [text(t("gallery.help.externalText"))] }),
          row(t("gallery.help.ui"), { kind: "ui", text: t("settings.title") }),
          row(t("gallery.help.key"), { kind: "key", action: "save" }),
        ],
      },
      { kind: "heading", level: 3, children: [text(t("gallery.help.lists"))] },
      {
        kind: "list",
        ordered: true,
        start: 1,
        tight: true,
        items: [[paragraph(t("gallery.help.step1"))], [paragraph(t("gallery.help.step2"))], [paragraph(t("gallery.help.step3"))]],
      },
      {
        kind: "list",
        ordered: false,
        start: 1,
        tight: false,
        items: [[paragraph(t("gallery.help.point1"))], [paragraph(t("gallery.help.point2"))]],
      },
      { kind: "heading", level: 2, anchor: "code", children: [text(t("gallery.help.code"))] },
      { kind: "code", text: CODE, language: "json" },
      { kind: "heading", level: 2, anchor: "shortcuts", children: [text(t("gallery.help.shortcuts"))] },
      { kind: "shortcuts", group: "views" },
    ],
  };
}
