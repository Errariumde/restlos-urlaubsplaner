// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Checks the help's sources (docs/dev/en/reference/help.md, "The checks"): every page under docs/user/, help.json and
// the sync file, and that src/ui/help/topics.ts is the module the English pages give.
// It checks the pages readHelpInput reads, the same ones the build reads.
// Run through `npm run check`.
/* global console, process, URL */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildHelp } from "./build/help/build.ts";
import { HelpSourceError, readHelpInput } from "./build/help/sources.ts";
import { TOPICS_FILE, topicsModule } from "./build/help/topics.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

let input;
try {
  input = await readHelpInput(root);
} catch (error) {
  if (!(error instanceof HelpSourceError)) throw error;
  console.error(error.message);
  process.exit(1);
}
const { data, errors, warnings } = buildHelp(input);
const path = join(root, TOPICS_FILE);
if (errors.length === 0 && (!existsSync(path) || readFileSync(path, "utf8") !== topicsModule(data.en))) {
  errors.push(`${TOPICS_FILE}: a module that isn't the one the English pages give; run npm run help:topics.`);
}
if (warnings.length > 0) console.warn(warnings.join("\n"));
if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\n${String(errors.length)} error(s) in the help.`);
  process.exit(1);
}
console.log(warnings.length > 0 ? `The help passes the checks, with ${String(warnings.length)} warning(s).` : "The help passes the checks.");
