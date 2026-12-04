// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importClosure, perfInputHash, perfInputs } from "../../scripts/perf-cache";

/** The bytes of an ASCII text; the tests run without DOM types, so without TextEncoder. */
const bytes = (text: string): Uint8Array => Uint8Array.from(text, (char) => char.charCodeAt(0));
const versions = { node: "v24.21.0", valgrind: "valgrind-3.26.0" };
const files = [
  { path: "src/a.ts", bytes: bytes("export const a = 1;\n") },
  { path: "tests/perf/baseline.json", bytes: bytes("{}\n") },
];

/** A reader over a tree in memory, which records how often each path was read. */
function tree(files: Record<string, string>): { read: (path: string) => string | undefined; reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    read: (path) => {
      reads.push(path);
      return files[path];
    },
  };
}

describe("importClosure", () => {
  it("follows a chain of imports, with and without an extension", () => {
    const { read } = tree({
      "a.ts": 'import { b } from "./lib/b";\n',
      "lib/b.ts": 'import {\n  c,\n  type C,\n} from "../c.js";\nimport "./side.ts";\n',
      "c.js": "export const c = 1;\n",
      "lib/side.ts": "",
    });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "c.js", "lib/b.ts", "lib/side.ts"]);
  });

  it("follows a re-export", () => {
    const { read } = tree({ "a.ts": 'export { b } from "./b";\nexport * from "./c";\n', "b.ts": "", "c.ts": "" });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "b.ts", "c.ts"]);
  });

  it("drops a query such as ?raw and doesn't scan the text it loads", () => {
    const { read } = tree({ "a.ts": 'import text from "./t/x.typ?raw";\n', "t/x.typ": '#import "./y.ts": *\n', "t/y.ts": "" });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "t/x.typ"]);
  });

  it("follows a JSON import, with or without the extension", () => {
    const { read } = tree({ "a.ts": 'import de from "./de.json";\nimport en from "./en";\n', "de.json": "{}", "en.json": "{}" });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "de.json", "en.json"]);
  });

  it("follows a dynamic import with a string literal, but not one with a computed path", () => {
    const { read } = tree({ "a.ts": 'const b = await import("./b");\nconst c = await import(`./${name}`);\n', "b.ts": "" });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "b.ts"]);
  });

  it("tries .svelte.ts and /index.ts", () => {
    const { read } = tree({ "a.ts": 'import "./state";\nimport "./dir";\n', "state.svelte.ts": "", "dir/index.ts": "" });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "dir/index.ts", "state.svelte.ts"]);
  });

  it("reads each file once and ends on a cycle", () => {
    const { read, reads } = tree({ "a.ts": 'import "./b";\n', "b.ts": 'import "./a";\nimport "./a.ts";\n' });
    expect(importClosure(["a.ts", "b.ts"], read)).toEqual(["a.ts", "b.ts"]);
    expect(reads.filter((path) => path === "a.ts")).toHaveLength(1);
  });

  it("leaves out a missing file and a path outside the repository", () => {
    const { read } = tree({ "a.ts": 'import "./gone";\nimport "../outside.ts";\n' });
    expect(importClosure(["a.ts", "missing.ts"], read)).toEqual(["a.ts"]);
  });

  it("follows an import with a comment in its bindings", () => {
    const { read } = tree({
      "a.ts": 'import {\n  b, // why\n  /* more */ c,\n} from "./b";\nconst url = "https://example.org/x"; import "./c";\n// import "./gone";\n',
      "b.ts": "",
      "c.ts": "",
      "gone.ts": "",
    });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts", "b.ts", "c.ts"]);
  });

  it("skips bare specifiers: packages and node: modules", () => {
    const { read, reads } = tree({ "a.ts": 'import { x } from "intl-messageformat";\nimport { join } from "node:path";\n' });
    expect(importClosure(["a.ts"], read)).toEqual(["a.ts"]);
    expect(reads).toEqual(["a.ts"]);
  });
});

describe("perfInputs", () => {
  // The real repository, read from the working directory: vitest runs at the repository's root.
  const read = (path: string): string | undefined => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return undefined;
    }
  };
  const inputs = perfInputs(read);

  it("holds the gate, its scenarios, what they import and the fixed list", () => {
    for (const path of ["scripts/perf.js", "scripts/perf-run.js", "tests/perf/scenarios.ts", "tests/perf/baseline.json", "package-lock.json", "scripts/ts-hooks.js", "src/ui/i18n/de.json", "src/engine/days.ts"]) {
      expect(inputs).toContain(path);
    }
  });

  it("holds no Svelte component and nothing of the gallery", () => {
    expect(inputs.filter((path) => path.endsWith(".svelte") || path.startsWith("src/gallery/"))).toEqual([]);
  });
});

describe("perfInputHash", () => {
  const hash = perfInputHash(files, versions);

  it("is SHA-256 hex", () => {
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("doesn't depend on the order of the files", () => {
    expect(perfInputHash([...files].reverse(), versions)).toBe(hash);
  });

  it("changes with a file's bytes", () => {
    expect(perfInputHash([files[0]!, { path: "tests/perf/baseline.json", bytes: bytes("{ }\n") }], versions)).not.toBe(hash);
  });

  it("changes with a path", () => {
    expect(perfInputHash([{ path: "src/b.ts", bytes: files[0]!.bytes }, files[1]!], versions)).not.toBe(hash);
  });

  it("changes with the Node version", () => {
    expect(perfInputHash(files, { ...versions, node: "v24.22.0" })).not.toBe(hash);
  });

  it("changes with the Valgrind version", () => {
    expect(perfInputHash(files, { ...versions, valgrind: "valgrind-3.27.0" })).not.toBe(hash);
  });
});
