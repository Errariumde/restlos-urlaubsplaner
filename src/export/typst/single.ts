// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The single `.typ` file of the Typst export (docs/dev/en/reference/typst-export.md, "The single file"): the library,
// the template and the data in one file that Typst compiles alone.

import { fileHeader, lfLines, templateHeader, type Header, type SheetKind } from "./header";
import { asciiJson, checkRawJson, wellFormedStrings } from "./json";

/**
 * The data the writers need to know of: its version, its sheet and its images. The data of the templates
 * (`TypstData`, docs/dev/en/reference/typst-data.md) has this shape; the writers import nothing of the page.
 */
export interface TypstFileData {
  readonly api: number;
  readonly sheet: SheetKind;
  readonly images: Readonly<Record<string, { readonly path: string } | { readonly base64: string }>>;
}

export interface TypstTemplate {
  /** The template's id, `overview`, `band` or `tiles` for the built-in ones; it matches `TEMPLATE_ID`. */
  readonly id: string;
  readonly name: string;
  readonly text: string;
}

/**
 * A template's id: a small letter or a digit, then up to 63 small letters, digits and hyphens. It goes into the
 * project's file names and into `plan.typ`'s import string, so it can neither end that string nor make a name that
 * Windows refuses.
 */
export const TEMPLATE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;

/** A template's first line, which the single file drops: there the library is part of the file. */
export const TEMPLATE_IMPORT = '#import "restlos.typ": *';

/** The lines of the single file for images: the decoder of the Base64 in the data, for the library's `rl-image`. */
const IMAGE_LINES = '#import "@preview/based:0.2.0": base64\n#let rl-image = rl-image.with(decode: base64.decode)\n';

const RAW_START = "#let data = json(bytes(```json\n";
const RAW_END = "\n```.text))\n";

/** The template applied to the data, the last line of the single file and of the project's `plan.typ`. */
export const APPLY = "#show: sheet.with(data: data)\n";

const withBreak = (text: string): string => (text.endsWith("\n") ? text : `${text}\n`);

/**
 * The template's header and its text from line 2 on, after checking that its first line is the library's import, that
 * it has a header and that the header names the data's version and sheet, and that its id matches `TEMPLATE_ID`. CRLF
 * counts as LF, and the body has LF line endings. Throws an internal error otherwise.
 */
export function checkedTemplate(template: TypstTemplate, data: TypstFileData): { header: Header; body: string } {
  if (!TEMPLATE_ID.test(template.id)) throw new Error(`The template id ${JSON.stringify(template.id)} isn't a small letter or digit and up to 63 small letters, digits and hyphens`);
  const text = lfLines(template.text);
  const breakAt = text.indexOf("\n");
  if (breakAt < 0 || text.slice(0, breakAt) !== TEMPLATE_IMPORT) throw new Error(`The template ${template.id} doesn't start with ${TEMPLATE_IMPORT}`);
  const header = templateHeader(text);
  if (header === undefined) throw new Error(`The template ${template.id} has no header`);
  if (header.api !== data.api || header.sheet !== data.sheet) throw new Error(`The template ${template.id} is for api ${String(header.api)} and the sheet ${header.sheet}`);
  return { header, body: text.slice(breakAt + 1) };
}

/**
 * The single `.typ` file: the file's header, the library, with `images` the decoder's lines, the template from its
 * second line on, the data as ASCII-only JSON in a raw block, and the template applied. `images` says whether the data
 * holds images, each as `{base64}`. Throws an internal error for a template that doesn't hold, for images that don't
 * match the data's, and for JSON that could close its raw block.
 */
export function singleFile({ library, template, data, images }: { library: string; template: TypstTemplate; data: TypstFileData; images: boolean }): string {
  const { header, body } = checkedTemplate(template, data);
  const entries = Object.values(data.images);
  if (images !== entries.length > 0) throw new Error(images ? "The single file is to hold images, but the data has none" : "The data has images, but the single file is to hold none");
  if (!entries.every((image) => "base64" in image)) throw new Error("An image of the single file is not Base64");
  const json = asciiJson(wellFormedStrings(data));
  checkRawJson(json);
  return `${fileHeader({ ...header, name: template.name })}\n${withBreak(library)}${images ? IMAGE_LINES : ""}${withBreak(body)}${RAW_START}${json}${RAW_END}${APPLY}`;
}
