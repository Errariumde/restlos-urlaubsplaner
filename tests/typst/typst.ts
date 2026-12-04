// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The dev shell's Typst for the compile check (docs/dev/en/reference/typst-export.md, "The compile check"): offline,
// with the fonts in Typst's binary only, and packages only from the vendored fixture or an empty folder.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

// The tests run in Node; the project has no @types/node.
declare const process: { env: Record<string, string | undefined> };

/** The folder of the vendored packages, `preview/based/0.2.0`. */
export const FIXTURE_PACKAGES = resolve("tests/fixtures/typst/packages");

export interface TypstRun {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

const folders: string[] = [];

/** A new, empty folder under the system's temporary folder, until `removeFolders`. */
export function emptyFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), "restlos-typst-"));
  folders.push(folder);
  return folder;
}

/** Removes every folder `emptyFolder` made. */
export function removeFolders(): void {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
}

/** Writes each file under `folder`, with its folders. */
export function writeFiles(folder: string, files: readonly { readonly name: string; readonly bytes: Uint8Array | string }[]): void {
  for (const { name, bytes } of files) {
    const path = join(folder, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
}

/** The environment without Typst's own variables, so a `TYPST_FONT_PATHS` of the machine can't add fonts. */
const withoutTypst = (env: Readonly<Record<string, string | undefined>>): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith("TYPST_")));

/** Runs `typst <args>` in `folder`, with no `TYPST_*` variable of the environment. */
function run(folder: string, args: readonly string[]): TypstRun {
  const result = spawnSync("typst", args, { cwd: folder, encoding: "utf8", timeout: 60_000, env: withoutTypst(process.env) });
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** The options for an offline run in `folder`: no system fonts, an empty package cache and the packages of `packages`. */
const offline = (folder: string, packages: string | null): string[] => [
  "--root",
  folder,
  "--ignore-system-fonts",
  "--package-cache-path",
  emptyFolder(),
  "--package-path",
  packages ?? emptyFolder(),
];

/**
 * Runs `typst compile --root <folder> … <main> <args>` in `folder`: no system fonts, an empty package cache and the
 * packages of `packages`, the vendored fixture by default or, with `null`, an empty folder, and no `TYPST_*` variable
 * of the environment.
 */
export function typst(folder: string, main: string, args: readonly string[], packages: string | null = FIXTURE_PACKAGES): TypstRun {
  return run(folder, ["compile", ...offline(folder, packages), join(folder, main), ...args]);
}

/**
 * Evaluates the Typst `expression` in the context of `main`, `typst eval … <expression> --in <main>`, offline as
 * `typst` runs; its stdout is the result as JSON. `query(<label>)` in the expression finds the document's elements.
 */
export function evaluate(folder: string, main: string, expression: string, packages: string | null = FIXTURE_PACKAGES): TypstRun {
  return run(folder, ["eval", ...offline(folder, packages), expression, "--in", join(folder, main)]);
}
