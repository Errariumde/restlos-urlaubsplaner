// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The sync file of the help's translations, `sync.json` in docs/user/: per translated language and page, the hash of the English
// page that the translation matches (docs/dev/en/reference/help.md, "Translations"). It reads no file.

import { createHash } from "node:crypto";
import type { PageSource } from "./convert.ts";
import { PAGE, USER_DOCS } from "./paths.ts";

const SYNC_FILE = `${USER_DOCS}/sync.json`;

type Sync = Record<string, Record<string, string>>;

/** A sync file that `recordSync` can't record into, since it isn't an object of objects of strings. */
export class SyncFileError extends Error {}

/** The SHA-256 of the text in hex, with CRLF and CR as LF and no leading U+FEFF. */
export function englishHash(text: string): string {
  return createHash("sha256").update(text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), "utf8").digest("hex");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The sync file's hashes, or undefined when it isn't an object of objects of strings. */
function parseSync(json: string): Sync | undefined {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  for (const pages of Object.values(value)) {
    if (!isRecord(pages) || !Object.values(pages).every((hash) => typeof hash === "string")) return undefined;
  }
  return value as Sync;
}

/**
 * One line per translated page whose recorded hash isn't that of its current English page: an error for German, a
 * warning for a further language. A page without its English source is the twin check's.
 */
export function checkSync(pages: readonly PageSource[], syncJson: string): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const sync = parseSync(syncJson);
  if (sync === undefined) {
    return { errors: [`${SYNC_FILE}: a sync file that isn't an object of languages with an object of hashes per page; write it with npm run help:sync.`], warnings };
  }
  // The form the command writes, so that a hand edit doesn't come back reordered in an unrelated diff. CRLF line ends,
  // as a checkout may write them, count as LF.
  if (syncJson.replace(/\r\n/g, "\n") !== written(sync)) {
    errors.push(`${SYNC_FILE}: a sync file in another form than npm run help:sync writes (two-space indent, sorted keys, a final line break); run npm run help:sync -- <language> <page> for a page whose hash is current, which writes the file again in that form.`);
  }
  /** The page's language and its path below the language folder, or undefined outside the pattern (the set check's). */
  const parts = (path: string): [string, string] | undefined => {
    const match = PAGE.exec(path);
    return match === null ? undefined : [match[1]!, `${match[2]!}/${match[3]!}.md`];
  };
  const english = new Map<string, string>();
  for (const page of pages) {
    const [language, path] = parts(page.path) ?? [];
    if (language === "en") english.set(path!, page.text);
  }
  for (const page of pages) {
    const found = parts(page.path);
    if (found === undefined || found[0] === "en") continue;
    const [language, path] = found;
    const source = english.get(path);
    if (source === undefined) continue;
    const recorded = Object.hasOwn(sync, language) && Object.hasOwn(sync[language]!, path) ? sync[language]![path] : undefined;
    if (recorded === englishHash(source)) continue;
    const what = recorded === undefined ? "no recorded hash of its English page" : "a recorded hash of an older English page";
    (language === "de" ? errors : warnings).push(
      `${page.path}:1: ${what}; bring it in line with ${USER_DOCS}/en/${path}, then record the hash with npm run help:sync -- ${language} ${path}.`,
    );
  }
  return { errors, warnings };
}

/** The value as JSON with sorted keys, indented by two spaces. */
function sorted(value: Sync): string {
  const ordered: Sync = {};
  for (const language of Object.keys(value).sort()) {
    const pages: Record<string, string> = {};
    for (const path of Object.keys(value[language]!).sort()) pages[path] = value[language]![path]!;
    ordered[language] = pages;
  }
  return JSON.stringify(ordered, null, 2);
}

/** The sync file's text as `recordSync` writes it. */
function written(value: Sync): string {
  return `${sorted(value)}\n`;
}

/** The sync file with the hash of the English text recorded for the page (`reference/privacy.md`) of the language; a SyncFileError when it can't record. */
export function recordSync(syncJson: string, language: string, page: string, englishText: string): string {
  const sync = parseSync(syncJson);
  if (sync === undefined) throw new SyncFileError(`${SYNC_FILE} isn't an object of languages with an object of hashes per page.`);
  sync[language] = { ...(Object.hasOwn(sync, language) ? sync[language] : {}), [page]: englishHash(englishText) };
  return written(sync);
}
