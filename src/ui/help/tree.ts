// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help tree: the closed set of nodes that the build makes from the help pages and the page renders
// (docs/dev/en/reference/help.md).

export type Quadrant = "tutorials" | "howto" | "reference" | "explanation";

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong"; children: Inline[] }
  | { kind: "em"; children: Inline[] }
  | { kind: "codeSpan"; text: string }
  /** A link to a help topic, with an optional anchor in it. */
  | { kind: "link"; topic: string; anchor?: string; children: Inline[] }
  /** A link to an allowlisted `https:` URL. */
  | { kind: "external"; href: string; children: Inline[] }
  /** A UI label, resolved from the page language's catalog. */
  | { kind: "ui"; text: string }
  /** The key of a shortcut action. */
  | { kind: "key"; action: string };

export type Block =
  | { kind: "heading"; level: 2 | 3; anchor?: string; children: Inline[] }
  | { kind: "paragraph"; children: Inline[] }
  | { kind: "list"; ordered: boolean; start: number; tight: boolean; items: Block[][] }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][] }
  | { kind: "code"; text: string; language?: string }
  /** The overview of one group of keyboard shortcuts. */
  | { kind: "shortcuts"; group: string };

export interface HelpTopic {
  id: string;
  quadrant: Quadrant;
  title: string;
  body: Block[];
}

export interface HelpData {
  topics: Record<string, HelpTopic>;
  order: string[];
  aliases: Record<string, string>;
}
