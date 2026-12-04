// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Collects the About page's data at build time: restlos's version, repository and licence, the data status of the
// holiday rules, the logo, and each bundled component with its licence text read from node_modules
// (docs/dev/en/reference/about.md).

import { readFile, readdir } from "node:fs/promises";
import type { AboutComponent, AboutData, HolidayStatus } from "../../../src/ui/about/types.ts";
import { KNOWN_LICENCES, LUCIDE, PACKAGES } from "./components.ts";

/** restlos's own licence. */
const LICENCE_ID = "EUPL-1.2";
const HOLIDAYS_DIR = "src/data/holidays";
const LOGO_FILE = "src/ui/brand/restlos-logo.svg";

/** A licence file of a package, in the package's own folder: LICENSE or LICENCE, optionally .md or .txt. */
const LICENCE_FILE = /^licen[cs]e(\.(md|txt))?$/i;
/** A notice file beside the licence file, added after its text. */
const NOTICE_FILE = /^notice(\.(md|txt))?$/i;

/**
 * The HTTPS URL of a `repository` field of package.json (a string or `{ url }`): without `git+`, a trailing `.git` and
 * a trailing `/`, with `git://` and `ssh://git@` read as `https://`. Anything else, such as `github:a/b` or a host
 * followed by a colon and no port number (`ssh://git@github.com:a/b.git`), gives `undefined`.
 */
export function sourceUrl(repository: unknown): string | undefined {
  const raw =
    typeof repository === "string"
      ? repository
      : typeof repository === "object" && repository !== null && "url" in repository
        ? repository.url
        : undefined;
  if (typeof raw !== "string") return undefined;
  const url = raw
    .trim()
    .replace(/^git\+/, "")
    .replace(/^git:\/\//, "https://")
    .replace(/^ssh:\/\/git@/, "https://")
    .replace(/\/+$/, "")
    .replace(/\.git$/, "");
  // The host part may end in a port (`:8080`); a colon before anything else, as in the scp-style `git@host:a/b`, isn't a URL.
  return /^https:\/\/[^/\s@:]+(:\d+)?\/[^\s]+$/.test(url) ? url : undefined;
}

/** The npm package a module ID belongs to: the one after its last `node_modules/`; `undefined` without one. */
export function packageOf(moduleId: string): string | undefined {
  const path = moduleId.replaceAll("\\", "/");
  const at = path.lastIndexOf("node_modules/");
  if (at < 0) return undefined;
  const [first, second] = path.slice(at + "node_modules/".length).split("/");
  if (!first) return undefined;
  if (!first.startsWith("@")) return first;
  return second ? `${first}/${second}` : undefined;
}

/**
 * Whether a module ID's package is a nested copy: one in a `node_modules` folder inside another package, such as
 * `node_modules/intl-messageformat/node_modules/@formatjs/fast-memoize`. The collector reads only the top-level copy in
 * `node_modules/<name>`, whose version and licence text may differ.
 */
export function isNestedPackage(moduleId: string): boolean {
  const path = moduleId.replaceAll("\\", "/");
  const at = path.lastIndexOf("node_modules/");
  return at > 0 && path.lastIndexOf("node_modules/", at - 1) >= 0;
}

/**
 * A bundled package's entry: its version and licence from `node_modules/<name>/package.json`, and the text of its one
 * licence file, followed by its NOTICE file's text after a blank line. Throws when the licence isn't known, when there
 * is no licence file or more than one, or when an MPL-2.0 package names no source repository.
 */
export async function readComponent(root: string, name: string): Promise<AboutComponent> {
  const dir = `${root}/node_modules/${name}`;
  const manifest = JSON.parse(await readFile(`${dir}/package.json`, "utf8")) as Record<string, unknown>;
  const { version, license } = manifest;
  if (typeof version !== "string") throw new Error(`${name}: package.json has no version.`);
  if (typeof license !== "string" || !KNOWN_LICENCES.has(license)) {
    throw new Error(
      `${name}: the licence ${JSON.stringify(license)} is not known; check what it asks of an app delivered as a single ` +
        `file, then add it to KNOWN_LICENCES in scripts/build/about/components.ts.`,
    );
  }
  const files = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();
  const licences = files.filter((file) => LICENCE_FILE.test(file));
  if (licences.length === 0) throw new Error(`${name}: no licence file (LICENSE or LICENCE, optionally .md or .txt) in ${dir}.`);
  if (licences.length > 1) throw new Error(`${name}: more than one licence file in ${dir}: ${licences.join(", ")}.`);
  let text = await readFile(`${dir}/${licences[0]!}`, "utf8");
  for (const notice of files.filter((file) => NOTICE_FILE.test(file))) {
    text = `${text.trimEnd()}\n\n${await readFile(`${dir}/${notice}`, "utf8")}`;
  }
  const component: AboutComponent = { name, version, licence: license, text };
  if (license !== "MPL-2.0") return component;
  const source = sourceUrl(manifest.repository);
  if (source === undefined) throw new Error(`${name}: an MPL-2.0 package needs a source repository URL in its package.json.`);
  return { ...component, source };
}

/** Per holiday data file, in the files' order, the oldest and the newest `checked` date of its sources. */
export function holidayStatus(
  files: readonly {
    readonly country: string;
    readonly nameKey: string;
    readonly sources: Readonly<Record<string, { readonly checked: string }>>;
  }[],
): HolidayStatus[] {
  return files.map(({ country, nameKey, sources }) => {
    const dates = Object.values(sources)
      .map((source) => source.checked)
      .sort();
    const first = dates[0];
    const last = dates.at(-1);
    if (first === undefined || last === undefined) throw new Error(`${country}: the holiday data names no sources.`);
    return { country, nameKey, first, last };
  });
}

/** The parts of a holiday data file the data status needs; throws naming the file when one is missing. */
function holidayFile(path: string, text: string): Parameters<typeof holidayStatus>[0][number] {
  const data = JSON.parse(text) as { country?: unknown; nameKey?: unknown; sources?: unknown };
  const { country, nameKey, sources } = data;
  const valid =
    typeof country === "string" &&
    typeof nameKey === "string" &&
    typeof sources === "object" &&
    sources !== null &&
    Object.keys(sources).length > 0 &&
    Object.values(sources).every(
      (source: unknown) =>
        typeof source === "object" && source !== null && "checked" in source && typeof source.checked === "string",
    );
  if (!valid) throw new Error(`${path}: needs a country, a nameKey and at least one source, each with a checked date.`);
  return { country, nameKey, sources: sources as Record<string, { checked: string }> };
}

/** The About page's whole data, read from the repository at `root`. Throws when anything is missing or not as expected. */
export async function collectAbout(root: string): Promise<AboutData> {
  const manifest = JSON.parse(await readFile(`${root}/package.json`, "utf8")) as Record<string, unknown>;
  const { version } = manifest;
  if (typeof version !== "string") throw new Error("package.json has no version.");
  const repository = sourceUrl(manifest.repository);
  if (repository === undefined) throw new Error("package.json needs a repository with an HTTPS URL of the source.");
  const holidayNames = (await readdir(`${root}/${HOLIDAYS_DIR}`, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => entry.name)
    .sort();
  const holidays = holidayStatus(
    await Promise.all(
      holidayNames.map(async (file) => {
        const path = `${HOLIDAYS_DIR}/${file}`;
        return holidayFile(path, await readFile(`${root}/${path}`, "utf8"));
      }),
    ),
  );
  const packages = await Promise.all(PACKAGES.map(({ name }) => readComponent(root, name)));
  const lucide: AboutComponent = {
    name: LUCIDE.name,
    version: LUCIDE.version,
    licence: LUCIDE.licence,
    text: await readFile(`${root}/${LUCIDE.file}`, "utf8"),
  };
  return {
    version,
    repository,
    holidays,
    licence: { id: LICENCE_ID, text: await readFile(`${root}/LICENSES/${LICENCE_ID}.txt`, "utf8") },
    components: [...packages, lucide],
    logo: await readFile(`${root}/${LOGO_FILE}`, "utf8"),
  };
}
