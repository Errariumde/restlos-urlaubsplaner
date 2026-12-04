// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help data of the page: the build's JSON data block of each language (docs/dev/en/reference/help.md,
// "Build and data"), read on first use and kept.

import type { HelpData } from "./tree.ts";

/** The prefix of the blocks' ids, `HELP_BLOCK_PREFIX` in scripts/build/help/plugin.ts. */
const HELP_BLOCK_PREFIX = "help-";

const kept = new Map<string, HelpData | undefined>();

/**
 * Logs the message as text first, so that every browser's console shows which block it is (Firefox reports
 * a logged `Error` alone as the text "Error"), and an error with it, its stack and its cause, after it.
 */
function logError(message: string, cause?: unknown): void {
  console.error(message, new Error(message, { cause }));
}

/** The block's help data, or undefined with one logged error when the block is missing or isn't a JSON object. */
function read(language: "de" | "en"): HelpData | undefined {
  const id = `${HELP_BLOCK_PREFIX}${language}`;
  const text = document.getElementById(id)?.textContent;
  if (!text) {
    logError(`The page has no #${id} data block.`);
    return undefined;
  }
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data === "object" && data !== null && !Array.isArray(data)) return data as HelpData;
    logError(`The #${id} data block isn't a JSON object.`);
  } catch (error) {
    logError(`The #${id} data block isn't valid JSON.`, error);
  }
  return undefined;
}

/** The help data of the language, parsed from the page's block on the first call and kept, also when it is missing. */
export function helpData(language: "de" | "en"): HelpData | undefined {
  if (!kept.has(language)) kept.set(language, read(language));
  return kept.get(language);
}
