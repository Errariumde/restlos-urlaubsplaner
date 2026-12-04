// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { describe, expect, it } from "vitest";
import { collectAbout } from "../../scripts/build/about/collect.ts";
import { ABOUT_BLOCK_ID, aboutBlock, bundleProblems, embedAbout, hasIcalNotice } from "../../scripts/build/about/plugin.ts";
import { scriptHashes } from "../../scripts/build/html.ts";
import { restlos, restlosGallery } from "../../scripts/build/vite-restlos.ts";

const PAGE = `<html><head><meta charset="utf-8"></head><body><script type="module">a()</script></body></html>`;
const ids = (...names: string[]) => names.map((n) => `/r/node_modules/${n}/index.js`);
const PAGE_IDS = ids(
  "@formatjs/fast-memoize",
  "@formatjs/icu-messageformat-parser",
  "@formatjs/icu-skeleton-parser",
  "clsx",
  "intl-messageformat",
  "svelte",
);

/** The text of the data block, as the page reads it with `textContent`. */
function blockText(html: string): string {
  const match = new RegExp(`<script type="application/json" id="${ABOUT_BLOCK_ID}">([\\s\\S]*?)</script>`).exec(html);
  if (match?.[1] === undefined) throw new Error("no data block");
  return match[1];
}

describe("the About data block", () => {
  it("embeds the block compactly, and nothing in it can end the element", async () => {
    const data = { ...(await collectAbout(".")), logo: "</script><!-- x" };
    const html = embedAbout(PAGE, data);
    const text = blockText(html);
    expect(text).not.toContain("<");
    expect(text).not.toContain("\n");
    expect(JSON.parse(text)).toEqual(data);
    expect(html.match(/<script\b/g)).toHaveLength(2);
    expect(scriptHashes(html)).toEqual(scriptHashes(PAGE));
  });

  it("is embedded by the app's and the gallery's plugins, after the rule sets and before the help", () => {
    for (const plugins of [restlos(), restlosGallery()]) {
      const names = plugins.map((plugin) => plugin.name);
      const about = names.indexOf("restlos:about-data");
      expect(about).toBeGreaterThan(names.indexOf("restlos:rule-set-data"));
      expect(about).toBeLessThan(names.indexOf("restlos:help-data"));
    }
  });
});

describe("the bundle check", () => {
  it("agrees when the bundles hold exactly the listed packages", () => {
    expect(bundleProblems([...PAGE_IDS, "/r/src/ui/main.ts", "\0x"], ids("ical.js"))).toEqual([]);
  });

  it("names a package bundled but not listed, and one listed but not bundled", () => {
    const problems = bundleProblems([...PAGE_IDS.filter((id) => !id.includes("clsx")), ...ids("left-pad")], ids("ical.js", "clsx"));
    expect(problems).toHaveLength(3);
    expect(problems.filter((line) => /clsx/.test(line) && /page/.test(line) && /not bundled/.test(line))).toHaveLength(1);
    expect(problems.filter((line) => /left-pad/.test(line) && /page/.test(line) && /not listed/.test(line))).toHaveLength(1);
    expect(problems.filter((line) => /clsx/.test(line) && /worker/.test(line) && /not listed/.test(line))).toHaveLength(1);
  });

  it("names a package bundled from a nested copy, with its path", () => {
    const nested = "/r/node_modules/intl-messageformat/node_modules/@formatjs/fast-memoize/lib/index.js";
    const problems = bundleProblems([...PAGE_IDS.filter((id) => !id.includes("fast-memoize")), nested], ids("ical.js"));
    expect(problems).toEqual([expect.stringContaining("@formatjs/fast-memoize")]);
    expect(problems[0]).toContain(nested);
    expect(problems[0]).toMatch(/nested/);
    const windows = "C:\\r\\node_modules\\a\\node_modules\\ical.js\\index.js";
    expect(bundleProblems(PAGE_IDS, [windows])).toEqual([expect.stringContaining(windows)]);
  });

  it("fails without the worker's module ids", () => {
    expect(bundleProblems(PAGE_IDS, undefined)).toEqual([expect.stringMatching(/worker/)]);
  });
});

/** A bundle of one chunk per list of module ids. */
function bundleOf(...chunks: (readonly string[])[]): Record<string, { type: "chunk"; moduleIds: readonly string[] }> {
  return Object.fromEntries(chunks.map((moduleIds, i) => [`chunk-${i}.js`, { type: "chunk" as const, moduleIds }]));
}

/** The messages the plugin's `generateBundle` handler passes to `this.error` for the bundle; none without the hook. */
function bundleErrors(plugin: Plugin | undefined, bundle: ReturnType<typeof bundleOf>): string[] {
  const hook = plugin?.generateBundle;
  if (hook === undefined) return [];
  const handler = typeof hook === "function" ? hook : hook.handler;
  const errors: string[] = [];
  const context = { error: (message: string) => void errors.push(message) };
  (handler as unknown as (this: unknown, options: unknown, bundle: unknown, isWrite: boolean) => void).call(context, {}, bundle, true);
  return errors;
}

const aboutPlugin = (plugins: Plugin[]) => plugins.find((plugin) => plugin.name === "restlos:about-data");
const BAD_BUNDLE = bundleOf(PAGE_IDS.filter((id) => !id.includes("clsx")), ["/r/src/ui/main.ts"]);

describe("the bundle check in the build", () => {
  it("errs once, naming the package, when a bundle doesn't match the list", () => {
    const plugin = aboutBlock({ workerModuleIds: () => ids("ical.js") });
    expect(bundleErrors(plugin, bundleOf(PAGE_IDS.slice(0, 3), PAGE_IDS.slice(3)))).toEqual([]);
    const errors = bundleErrors(plugin, BAD_BUNDLE);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/clsx/);
  });

  it("doesn't check the bundles without the worker's module ids option", () => {
    expect(bundleErrors(aboutBlock(), BAD_BUNDLE)).toEqual([]);
  });

  it("runs in the app's build, not in the gallery's", () => {
    const errors = bundleErrors(aboutPlugin(restlos()), BAD_BUNDLE);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/worker/);
    expect(bundleErrors(aboutPlugin(restlosGallery()), BAD_BUNDLE)).toEqual([]);
  });
});

describe("the ical.js notice check", () => {
  it("finds the ical.js notice as the minifier keeps it", () => {
    const notice = /\/\*![\s\S]*?\*\//.exec(readFileSync("src/import/ical/read.ts", "utf8"))![0];
    expect(hasIcalNotice(`var a=1;${notice}var b=2;`)).toBe(true);
    expect(hasIcalNotice("var a=1;/*! other licence */")).toBe(false);
    expect(hasIcalNotice(notice.replace("Mozilla", "Other"))).toBe(false);
  });
});
