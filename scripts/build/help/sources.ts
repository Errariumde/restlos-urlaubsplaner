// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Reads the help's sources from the repository for buildHelp: the pages, help.json, sync.json and the catalogs of the
// app languages (docs/dev/en/reference/help.md, "Sources"). The commands and the build read them through it.

import { readFile, readdir } from "node:fs/promises";
import { TYPST_SCHEMA } from "../../../src/ui/print/typst/schema.ts";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../../../src/ui/state/shortcut-table.ts";
import type { PageSource } from "./convert.ts";
import { APP_LANGUAGES, type HelpInput } from "./build.ts";
import { USER_DOCS } from "./paths.ts";

/** A source that can't be read; the message is one line, `<path>: <what is wrong>; <what to do>.` */
export class HelpSourceError extends Error {
  /** The file or folder, by path from the root. */
  readonly path: string;

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.path = path;
  }
}

/** The text of the file at `path` from the root, or a HelpSourceError. */
async function read(root: string, path: string): Promise<string> {
  try {
    return await readFile(`${root}/${path}`, "utf8");
  } catch {
    throw new HelpSourceError(path, "a file that can't be read; restore it from git, or check that it is a readable file.");
  }
}

/**
 * The regular files below the folder at `root`/`folder`, by path from the root. It skips a name that starts with `.`
 * (an editor's lock or backup file, or a hidden folder) and anything that is neither a regular file nor a folder,
 * such as a symbolic link.
 */
async function listFiles(root: string, folder: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(`${root}/${folder}`, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (entry.isDirectory()) files.push(...(await listFiles(root, `${folder}/${entry.name}`)));
    else if (entry.isFile()) files.push(`${folder}/${entry.name}`);
  }
  return files;
}

/** Every `.md` file under `docs/user/` of the repository at `root`, sorted. A page outside the pattern is read too: the set check fails it. */
async function readPages(root: string): Promise<PageSource[]> {
  let paths: string[];
  try {
    paths = await listFiles(root, USER_DOCS);
  } catch {
    throw new HelpSourceError(`${USER_DOCS}/`, "a folder that can't be read; restore it from git.");
  }
  const pages = paths.filter((path) => path.endsWith(".md")).sort();
  return Promise.all(pages.map(async (path) => ({ path, text: await read(root, path) })));
}

/** The catalog of an app language, `src/ui/i18n/<language>.json`. */
async function readCatalog(root: string, language: string): Promise<[string, Record<string, string>]> {
  const path = `src/ui/i18n/${language}.json`;
  const text = await read(root, path);
  try {
    return [language, JSON.parse(text) as Record<string, string>];
  } catch {
    throw new HelpSourceError(path, "a catalog that isn't valid JSON; fix its JSON.");
  }
}

/**
 * The help's inputs from the repository at `root`, with the actions and groups of the shortcut table and the schema
 * of the Typst data. A source that can't be read is a HelpSourceError.
 */
export async function readHelpInput(root: string): Promise<HelpInput> {
  const [pages, helpJson, syncJson, catalogs] = await Promise.all([
    readPages(root),
    read(root, `${USER_DOCS}/help.json`),
    read(root, `${USER_DOCS}/sync.json`),
    Promise.all(APP_LANGUAGES.map((language) => readCatalog(root, language))),
  ]);
  return {
    pages,
    helpJson,
    syncJson,
    catalogs: Object.fromEntries(catalogs),
    actions: new Set(SHORTCUTS.map((entry) => entry.action)),
    groups: new Set(SHORTCUT_GROUPS),
    typst: TYPST_SCHEMA,
  };
}
