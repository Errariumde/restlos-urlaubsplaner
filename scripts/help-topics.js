// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Developer command: writes the generated module of the help's topic IDs and anchors, src/ui/help/topics.ts, from the
// English pages under docs/user/en/ (docs/dev/en/reference/help.md, "Topic IDs"). It writes nothing while the help has
// an error.
// Usage: npm run help:topics
/* global console, process, URL */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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
if (warnings.length > 0) console.warn(warnings.join("\n"));
if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\n${TOPICS_FILE} not written: ${String(errors.length)} error(s) in the help.`);
  process.exit(1);
}
const text = topicsModule(data.en);
const path = join(root, TOPICS_FILE);
if (existsSync(path) && readFileSync(path, "utf8") === text) console.log(`${TOPICS_FILE} is current.`);
else {
  writeFileSync(path, text);
  console.log(`${TOPICS_FILE} rewritten.`);
}
