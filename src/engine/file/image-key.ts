// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** The longest key. */
const MAX_KEY = 100;
/** Windows device names, which no file may have as its base name, in any case. */
const DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/** `text` cut to `length` characters, without the dots at its end. */
const cut = (text: string, length: number): string => text.slice(0, length).replace(/\.+$/, "");

/**
 * The key of a template image named `name` (docs/dev/en/reference/file-format.md, "Templates"): what a template
 * names in `rl-image(data, key)` and the file name under `images/` in the project zip. Letters lose their marks,
 * every other character outside `A-Za-z0-9._-` becomes `_`, runs of `_` become one, and leading dots, `_` and `-`
 * go. The result has at most 100 characters and ends in no dot, which Windows strips; a Windows device name as the
 * base name gets a leading `_`, and nothing left becomes `image`. The key of a key is the key itself. Keys keep
 * their case; two images clash when their keys are equal ignoring case, since a zip unpacked on Windows or macOS
 * would put both in one file.
 */
export function imageKey(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._-]+/, "");
  const key = cut(plain, MAX_KEY);
  if (key === "") return "image";
  const base = key.split(".", 1)[0] ?? "";
  return DEVICE.test(base) ? `_${cut(key, MAX_KEY - 1)}` : key;
}
