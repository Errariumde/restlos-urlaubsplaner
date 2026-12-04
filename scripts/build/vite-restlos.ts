// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Vite plugins of the restlos build: the engine worker as a string module, the example plan, the rule sets
// from restlos, the About data and the help as data blocks (the About plugin: scripts/build/about/plugin.ts; the
// help's: scripts/build/help/plugin.ts), the icon as the favicon, the Content Security Policy with the hashes of the
// inline scripts, the output file name and the size limit of the single HTML file (the worker, the favicon and the
// size limit: docs/dev/en/reference/architecture.md; the CSP: docs/dev/en/reference/security.md, "Content Security
// Policy").
import { build, type Logger, type Plugin, type ResolvedConfig } from "vite";
import { readFile } from "node:fs/promises";
import { aboutBlock, hasIcalNotice } from "./about/plugin.ts";
import { helpBlocks } from "./help/plugin.ts";
import { insertCsp, insertDataBlock, insertFavicon, scriptHashes, standardPolicy, utf8Length } from "./html.ts";

/** The name of the built app. */
export const OUTPUT_FILE = "restlos-urlaubsplaner.html";
/** The largest HTML file the build accepts (2.5 MB, measured uncompressed). */
export const MAX_BYTES = 2_621_440;

/** What the CSP plugin does with the page besides adding the policy. */
interface PageOptions {
  /** The page's file name in the output; undefined keeps Vite's. */
  fileName?: string;
  /** The largest page the build accepts, in bytes; undefined checks no size. */
  maxBytes?: number;
}

/**
 * Adds the Content Security Policy with the hashes of the inline scripts. Runs after vite-plugin-singlefile
 * has inlined the scripts and styles (both `enforce: "post"` with a post-ordered `generateBundle`; this
 * plugin must come after `viteSingleFile()` in the plugin list). The app also gets its file name and the
 * size limit; the gallery gets the same policy only.
 */
function contentSecurityPolicy(options: PageOptions): Plugin {
  let logger: Logger | undefined;
  let bytes: number | undefined;
  let fileName: string | undefined;
  return {
    name: "restlos:csp",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      logger = config.logger;
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const pages = Object.values(bundle).filter((file) => file.type === "asset" && file.fileName.endsWith(".html"));
        const page = pages[0];
        if (pages.length !== 1 || page?.type !== "asset") {
          this.error(`Expected exactly one HTML file, found ${pages.length}.`);
        }
        if (typeof page.source !== "string") this.error(`${page.fileName} is not text.`);
        if (/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\brel\s*=\s*["']?stylesheet/i.test(page.source)) {
          this.error(`${page.fileName} still loads a script or style file; the CSP must be added after inlining.`);
        }
        const html = insertCsp(page.source, standardPolicy(scriptHashes(page.source)));
        bytes = utf8Length(html);
        fileName = options.fileName ?? page.fileName;
        // Rolldown doesn't support renaming a bundle entry, so the page is emitted again (under its new name).
        delete bundle[page.fileName];
        this.emitFile({ type: "asset", fileName, source: html });
      },
    },
    closeBundle() {
      if (bytes === undefined || options.maxBytes === undefined) return;
      const kb = (bytes / 1024).toFixed(1);
      const limit = options.maxBytes / 1024;
      if (bytes > options.maxBytes) this.error(`${fileName ?? "The page"} is ${kb} KB, over the limit of ${limit} KB.`);
      logger?.info(`${fileName ?? "The page"}: ${kb} KB of ${limit} KB`);
    },
  };
}

/** The module that gives the engine worker's code as a string. */
export const WORKER_MODULE = "virtual:restlos-worker";
const RESOLVED_WORKER_MODULE = `\0${WORKER_MODULE}`;
/** The worker's entry, relative to the project root. */
const WORKER_ENTRY = "src/ui/worker/engine-worker.ts";

/** What would end or confuse the inline `<script>` the worker's code lands in. */
const SCRIPT_BREAKER = /<(?:\/?script|!--)/i;

/**
 * `import source from "virtual:restlos-worker"`: the engine worker bundled into one classic script
 * (format iife, the page's build target), for `new Worker(URL.createObjectURL(new Blob([source])))`.
 * A module worker from a `blob:` URL doesn't start from `file://` in Chromium, and Vite's own inline
 * worker falls back to a `data:` URL, which the CSP blocks (docs/dev/en/explanation/architecture-choices.md,
 * "Rejected alternatives"). `onModuleIds` gets the worker chunk's module IDs, for the About plugin's check against
 * the bundles. The build fails when the worker loses the notice of ical.js (docs/dev/en/reference/about.md, "Checks").
 */
function engineWorker(options: { readonly onModuleIds?: (ids: readonly string[]) => void } = {}): Plugin {
  let root: string | undefined;
  let mode: string | undefined;
  let target: ResolvedConfig["build"]["target"] = false;
  return {
    name: "restlos:engine-worker",
    configResolved(config) {
      root = config.root;
      mode = config.mode;
      target = config.build.target;
    },
    resolveId(id) {
      return id === WORKER_MODULE ? RESOLVED_WORKER_MODULE : undefined;
    },
    async load(id) {
      if (id !== RESOLVED_WORKER_MODULE) return undefined;
      if (root === undefined) this.error("The engine worker is loaded before the config is resolved.");
      const output = await build({
        configFile: false,
        root,
        ...(mode === undefined ? {} : { mode }),
        logLevel: "warn",
        publicDir: false,
        build: {
          target,
          write: false,
          emptyOutDir: false,
          copyPublicDir: false,
          reportCompressedSize: false,
          lib: { entry: WORKER_ENTRY, formats: ["iife"], name: "restlosEngineWorker", fileName: () => "engine-worker.js" },
          // The minified worker keeps the `/*! … */` licence notices of the code it bundles (ical.js's in
          // src/import/ical/read.ts); Vite drops them when it minifies.
          rolldownOptions: { output: { comments: { legal: true } } },
        },
      });
      const results = Array.isArray(output) ? output : [output];
      const chunks = results.flatMap((result) => ("output" in result ? result.output : [])).filter((file) => file.type === "chunk");
      const chunk = chunks[0];
      if (chunks.length !== 1 || !chunk) this.error(`Expected the engine worker as one chunk, found ${chunks.length}.`);
      if (SCRIPT_BREAKER.test(chunk.code)) this.error("The engine worker's code contains <script or <!--, which would break the page's inline script.");
      if (!hasIcalNotice(chunk.code)) this.error("The engine worker's code lost the /*! … */ licence notice of ical.js (src/import/ical/read.ts).");
      options.onModuleIds?.(chunk.moduleIds);
      for (const moduleId of chunk.moduleIds) {
        if (!moduleId.startsWith("\0")) this.addWatchFile(moduleId);
      }
      return `export default ${JSON.stringify(chunk.code)};`;
    },
  };
}

/** The id of the data block with the built-in example plan; the start screen reads it. */
export const EXAMPLE_BLOCK_ID = "example-plan";
/**
 * The built-in example plan, relative to the project root (docs/dev/en/reference/start-screen.md, "Example plan").
 */
export const EXAMPLE_FILE = "examples/plans/beispiel-gmbh-2027.urlaub.json";

/**
 * The page with the example plan as the non-executed data block `<script type="application/json"
 * id="example-plan">`. The JSON is written compactly; `insertDataBlock` escapes every `<`, so the text can't
 * end the element. A text that isn't JSON fails the build.
 */
export function embedExample(html: string, text: string): string {
  return insertDataBlock(html, EXAMPLE_BLOCK_ID, JSON.stringify(JSON.parse(text)));
}

/**
 * Embeds the example plan in the page, in the build and on the dev server. It runs before
 * vite-plugin-singlefile inlines the scripts, and the CSP hashes skip the data block (it doesn't execute).
 */
function exampleData(): Plugin {
  let root: string | undefined;
  return {
    name: "restlos:example-data",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (root === undefined) throw new Error("The page is transformed before the config is resolved.");
        return embedExample(html, await readFile(`${root}/${EXAMPLE_FILE}`, "utf8"));
      },
    },
  };
}

/** The id of the data block with the rule sets from restlos. */
export const RULE_SETS_BLOCK_ID = "rule-sets";
/** The folder of the example rule sets, relative to the project root. */
export const RULE_SETS_DIR = "examples/rules";
/**
 * The rule sets from restlos: the example rule sets in {@link RULE_SETS_DIR} that the page carries, as file
 * names without `.regeln.json`, sorted. Every example rule set but the fictional `beispiel-gmbh`
 * (docs/dev/en/reference/file-format.md, "Contract").
 */
export const BUNDLED_RULE_SETS: readonly string[] = [
  "banken",
  "bauhauptgewerbe",
  "karneval-rheinland",
  "metall-elektro-bw",
  "oeffentlicher-dienst",
  "versicherungen",
];

/**
 * The page with the rule sets as the non-executed data block `<script type="application/json"
 * id="rule-sets">`: the JSON array `[{ "key": …, "file": … }, …]` in the given order, each `file` the parsed
 * text. The JSON is written compactly; `insertDataBlock` escapes every `<`, so the text can't end the element.
 * A text that isn't JSON fails the build.
 */
export function embedRuleSets(html: string, files: readonly { readonly key: string; readonly text: string }[]): string {
  const entries = files.map(({ key, text }) => ({ key, file: JSON.parse(text) as unknown }));
  return insertDataBlock(html, RULE_SETS_BLOCK_ID, JSON.stringify(entries));
}

/**
 * Embeds the rule sets from restlos ({@link BUNDLED_RULE_SETS}) in the page, in the build and on the dev
 * server. It runs before vite-plugin-singlefile inlines the scripts, and the CSP hashes skip the data block
 * (it doesn't execute).
 */
function ruleSetData(): Plugin {
  let root: string | undefined;
  return {
    name: "restlos:rule-set-data",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (root === undefined) throw new Error("The page is transformed before the config is resolved.");
        const files = [];
        for (const key of BUNDLED_RULE_SETS) {
          files.push({ key, text: await readFile(`${root}/${RULE_SETS_DIR}/${key}.regeln.json`, "utf8") });
        }
        return embedRuleSets(html, files);
      },
    },
  };
}

/** The icon, relative to the project root (docs/dev/en/reference/controls.md, "Logo and icon"). */
export const ICON_FILE = "src/ui/brand/restlos-icon.svg";

/**
 * Adds the icon as the page's SVG favicon from a `data:` URL, in the build and on the dev server. The link
 * holds no script, so the CSP hashes stay the same.
 */
function favicon(): Plugin {
  let root: string | undefined;
  return {
    name: "restlos:favicon",
    configResolved(config) {
      root = config.root;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (root === undefined) throw new Error("The page is transformed before the config is resolved.");
        return insertFavicon(html, await readFile(`${root}/${ICON_FILE}`, "utf8"));
      },
    },
  };
}

/** The restlos plugins, to be listed after `svelte()` and `viteSingleFile()`. */
export function restlos(): Plugin[] {
  let workerModuleIds: readonly string[] | undefined;
  return [
    engineWorker({ onModuleIds: (ids) => (workerModuleIds = ids) }),
    exampleData(),
    ruleSetData(),
    aboutBlock({ workerModuleIds: () => workerModuleIds }),
    favicon(),
    helpBlocks(),
    contentSecurityPolicy({ fileName: OUTPUT_FILE, maxBytes: MAX_BYTES }),
  ];
}

/**
 * The plugins of the component gallery (dev only, not the app): the worker, the example and the rule sets, so gallery
 * sections can run the real engine, the About data without the check against the bundles, the help data, and the app's
 * exact CSP, so the components run under the real policy. No file name and no size limit.
 */
export function restlosGallery(): Plugin[] {
  return [engineWorker(), exampleData(), ruleSetData(), aboutBlock(), helpBlocks(), contentSecurityPolicy({})];
}
