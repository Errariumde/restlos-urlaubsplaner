// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Foreign text made safe for the files restlos writes: the calendar file, the Typst data and the file names
// (docs/dev/en/reference/calendar-file.md, "Text safety"; docs/dev/en/reference/typst-export.md, "Text safety").
// It imports nothing.

/** The most code points of a safe text. */
export const MAX_CODE_POINTS = 100;

/** `text` with U+FFFD for each lone surrogate, which a file's UTF-8 can't hold. */
export const wellFormed = (text: string): string => text.replace(/\p{Cs}/gu, "\ufffd");

/**
 * Foreign text made safe to show: lone surrogates become U+FFFD, control and bidirectional control characters go,
 * each run of line breaks and tabs becomes one space; trimmed, at most 100 code points.
 */
export function safeText(text: string): string {
  const clean = wellFormed(text)
    .replace(/[^\P{Cc}\t\n\v\f\r\u0085]|\p{Bidi_Control}/gu, "")
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]+/gu, " ")
    .trim();
  return [...clean].slice(0, MAX_CODE_POINTS).join("").trimEnd();
}
