// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The About data in the page: the Vite plugin that embeds the collected data as one JSON data block, in the build, on
// the dev server and in the gallery, and the checks of the app's build: the list of bundled packages against the
// page's and the worker's bundles, and the notice of ical.js in the worker (docs/dev/en/reference/about.md).

import type { Plugin, ResolvedConfig } from "vite";
import type { AboutData } from "../../../src/ui/about/types.ts";
import { insertDataBlock, utf8Length } from "../html.ts";
import { collectAbout, isNestedPackage, packageOf } from "./collect.ts";
import { PACKAGES, type Bundle } from "./components.ts";

/** The id of the data block; the About page reads it. */
export const ABOUT_BLOCK_ID = "about";

/**
 * The page with the About data as the non-executed data block `<script type="application/json" id="about">`. The JSON
 * is compact; `insertDataBlock` escapes every `<`, so no text can end the element.
 */
export function embedAbout(html: string, data: AboutData): string {
  return insertDataBlock(html, ABOUT_BLOCK_ID, JSON.stringify(data));
}

/** The packages one bundle's module IDs belong to, and one line for each module ID of a nested copy of a package. */
function packagesIn(moduleIds: readonly string[], bundle: Bundle): { names: Set<string>; nested: string[] } {
  const names = new Set<string>();
  const nested: string[] = [];
  for (const id of moduleIds) {
    const name = packageOf(id);
    if (name === undefined) continue;
    names.add(name);
    if (isNestedPackage(id)) {
      nested.push(
        `${name} is bundled in the ${bundle} from a nested copy, ${id}; the About page shows the copy in node_modules/${name}.`,
      );
    }
  }
  return { names, nested };
}

/**
 * One line per difference between {@link PACKAGES} and the packages of the page's and the worker's module IDs: a
 * package listed for a bundle but not in it, and one in a bundle but not listed for it. One line per module ID of a
 * package in a nested `node_modules` folder, whose version and licence the About page doesn't show. One line when the
 * worker's module IDs are missing. Empty when the list and the bundles agree.
 */
export function bundleProblems(page: readonly string[], worker: readonly string[] | undefined): string[] {
  if (worker === undefined) return ["The engine worker's module IDs are missing; the worker was not built."];
  const problems: string[] = [];
  const bundles: readonly (readonly [Bundle, readonly string[]])[] = [
    ["page", page],
    ["worker", worker],
  ];
  for (const [bundle, moduleIds] of bundles) {
    const { names: bundled, nested } = packagesIn(moduleIds, bundle);
    problems.push(...nested);
    const listed = new Set(PACKAGES.filter((entry) => entry.bundle === bundle).map((entry) => entry.name));
    for (const name of listed) {
      if (!bundled.has(name)) problems.push(`${name} is listed for the ${bundle} but not bundled in it.`);
    }
    for (const name of [...bundled].sort()) {
      if (!listed.has(name)) problems.push(`${name} is bundled in the ${bundle} but not listed for it.`);
    }
  }
  return problems;
}

/**
 * Whether the code keeps the `/*! … *\/` notice of ical.js: a comment that starts with `ical.js` and names the
 * Mozilla Public License, v. 2.0, where a line break and ` * ` may stand between "Mozilla" and "Public".
 */
export function hasIcalNotice(code: string): boolean {
  for (const [comment] of code.matchAll(/\/\*![\s\S]*?\*\//g)) {
    if (/^\/\*!\s*ical\.js\b/.test(comment) && /Mozilla(?:\s*\n\s*\*)?\s+Public License, v\. 2\.0/.test(comment)) return true;
  }
  return false;
}

/** Where the check against the bundles gets the engine worker's module IDs. */
export interface AboutBlockOptions {
  /** The worker's module IDs once it is built; `undefined` before. Without this option, the bundles aren't checked. */
  readonly workerModuleIds?: () => readonly string[] | undefined;
}

/**
 * Collects the About data and embeds its block, in the build and on the dev server; like the other data blocks, it
 * runs after the other page transforms, and the CSP hashes skip the block (it doesn't execute). An error in the
 * collector fails the build, or shows the dev server's overlay. With `workerModuleIds`, the build fails when the
 * page's or the worker's bundle doesn't hold exactly the packages {@link PACKAGES} lists for it.
 */
export function aboutBlock(options: AboutBlockOptions = {}): Plugin {
  let config: ResolvedConfig | undefined;
  const { workerModuleIds } = options;
  return {
    name: "restlos:about-data",
    configResolved(resolved) {
      config = resolved;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (config === undefined) throw new Error("The page is transformed before the config is resolved.");
        const page = embedAbout(html, await collectAbout(config.root));
        if (config.command === "build") {
          config.logger.info(`About data block: ${((utf8Length(page) - utf8Length(html)) / 1024).toFixed(1)} KB`);
        }
        return page;
      },
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        if (workerModuleIds === undefined) return;
        const page = Object.values(bundle).flatMap((file) => (file.type === "chunk" ? file.moduleIds : []));
        const problems = bundleProblems(page, workerModuleIds());
        if (problems.length === 0) return;
        this.error(
          `The bundled packages don't match the About page's list:\n${problems.join("\n")}\n` +
            "Add a newly bundled package to PACKAGES in scripts/build/about/components.ts after checking its licence, " +
            "remove a package that is no longer bundled, or make the build bundle the top-level copy of a nested package.",
        );
      },
    },
  };
}
