// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectAbout, holidayStatus, packageOf, readComponent, sourceUrl } from "../../scripts/build/about/collect.ts";
import { KNOWN_LICENCES, PACKAGES } from "../../scripts/build/about/components.ts";

const MIT = "MIT License\n\nPermission is hereby granted, free of charge, to any person obtaining a copy.\n";

describe("the About collector", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  /** A temporary root with one package `x` in its node_modules, holding `files` beside its package.json. */
  function fakePackage(manifest: Record<string, unknown>, files: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), "restlos-about-"));
    roots.push(root);
    const dir = join(root, "node_modules", "x");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "x", version: "1.2.3", ...manifest }));
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(dir, path, ".."), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    return root;
  }

  it("normalises repository URLs", () => {
    expect(sourceUrl("git+https://github.com/kewisch/ical.js.git")).toBe("https://github.com/kewisch/ical.js");
    expect(sourceUrl({ type: "git", url: "git+https://github.com/errariumde/restlos-urlaubsplaner.git" })).toBe(
      "https://github.com/errariumde/restlos-urlaubsplaner",
    );
    expect(sourceUrl("git://github.com/a/b.git")).toBe("https://github.com/a/b");
    expect(sourceUrl("ssh://git@github.com/a/b.git")).toBe("https://github.com/a/b");
    expect(sourceUrl("https://github.com/a/b/")).toBe("https://github.com/a/b");
    expect(sourceUrl("https://git.example.org:8080/a/b.git")).toBe("https://git.example.org:8080/a/b");
    for (const odd of [undefined, 3, "github:a/b", "file:../x", { url: 1 }, "ssh://git@github.com:a/b.git", "git@github.com:a/b.git"]) {
      expect(sourceUrl(odd)).toBeUndefined();
    }
  });

  it("finds the package of a module id", () => {
    expect(packageOf("/r/node_modules/svelte/src/index.js")).toBe("svelte");
    expect(packageOf("/r/node_modules/@formatjs/fast-memoize/lib/index.js")).toBe("@formatjs/fast-memoize");
    expect(packageOf("/r/node_modules/a/node_modules/b/x.js")).toBe("b");
    expect(packageOf("C:\\r\\node_modules\\clsx\\dist\\clsx.mjs")).toBe("clsx");
    for (const id of ["/r/src/ui/main.ts", "\0virtual:restlos-worker"]) expect(packageOf(id)).toBeUndefined();
  });

  it("reads every listed package with a known licence and its text", async () => {
    for (const { name } of PACKAGES) {
      const c = await readComponent(".", name);
      expect(c.name).toBe(name);
      expect(c.version).toBe((JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")) as { version: string }).version);
      expect(KNOWN_LICENCES.has(c.licence)).toBe(true);
      expect(c.text.length).toBeGreaterThan(500);
    }
    expect((await readComponent(".", "ical.js")).source).toBe("https://github.com/kewisch/ical.js");
    expect((await readComponent(".", "svelte")).source).toBeUndefined();
  });

  it("refuses a package without one licence file, with an unknown licence, or MPL without a source", async () => {
    await expect(readComponent(fakePackage({ license: "MIT" }, {}), "x")).rejects.toThrow(/x.*licence file/);
    await expect(readComponent(fakePackage({ license: "MIT" }, { LICENSE: MIT, "LICENSE.md": MIT }), "x")).rejects.toThrow(
      /x.*more than one/,
    );
    await expect(readComponent(fakePackage({ license: "MIT" }, { "legal/LICENSE": MIT }), "x")).rejects.toThrow(/x.*licence file/);
    await expect(readComponent(fakePackage({ license: "GPL-3.0-only" }, { LICENSE: MIT }), "x")).rejects.toThrow(/x.*GPL-3\.0-only/);
    await expect(readComponent(fakePackage({ license: "MPL-2.0" }, { LICENSE: MIT }), "x")).rejects.toThrow(/x.*source/);
    const withNotice = await readComponent(fakePackage({ license: "MIT" }, { "licence.txt": MIT, NOTICE: "Notice text.\n" }), "x");
    expect(withNotice).toEqual({ name: "x", version: "1.2.3", licence: "MIT", text: `${MIT}\nNotice text.\n` });
    const mpl = await readComponent(fakePackage({ license: "MPL-2.0", repository: "git+https://example.org/o/x.git" }, { LICENSE: MIT }), "x");
    expect(mpl.source).toBe("https://example.org/o/x");
  });

  it("gives each country's oldest and newest checked date", () => {
    expect(
      holidayStatus([
        {
          country: "DE",
          nameKey: "country.DE",
          sources: { a: { checked: "2026-10-18" }, b: { checked: "2026-12-01" }, c: { checked: "2026-11-02" } },
        },
      ]),
    ).toEqual([{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-12-01" }]);
  });

  it("refuses a holiday data file without sources, naming the file", async () => {
    const root = mkdtempSync(join(tmpdir(), "restlos-about-"));
    roots.push(root);
    writeFileSync(join(root, "package.json"), JSON.stringify({ version: "1.0.0", repository: "https://example.org/o/r" }));
    mkdirSync(join(root, "src", "data", "holidays"), { recursive: true });
    writeFileSync(join(root, "src", "data", "holidays", "xx.json"), JSON.stringify({ country: "XX", nameKey: "country.XX", sources: {} }));
    await expect(collectAbout(root)).rejects.toThrow(/src\/data\/holidays\/xx\.json.*at least one source/);
  });

  it("collects the whole block from the repository", async () => {
    const data = await collectAbout(".");
    expect(data.version).toBe((JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version);
    expect(data.repository).toBe("https://github.com/errariumde/restlos-urlaubsplaner");
    expect(data.holidays.map((h) => h.country)).toEqual(["DE"]);
    expect(data.licence).toEqual({ id: "EUPL-1.2", text: readFileSync("LICENSES/EUPL-1.2.txt", "utf8") });
    expect(data.components.map((c) => c.name)).toEqual([...PACKAGES.map((p) => p.name), "Lucide"]);
    expect(data.components.at(-1)).toEqual({
      name: "Lucide",
      version: "1.60.0",
      licence: "ISC AND MIT",
      text: readFileSync("src/ui/icons/LICENSE.txt", "utf8"),
    });
    expect(data.logo).toBe(readFileSync("src/ui/brand/restlos-logo.svg", "utf8"));
  });
});
