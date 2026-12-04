// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Developer command: records in docs/user/sync.json, for a translated language, the hash of each named English page
// that its translation matches (docs/dev/en/reference/help.md, "Translations"). Run it only after someone has checked
// the translation against the current English page.
// Usage: npm run help:sync -- <language> <page>…, a page as its path below the language folder (reference/privacy.md).
/* global console, process, URL */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGE_FOLDER, PAGE, USER_DOCS } from "./build/help/paths.ts";
import { HelpSourceError, readHelpInput } from "./build/help/sources.ts";
import { recordSync, SyncFileError } from "./build/help/sync.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const SYNC_FILE = `${USER_DOCS}/sync.json`;

/** Prints the one-line error and stops. */
function fail(line) {
  console.error(line);
  process.exit(1);
}

const [language, ...pages] = process.argv.slice(2);
if (language === undefined || pages.length === 0) fail("Usage: npm run help:sync -- <language> <page>…, such as npm run help:sync -- de reference/privacy.md.");
if (!LANGUAGE_FOLDER.test(language) || language === "en") fail(`${language}: not a translated language; name the folder of the translation under ${USER_DOCS}/, such as de.`);

let input;
try {
  input = await readHelpInput(root);
} catch (error) {
  if (!(error instanceof HelpSourceError)) throw error;
  // The command writes the sync file, so an empty one is a way out that the other commands can't offer.
  fail(error.path === SYNC_FILE ? `${SYNC_FILE}: a file that can't be read; restore it from git, or write it as {}.` : error.message);
}
const texts = new Map(input.pages.map((page) => [page.path, page.text]));

const refused = [];
for (const page of pages) {
  const missing = ["en", language].map((folder) => `${USER_DOCS}/${folder}/${page}`).filter((path) => !texts.has(path));
  if (!PAGE.test(`${USER_DOCS}/en/${page}`)) refused.push(`${page}: not a page below the language folder; name it as its path there, such as reference/privacy.md.`);
  else if (missing.length > 0) refused.push(`${page}: no file at ${missing.join(" and ")}; name a page that exists in both languages.`);
}
if (refused.length > 0) fail(`${refused.join("\n")}\nNothing recorded.`);

let sync = input.syncJson;
for (const page of pages) {
  try {
    sync = recordSync(sync, language, page, texts.get(`${USER_DOCS}/en/${page}`));
  } catch (error) {
    if (!(error instanceof SyncFileError)) throw error;
    fail(`${SYNC_FILE}: a sync file that isn't an object of languages with an object of hashes per page; fix its JSON, or write it as {} and record the hashes again.`);
  }
}
writeFileSync(join(root, SYNC_FILE), sync);
for (const page of pages) console.log(`${SYNC_FILE}: recorded the English hash of ${page} for ${language}.`);
