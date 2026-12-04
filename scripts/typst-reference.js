// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Developer command: rewrites the field table of docs/dev/en/reference/typst-data.md from the schema of the data the
// Typst templates read, and the starter template's data in both languages from the example plan.
// Usage: npm run reference:typst
/* global console */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { withReference } from "../src/ui/print/typst/schema.ts";
import { starterData, starterDataPath } from "./typst-starter.ts";

/** Writes `text` to `path` unless the file holds it already, and says which. */
function write(path, text) {
  if (existsSync(path) && readFileSync(path, "utf8") === text) console.log(`${path} is current.`);
  else {
    writeFileSync(path, text);
    console.log(`${path} rewritten.`);
  }
}

const PAGE = "docs/dev/en/reference/typst-data.md";
write(PAGE, withReference(readFileSync(PAGE, "utf8")));
for (const language of ["de", "en"]) write(starterDataPath(language), starterData(language));
