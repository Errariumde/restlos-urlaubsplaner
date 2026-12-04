// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The header comments of the Typst export (docs/dev/en/reference/typst-export.md): a template's, which names its
// sheet, and a downloaded file's.

/** The data interface's version. */
export const TYPST_API = 1;

/** The sheets a template is for; the same ids as the print view's sheets. */
export type SheetKind = "overview" | "band" | "tiles";

export interface Header {
  /** The data interface's version the template reads. */
  readonly api: number;
  /** The lowest Typst version, such as "0.14". */
  readonly typst: string;
  readonly sheet: SheetKind;
  readonly name: string;
}

/** A character a header's name may not hold. */
const UNSAFE = /[^\p{L}\p{Nd} ._-]/gu;

/** `name` in NFC with only letters, decimal digits, space, `.`, `_` and `-` kept: a name that fits in a header line. */
export const safeTemplateName = (name: string): string => name.normalize("NFC").replace(UNSAFE, "");

/** A template's header line: `// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview`. */
const TEMPLATE_HEADER = /^\/\/ restlos-template: api=([1-9]\d*) typst=(\d+\.\d+(?:\.\d+)?) sheet=(overview|band|tiles) name=(.+)$/u;

/** `text` with each CRLF as LF, as the writers read a template's lines. */
export const lfLines = (text: string): string => text.replaceAll("\r\n", "\n");

/**
 * The header line on a template's second line as it stands, whatever its name holds; undefined when there is none or
 * when it is malformed. CRLF counts as LF.
 */
export function templateHeaderLine(text: string): Header | undefined {
  const line = lfLines(text).split("\n")[1];
  const match = line === undefined ? null : TEMPLATE_HEADER.exec(line);
  if (match === null) return undefined;
  const [, api, typst, sheet, name] = match as unknown as [string, string, string, SheetKind, string];
  return { api: Number(api), typst, sheet, name };
}

/**
 * The header on a template's second line, its first being the import of the library; undefined when there is none,
 * when it is malformed, or when its name is empty or holds a character `safeTemplateName` drops. CRLF counts as LF.
 */
export function templateHeader(text: string): Header | undefined {
  const header = templateHeaderLine(text);
  return header === undefined || safeTemplateName(header.name) !== header.name ? undefined : header;
}

/** A downloaded file's header line, `// restlos-file: api=1 typst=0.14 sheet=overview name=…`, with the name made safe. */
export function fileHeader(input: Header): string {
  return `// restlos-file: api=${String(input.api)} typst=${input.typst} sheet=${input.sheet} name=${safeTemplateName(input.name)}`;
}
