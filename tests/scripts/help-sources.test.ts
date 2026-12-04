// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildHelp } from "../../scripts/build/help/build.ts";
import { HelpSourceError, readHelpInput } from "../../scripts/build/help/sources.ts";
import { recordSync } from "../../scripts/build/help/sync.ts";

// The header of a help page, which REUSE must not read as this file's own.
// REUSE-IgnoreStart
const SPDX = "<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-4.0\n-->\n";
// REUSE-IgnoreEnd

/** A path below docs/user/, from the root. */
const user = (path: string) => `docs/user/${path}`;

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A repository in a new temporary folder with the given files, by path from its root, and the real catalogs. */
function repository(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "restlos-help-"));
  folders.push(root);
  for (const language of ["de", "en"]) {
    files[`src/ui/i18n/${language}.json`] = readFileSync(`src/ui/i18n/${language}.json`, "utf8");
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

describe("readHelpInput", () => {
  it("reads the real help sources without errors", async () => {
    const input = await readHelpInput(".");
    expect(input.pages.map((page) => page.path)).toContain(user("de/reference/privacy.md"));
    const result = buildHelp(input);
    expect(result.errors).toEqual([]);
    expect(result.data.en!.topics.privacy!.quadrant).toBe("reference");
    expect(result.data.de!.topics.privacy!.title).toBe("Datenschutz");
  });

  it("skips dot files and what isn't a regular file, and the set check fails a page outside the pattern", async () => {
    const en = `${SPDX}\n# Title\n\nText.\n`;
    const root = repository({
      [user("en/reference/x.md")]: en,
      [user("de/reference/x.md")]: `${SPDX}\n# Titel\n\nText.\n`,
      [user("help.json")]: JSON.stringify({ order: ["x"], aliases: {} }),
      [user("sync.json")]: recordSync("{}", "de", "reference/x.md", en),
      [user("en/reference/.x.md~")]: "backup",
      [user("en/reference/.hidden.md")]: "# Hidden",
      [user("en/.drafts/y.md")]: "# Draft",
      [user("x.md")]: "# Misplaced",
      [user("en/x.md")]: "# Misplaced",
      [user("EN/reference/x.md")]: "# Upper case",
    });
    // An editor's lock file: a symbolic link to a target that doesn't exist.
    symlinkSync("user@host.1234:1700000000", join(root, user("en/reference/.#x.md")));
    symlinkSync("x.md", join(root, user("en/reference/link.md")));
    const input = await readHelpInput(root);
    expect(input.pages.map((page) => page.path)).toEqual([
      user("EN/reference/x.md"),
      user("de/reference/x.md"),
      user("en/reference/x.md"),
      user("en/x.md"),
      user("x.md"),
    ]);
    const result = buildHelp(input);
    const outside = (path: string) => `${path}:1: a help page outside docs/user/<language>/<quadrant>/<topic>.md; put it in a language folder of two lower-case letters, in tutorials, howto, reference or explanation, named in lower case with hyphens.`;
    expect(result.errors).toEqual([outside(user("EN/reference/x.md")), outside(user("en/x.md")), outside(user("x.md"))]);
    expect(result.warnings).toEqual([]);
    expect(result.data.en!.topics.x!.title).toBe("Title");
  });

  it("names the file that can't be read, so a command can say what to do", async () => {
    const root = repository({ [user("en/reference/x.md")]: `${SPDX}\n# Title\n`, [user("help.json")]: "{}" });
    const error: unknown = await readHelpInput(root).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(HelpSourceError);
    expect((error as HelpSourceError).path).toBe(user("sync.json"));
    expect((error as HelpSourceError).message).toBe(`${user("sync.json")}: a file that can't be read; restore it from git, or check that it is a readable file.`);
  });

  it("gives the actions and groups of the shortcut table", async () => {
    const input = await readHelpInput(".");
    expect(input.actions).toContain("undo");
    expect(input.actions).toContain("help");
    expect([...input.groups]).toEqual(["calendar", "views", "file", "help"]);
  });
});
