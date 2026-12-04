// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Escapes and folding of a calendar file's text (docs/dev/en/reference/calendar-file.md, "Text safety"); the safe
// text it shares with the Typst export is in ../text.ts.

import { utf8Length } from "../../engine/file/limits";

const MAX_OCTETS = 75;

/** A TEXT value of RFC 5545. */
export function escapeText(text: string): string {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
}

/** Folds a content line into lines of at most 75 octets, never inside a code point. Without the line's own CRLF. */
export function foldLine(line: string): string {
  let out = "";
  let octets = 0;
  for (const char of line) {
    const length = utf8Length(char);
    if (octets + length > MAX_OCTETS) {
      out += "\r\n ";
      octets = 1;
    }
    out += char;
    octets += length;
  }
  return out;
}
