// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help data in the page: the Vite plugin that builds the help set from docs/user/ and embeds one JSON data block
// per app language, in the build, on the dev server and in the gallery (docs/dev/en/reference/help.md, "Build and data").

import type { Plugin, ResolvedConfig } from "vite";
import type { HelpData } from "../../../src/ui/help/tree.ts";
import { insertDataBlock, utf8Length } from "../html.ts";
import { APP_LANGUAGES, buildHelp } from "./build.ts";
import { USER_DOCS } from "./paths.ts";
import { readHelpInput } from "./sources.ts";

/** The prefix of the blocks' ids, `help-de` and `help-en`; `src/ui/help/data.ts` reads them. */
export const HELP_BLOCK_PREFIX = "help-";

/** The page with the blocks, and each block's size in bytes, by language. */
function embed(html: string, data: Record<string, HelpData>): { html: string; bytes: Record<string, number> } {
  const bytes: Record<string, number> = {};
  let page = html;
  for (const language of APP_LANGUAGES) {
    const help = data[language];
    if (help === undefined) throw new Error(`The help has no data for the app language ${language}.`);
    const next = insertDataBlock(page, `${HELP_BLOCK_PREFIX}${language}`, JSON.stringify(help));
    bytes[language] = utf8Length(next) - utf8Length(page);
    page = next;
  }
  return { html: page, bytes };
}

/**
 * The page with one non-executed data block `<script type="application/json" id="help-<language>">` per app
 * language, before `</body>`. The JSON is compact; `insertDataBlock` escapes every `<`, so no text can end the element.
 */
export function embedHelp(html: string, data: Record<string, HelpData>): string {
  return embed(html, data).html;
}

/**
 * Builds the help from the sources and embeds its data blocks, in the build and on the dev server. Like the example
 * plan, it runs after the other page transforms, and the CSP hashes skip the blocks (they don't execute). An error
 * in the help fails the build, or shows the dev server's overlay; a change under docs/user/ reloads the dev page.
 */
export function helpBlocks(): Plugin {
  let config: ResolvedConfig | undefined;
  return {
    name: "restlos:help-data",
    configResolved(resolved) {
      config = resolved;
    },
    configureServer(server) {
      const folder = `${server.config.root}/${USER_DOCS}`;
      server.watcher.add(folder);
      server.watcher.on("all", (_event, path) => {
        if (path.replaceAll("\\", "/").startsWith(`${folder}/`)) server.ws.send({ type: "full-reload" });
      });
    },
    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (config === undefined) throw new Error("The page is transformed before the config is resolved.");
        const { data, errors, warnings } = buildHelp(await readHelpInput(config.root));
        if (warnings.length > 0) config.logger.warn(warnings.join("\n"));
        if (errors.length > 0) throw new Error(`The help has ${String(errors.length)} error(s):\n${errors.join("\n")}`);
        const { html: page, bytes } = embed(html, data);
        if (config.command === "build") {
          const sizes = APP_LANGUAGES.map((language) => `${HELP_BLOCK_PREFIX}${language} ${((bytes[language] ?? 0) / 1024).toFixed(1)} KB`);
          config.logger.info(`Help data blocks: ${sizes.join(", ")}`);
        }
        return page;
      },
    },
  };
}
