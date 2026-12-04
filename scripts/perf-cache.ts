// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The record of the perf gate's last pass (scripts/perf.js): Cachegrind counts are deterministic for the same
// code, inputs, Node and Valgrind, so a pass stays valid until one of them changes.
import { createHash } from "node:crypto";

/** Where the gate keeps `{ "hash": "<hex>" }` of its last pass; git-ignored, one per checkout. */
export const PERF_PASS_FILE = "node_modules/.cache/restlos/perf-pass.json";

/**
 * The files the gate runs by path: the gate itself, the child it starts under Cachegrind, the hooks that child's
 * Node loads with `--import`, and the scenarios. Everything else it runs, they import.
 */
export const PERF_ENTRIES: readonly string[] = ["scripts/perf.js", "scripts/perf-run.js", "scripts/ts-hooks.js", "tests/perf/scenarios.ts"];

/**
 * The inputs that are not imported: the baseline the gate reads by path, the lockfile and manifest that stand for
 * every package (bare specifiers aren't followed), and the Nix lock that pins Node and Valgrind. The other files
 * the gate reads by path are the scenarios' inputs, written into a temporary folder, and its own record.
 */
export const PERF_FIXED: readonly string[] = ["tests/perf/baseline.json", "package-lock.json", "package.json", "flake.lock"];

/** The extensions tried after the path as written, then a folder's index (the order of scripts/ts-hooks.js and Vite). */
const TRIED = ["", ".ts", ".js", ".json", ".svelte.ts", "/index.ts"];

/** Only these files are scanned for imports; any other file (JSON, `?raw` text) is an input but imports nothing. */
const SCANNED = /\.(?:ts|js|mjs)$/;

// `import … from "x"`, `export … from "x"` (the bindings may span lines), `import "x"` and `import("x")`.
const IMPORTS = [
  /(?<![\w$.#])(?:import|export)\s+(?:type\s+)?[\w$*{}\s,]*?\bfrom\s*["']([^"'\n]+)["']/g,
  /(?<![\w$.#])import\s*["']([^"'\n]+)["']/g,
  /(?<![\w$.#])import\s*\(\s*["']([^"'\n]+)["']\s*\)/g,
];

/**
 * `text` with its `//` and `/* … *\/` comments taken out, so that a comment in an import's bindings or a commented-out
 * import doesn't change what the scan finds. String and template literals stay as they are, so a URL such as
 * `"https://…"` is no comment; a backslash outside them keeps the next character, so `\/\/` in a regular expression
 * starts none either. Known limit: regular expression literals, and template literals nested in a `${…}` such as
 * `` `a ${b ? `c` : ""}` ``, aren't parsed, so a quote or a `//` in them can mislead the scan.
 */
function withoutComments(text: string): string {
  let out = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index]!;
    const next = text[index + 1];
    if (char === "/" && next === "/") {
      const end = text.indexOf("\n", index);
      index = end === -1 ? text.length : end;
    } else if (char === "/" && next === "*") {
      const end = text.indexOf("*/", index + 2);
      // A space keeps the tokens on either side apart.
      out += " ";
      index = end === -1 ? text.length : end + 2;
    } else if (char === '"' || char === "'" || char === "`") {
      let end = index + 1;
      // A quoted string ends at its line's end, so a quote in a regular expression misleads one line at most.
      while (end < text.length && text[end] !== char && (char === "`" || text[end] !== "\n")) end += text[end] === "\\" ? 2 : 1;
      out += text.slice(index, end + 1);
      index = end + 1;
    } else if (char === "\\") {
      out += text.slice(index, index + 2);
      index += 2;
    } else {
      out += char;
      index += 1;
    }
  }
  return out;
}

/** `path` with `.` and `..` resolved, or undefined when it leaves the repository. */
function normalize(path: string): string | undefined {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return undefined;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

/**
 * The repository files reachable from `entries` through static and literal dynamic imports, sorted. Only relative
 * specifiers are followed, with a query such as `?raw` dropped; bare ones (packages, `node:`) are skipped, since
 * `package-lock.json` stands for them. `read` gives a repository path's text, or undefined when there is no such file;
 * an import that resolves to no file is left out. Each file is read once.
 */
export function importClosure(entries: readonly string[], read: (path: string) => string | undefined): string[] {
  const texts = new Map<string, string | undefined>();
  const load = (path: string): string | undefined => {
    if (!texts.has(path)) texts.set(path, read(path));
    return texts.get(path);
  };
  const found = new Set<string>();
  const queue: string[] = [];
  const add = (path: string): void => {
    if (found.has(path) || load(path) === undefined) return;
    found.add(path);
    queue.push(path);
  };
  for (const entry of entries) {
    const path = normalize(entry);
    if (path !== undefined) add(path);
  }
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (!SCANNED.test(file)) continue;
    const text = withoutComments(load(file)!);
    const dir = file.includes("/") ? file.slice(0, file.lastIndexOf("/") + 1) : "";
    for (const pattern of IMPORTS) {
      for (const match of text.matchAll(pattern)) {
        const specifier = match[1]!.replace(/\?.*$/, "");
        if (!specifier.startsWith("./") && !specifier.startsWith("../")) continue;
        const base = normalize(dir + specifier);
        if (base === undefined) continue;
        const resolved = TRIED.map((suffix) => base + suffix).find((candidate) => load(candidate) !== undefined);
        if (resolved !== undefined) add(resolved);
      }
    }
  }
  return [...found].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The gate's inputs: the import closure of `PERF_ENTRIES` and the files of `PERF_FIXED` that exist, sorted. */
export function perfInputs(read: (path: string) => string | undefined): string[] {
  const closure = importClosure(PERF_ENTRIES, read);
  const fixed = PERF_FIXED.filter((path) => !closure.includes(path) && read(path) !== undefined);
  return [...closure, ...fixed].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

const sha256 = (data: string | Uint8Array): string => {
  const hash = createHash("sha256");
  return (typeof data === "string" ? hash.update(data, "utf8") : hash.update(data)).digest("hex");
};

/** SHA-256 hex over the sorted inputs (each path with the SHA-256 of its bytes) and the two versions. */
export function perfInputHash(files: readonly { path: string; bytes: Uint8Array }[], versions: { node: string; valgrind: string }): string {
  const lines = files
    .map((file) => `${file.path}\0${sha256(file.bytes)}`)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return sha256(`node\0${versions.node}\nvalgrind\0${versions.valgrind}\n${lines.join("\n")}\n`);
}
