// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkInlineScripts } from "../../scripts/inline-script-rules.ts";

const check = (text: string, path = "src/engine/x.ts"): string[] => checkInlineScripts([{ path, text }]);

describe("checkInlineScripts", () => {
  it.each(["const a = '<!-- x';", "const a = '</script>';", "const a = '</SCRIPT';", "const a = '</Script >';", "const a = '<script>';", "const a = '<SCRIPT src';"])("flags %j in a .ts file under src/", (line) => {
    expect(check(`// first\n${line}\n`)).toEqual([expect.stringMatching(/^src\/engine\/x\.ts:2: .+ would break the page's inline script once built/)]);
  });

  it("names every sequence of a line once in an error of its own line", () => {
    expect(check("'<!--' + '</script'")).toEqual([expect.stringContaining(":1: <!--, </script would break")]);
  });

  it("passes the sequences written so that no literal holds them: a character comparison and a regex class", () => {
    expect(check('const a = text[at] === "<" && text.startsWith("!--", at + 1); const b = /<[!]--/; const c = /<[/]?[s]cript/i;')).toEqual([]);
  });

  it("advises a form a minifier can't fold back into one literal, not string concatenation", () => {
    const [error] = check("const a = '<script';");
    expect(error).toContain("<script would break");
    expect(error).toContain("a character comparison");
    expect(error).toContain("<[!]--");
    expect(error).not.toContain('"<" + "!--"');
  });

  it("reads only .ts files under src/", () => {
    expect(check("<!-- x -->", "src/ui/App.svelte")).toEqual([]);
    expect(check("<!-- x -->", "scripts/build/html.ts")).toEqual([]);
    expect(check("<!-- x -->", "README.md")).toEqual([]);
  });

  it.each(["const a = fetch(url);", "this.#deps.fetch(id)", "await window.prefetch(x)"])("flags %j as a call of fetch in a .ts file under src/", (line) => {
    expect(check(line)).toEqual([expect.stringMatching(/^src\/engine\/x\.ts:1: fetch\( .*e2e\/shell\.spec\.ts.*network/)]);
  });

  it("flags fetch( in a .svelte file under src/ and leaves other paths and words alone", () => {
    expect(check("const a = fetch(url);", "src/ui/App.svelte")).toEqual([expect.stringContaining("src/ui/App.svelte:1: fetch(")]);
    expect(check("const a = fetch(url);", "scripts/x.ts")).toEqual([]);
    expect(check("const prefetched = 1; // fetching and a refetch", "src/ui/x.ts")).toEqual([]);
  });

  it("passes the source tree", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".ts") || name.endsWith(".svelte"))
      .map((name) => ({ path: join("src", name).replaceAll("\\", "/"), text: readFileSync(join("src", name), "utf8") }));
    expect(files.length).toBeGreaterThan(100);
    expect(checkInlineScripts(files)).toEqual([]);
  });
});
