// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The part of markdown-it that the help converter uses; @types/markdown-it is not among the approved packages
// (docs/dev/en/reference/dependencies.md).
declare module "markdown-it" {
  export interface Token {
    type: string;
    tag: string;
    attrs: [string, string][] | null;
    /** The block's source lines, `[begin, end)`, counted from 0; null on inline tokens. */
    map: [number, number] | null;
    nesting: -1 | 0 | 1;
    children: Token[] | null;
    content: string;
    markup: string;
    info: string;
    hidden: boolean;
    attrGet(name: string): string | null;
  }
  export default class MarkdownIt {
    constructor(preset?: "default" | "commonmark" | "zero", options?: { html?: boolean; linkify?: boolean; typographer?: boolean });
    parse(src: string, env: object): Token[];
  }
}
