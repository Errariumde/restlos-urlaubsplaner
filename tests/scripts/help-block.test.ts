// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Plugin, ResolvedConfig, ViteDevServer } from "vite";
import { describe, expect, it } from "vitest";
import { buildHelp } from "../../scripts/build/help/build.ts";
import { embedHelp, HELP_BLOCK_PREFIX, helpBlocks } from "../../scripts/build/help/plugin.ts";
import { readHelpInput } from "../../scripts/build/help/sources.ts";
import { scriptHashes } from "../../scripts/build/html.ts";
import type { HelpData } from "../../src/ui/help/tree.ts";

const PAGE = `<html><head><meta charset="utf-8"></head><body><div id="app"></div><script type="module">a()</script></body></html>`;

/** The text of a language's data block, as the page reads it with `textContent`. */
function blockText(html: string, language: string): string {
  const match = new RegExp(`<script type="application/json" id="${HELP_BLOCK_PREFIX}${language}">([\\s\\S]*?)</script>`).exec(html);
  if (!match?.[1]) throw new Error(`no data block for ${language}`);
  return match[1];
}

function dataOf(text: string): HelpData {
  return {
    topics: { privacy: { id: "privacy", quadrant: "reference", title: "Privacy", body: [{ kind: "paragraph", children: [{ kind: "text", text }] }] } },
    order: ["privacy"],
    aliases: {},
  };
}

/** Runs the plugin's page transform on PAGE, with the sources at `root`. */
async function transform(root: string): Promise<string> {
  const plugin: Plugin = helpBlocks();
  const logger = { info: () => undefined, warn: () => undefined };
  (plugin.configResolved as (config: ResolvedConfig) => void)({ root, command: "build", logger } as unknown as ResolvedConfig);
  const hook = plugin.transformIndexHtml as { order: string; handler: (html: string) => Promise<string> };
  expect(hook.order).toBe("post");
  return hook.handler(PAGE);
}

describe("the help data blocks", () => {
  it("embeds one block per app language before </body>", async () => {
    const { data, errors } = buildHelp(await readHelpInput("."));
    expect(errors).toEqual([]);
    const html = embedHelp(PAGE, data);
    for (const language of ["de", "en"]) {
      expect(html.indexOf(`id="${HELP_BLOCK_PREFIX}${language}"`)).toBeGreaterThan(0);
      expect(html.indexOf(`id="${HELP_BLOCK_PREFIX}${language}"`)).toBeLessThan(html.indexOf("</body>"));
      expect(JSON.parse(blockText(html, language))).toEqual(data[language]);
      expect(blockText(html, language)).not.toContain("\n");
    }
    expect(await transform(".")).toBe(html);
  });

  it("can't end its script element", () => {
    const text = "</script><script>alert(1)</script><!-- x </SCRIPT >";
    const html = embedHelp(PAGE, { de: dataOf(text), en: dataOf(text) });
    for (const language of ["de", "en"]) {
      expect(blockText(html, language)).not.toContain("<");
      expect(JSON.parse(blockText(html, language))).toEqual(dataOf(text));
    }
    // Still exactly three script elements: the module and the two data blocks.
    expect(html.match(/<script\b/g)).toHaveLength(3);
  });

  it("gets no CSP hash", () => {
    expect(scriptHashes(embedHelp(PAGE, { de: dataOf("x"), en: dataOf("y") }))).toEqual(scriptHashes(PAGE));
  });

  it("fails with every error line", async () => {
    const root = mkdtempSync(join(tmpdir(), "restlos-help-"));
    try {
      // A broken page, and a page without its twin, its place in the order and the topic it links to.
      const english = "docs/user/en/reference";
      const files: Record<string, string> = {
        [`${english}/privacy.md`]: "# Privacy\n\n<b>raw</b>\n",
        [`${english}/other.md`]: "# Other\n\nSee [nothing](nothing).\n",
        "docs/user/help.json": JSON.stringify({ order: ["privacy"], aliases: {} }),
        "docs/user/sync.json": "{}\n",
        "src/ui/i18n/en.json": readFileSync("src/ui/i18n/en.json", "utf8"),
        "src/ui/i18n/de.json": readFileSync("src/ui/i18n/de.json", "utf8"),
      };
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
      }
      const { errors } = buildHelp(await readHelpInput(root));
      expect(errors.length).toBeGreaterThan(2);
      const failure = await transform(root).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(failure).toBeInstanceOf(Error);
      for (const line of errors) expect((failure as Error).message).toContain(line);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reloads the dev page in full on a change under docs/user/ only", () => {
    const watched: string[] = [];
    const sent: unknown[] = [];
    let listener: ((event: string, path: string) => void) | undefined;
    const server = {
      config: { root: "/project" },
      watcher: {
        add: (path: string) => watched.push(path),
        on: (event: string, callback: (event: string, path: string) => void) => {
          expect(event).toBe("all");
          listener = callback;
        },
      },
      ws: { send: (message: unknown) => sent.push(message) },
    };
    (helpBlocks().configureServer as (server: ViteDevServer) => void)(server as unknown as ViteDevServer);
    expect(watched).toEqual(["/project/docs/user"]);
    listener!("change", "/project/src/ui/app.ts");
    listener!("change", "/project/docs/user-guide.md");
    expect(sent).toEqual([]);
    listener!("change", "/project/docs/user/en/reference/privacy.md");
    listener!("add", "/project/docs/user/help.json");
    expect(sent).toEqual([{ type: "full-reload" }, { type: "full-reload" }]);
  });
});
