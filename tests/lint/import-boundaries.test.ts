// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { ESLint, Linter } from "eslint";
import { describe, expect, it } from "vitest";

async function reported(path: string, code: string): Promise<(string | null)[]> {
  const rule = ((await new ESLint().calculateConfigForFile(path)) as Linter.Config).rules?.["no-restricted-imports"];
  if (rule === undefined) return [];
  const messages = new Linter().verify(code, [{ languageOptions: { sourceType: "module" }, rules: { "no-restricted-imports": rule } }]);
  return messages.map((message) => message.ruleId);
}

describe("import boundaries", () => {
  it("keeps markdown-it and scripts/ out of every module under src/", async () => {
    const code = 'import MarkdownIt from "markdown-it"; import { convertPage } from "../../../scripts/build/help/convert.ts"; import { x } from "markdown-it/lib/token.mjs";';
    for (const path of ["src/ui/help/HelpDialog.svelte", "src/ui/help/data.ts", "src/ui/worker/session.ts", "src/engine/days.ts", "src/export/text.ts", "src/import/ical/read.ts"]) {
      expect(await reported(path, code), path).toEqual(["no-restricted-imports", "no-restricted-imports", "no-restricted-imports"]);
    }
    expect(await reported("src/ui/help/data.ts", 'import { x } from "./tree.ts";')).toEqual([]);
  });

  it("allows ical.js only in the iCal reader", async () => {
    const code = 'import ICAL from "ical.js";';
    expect(await reported("src/import/ical/read.ts", code)).toEqual([]);
    expect(await reported("src/engine/file/ics.ts", code)).toEqual(["no-restricted-imports"]);
    expect(await reported("src/ui/files/opening.ts", code)).toEqual(["no-restricted-imports"]);
  });

  it("keeps the engine from importing the reader", async () => {
    expect(await reported("src/engine/file/ics.ts", 'import { readIcs } from "../../import/ical/read";')).toEqual(["no-restricted-imports"]);
    expect(await reported("src/ui/worker/session.ts", 'import { readIcs } from "../../import/ical/read";')).toEqual([]);
  });

  it("keeps the page from importing the reader, and lets the worker import it", async () => {
    const code = 'import { readIcs } from "../../import/ical/read";';
    expect(await reported("src/ui/files/opening.ts", code)).toEqual(["no-restricted-imports"]);
    expect(await reported("src/ui/plan/sources/SourcesDialog.svelte", 'import { readIcs } from "../../../import/ical/read";')).toEqual([
      "no-restricted-imports",
    ]);
    expect(await reported("src/ui/worker/client.ts", 'import { readIcs } from "../../import/ical";')).toEqual(["no-restricted-imports"]);
    for (const path of ["src/ui/worker/session.ts", "src/ui/worker/serve.ts", "src/ui/worker/engine-worker.ts"]) {
      expect(await reported(path, code)).toEqual([]);
    }
    expect(await reported("src/ui/files/opening.ts", 'import ICAL from "ical.js";')).toEqual(["no-restricted-imports"]);
    expect(await reported("src/ui/files/opening.ts", 'import { readFileSync } from "node:fs";')).toEqual(["no-restricted-imports"]);
  });

  it("lets the calendar file's writer import the engine and the zones, and neither ical.js, the rest of the reader nor the UI", async () => {
    const path = "src/export/ics/write.ts";
    expect(await reported(path, 'import { utcFromWall } from "../../import/ical/zone";')).toEqual(["no-restricted-imports"]);
    expect(await reported("src/export/ics/place.ts", 'import { minutesOf } from "./clock"; import { formatWeight } from "../../engine/weight";')).toEqual([]);
    expect(await reported("src/export/ics/clock.ts", 'import { utcFromWall } from "../../import/ical/zone";')).toEqual([]);
    for (const module of ["ical.js", "../../import/ical/read", "../../import/ical", "../../ui/files/names", "node:fs"]) {
      expect(await reported(path, `import { x } from "${module}";`)).toEqual(["no-restricted-imports"]);
    }
    expect(await reported("src/engine/file/ics.ts", 'import { writeIcs } from "../../export/ics/write";')).toEqual(["no-restricted-imports"]);
    expect(await reported("src/engine/file/ics.ts", 'import { icsEvents } from "../export/ics-events";')).toEqual([]);
  });

  it("lets the page import the calendar file's text and ids, and neither its placing nor its clock times", async () => {
    const path = "src/ui/export/ics-file.ts";
    for (const module of ["write.ts", "text.ts", "stamp.ts", "uid.ts"]) expect(await reported(path, `import { x } from "../../export/ics/${module}";`)).toEqual([]);
    for (const module of ["ics/place.ts", "ics/place", "ics/clock.ts", "ics/clock"]) {
      expect(await reported(path, `import { x } from "../../export/${module}";`)).toEqual(["no-restricted-imports"]);
      expect(await reported("src/ui/worker/session.ts", `import { x } from "../../export/${module}";`)).toEqual([]);
    }
    // Any other module of the writer, a new one too, and other spellings of them.
    for (const module of ["ics", "ics/", "ics/new.ts", "ics/./place.ts", "ics/../ics/clock", "./ics/place", "x/../ics/place.ts", "/ics/place.ts", "ics/write.ts/../place.ts", "ics/place.js"]) {
      expect(await reported(path, `import { x } from "../../export/${module}";`), module).toEqual(["no-restricted-imports"]);
    }
    expect(await reported("src/ui/App.svelte", 'import { x } from "../export/ics/place.ts";')).toEqual(["no-restricted-imports"]);
    // The page's own modules of the export.
    expect(await reported("src/ui/App.svelte", 'import { x } from "./export/ics-dialog.svelte.ts"; import Y from "./export/IcsDialog.svelte";')).toEqual([]);
    for (const module of ["./place", "./place.ts", "././place.ts", "../ics/place", "../../export/ics/clock.ts", "./clock.js", ".//clock"]) {
      for (const text of ["write", "text", "stamp", "uid"]) {
        expect(await reported(`src/export/ics/${text}.ts`, `import { x } from "${module}";`), module).toEqual(["no-restricted-imports"]);
      }
    }
    expect(await reported("src/export/ics/place.ts", 'import { utcSpan } from "./clock";')).toEqual([]);
  });

  it("keeps the engine from importing any of src/export/, and lets it import its own src/engine/export/", async () => {
    for (const module of ["../../export/typst/json", "../../export/text", "../../export/ics/write.ts", "../../export", "./../../export/new"]) {
      expect(await reported("src/engine/file/ics.ts", `import { x } from "${module}";`), module).toEqual(["no-restricted-imports"]);
    }
    for (const module of ["../export/typst/json", "../export/text.ts", "../export", "./../export/ics/write"]) {
      expect(await reported("src/engine/days.ts", `import { x } from "${module}";`), module).toEqual(["no-restricted-imports"]);
    }
    expect(await reported("src/engine/file/edit.ts", 'import { sourceEvents } from "../export/source-events";')).toEqual([]);
    expect(await reported("src/engine/days.ts", 'import { sourceEvents } from "./export/source-events";')).toEqual([]);
  });

  it("lets the Typst export writers import the engine and the shared text, and neither the reader, the placing, the clock nor the UI", async () => {
    const path = "src/export/typst/json.ts";
    for (const module of ["../text", "../text.ts", "./zip", "../../engine/file/text", "../ics/write"]) {
      expect(await reported(path, `import { x } from "${module}";`), module).toEqual([]);
    }
    for (const module of ["../ics/place", "../ics/place.ts", "../ics/clock", "./../ics/clock.ts", "../../import/ical/zone", "../../import/ical/read", "../../import/ical", "../../ui/files/names", "ical.js", "node:fs"]) {
      expect(await reported(path, `import { x } from "${module}";`), module).toEqual(["no-restricted-imports"]);
    }
  });

  it("keeps the shared text free of the calendar file's placing and clock times", async () => {
    for (const module of ["./ics/place", "./ics/clock.ts", "../import/ical/zone"]) {
      expect(await reported("src/export/text.ts", `import { x } from "${module}";`), module).toEqual(["no-restricted-imports"]);
    }
  });

  it("still forbids Node modules in the reader and the engine", async () => {
    const code = 'import { readFileSync } from "node:fs";';
    expect(await reported("src/import/ical/read.ts", code)).toEqual(["no-restricted-imports"]);
    expect(await reported("src/engine/file/ics.ts", code)).toEqual(["no-restricted-imports"]);
  });
});
