// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The files of the Typst project (docs/dev/en/reference/typst-export.md, "The project zip"): the main file, the
// template, the library, the data, the images and the README, for `zipStore`.

import { wellFormed } from "../text";
import { wellFormedStrings } from "./json";
import { APPLY, checkedTemplate, type TypstFileData, type TypstTemplate } from "./single";
import type { ZipFile } from "./zip";

/** The README, in the page's language. */
export interface Readme {
  readonly name: "LIESMICH.txt" | "README.txt";
  readonly text: string;
}

/** The UTF-8 bytes of `text`, with U+FFFD for each lone surrogate, as `TextEncoder` writes them. */
export function utf8(text: string): Uint8Array {
  const bytes: number[] = [];
  for (const char of wellFormed(text)) {
    const point = char.codePointAt(0)!;
    if (point < 0x80) bytes.push(point);
    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
    else if (point < 0x10000) bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    else bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
  }
  return Uint8Array.from(bytes);
}

/**
 * The files of the project zip, in their order: `plan.typ`, `template-{id}.typ`, `restlos.typ`, `data.json`, each
 * image as `images/{key}` by key, and the README with CRLF line endings. The data's `images` name the images' files.
 * Throws an internal error for a template that doesn't hold, as `singleFile` does.
 */
export function projectFiles({
  library,
  template,
  data,
  images,
  readme,
}: {
  library: string;
  template: TypstTemplate;
  data: TypstFileData;
  images: Readonly<Record<string, Uint8Array>>;
  readme: Readme;
}): ZipFile[] {
  checkedTemplate(template, data);
  const keys = Object.keys(images).sort();
  const templateName = `template-${template.id}.typ`;
  const plan = `#import "restlos.typ": *\n#import "${templateName}": sheet\n#let data = json("data.json")\n${APPLY}`;
  const withPaths = { ...data, images: Object.fromEntries(keys.map((key) => [key, { path: `images/${key}` }])) };
  return [
    { name: "plan.typ", bytes: utf8(plan) },
    { name: templateName, bytes: utf8(template.text) },
    { name: "restlos.typ", bytes: utf8(library) },
    { name: "data.json", bytes: utf8(`${JSON.stringify(wellFormedStrings(withPaths), null, 2)}\n`) },
    ...keys.map((key) => ({ name: `images/${key}`, bytes: images[key]! })),
    { name: readme.name, bytes: utf8(readme.text.replace(/\r?\n/gu, "\r\n")) },
  ];
}
