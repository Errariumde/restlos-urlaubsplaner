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

  it("still forbids Node modules in the reader and the engine", async () => {
    const code = 'import { readFileSync } from "node:fs";';
    expect(await reported("src/import/ical/read.ts", code)).toEqual(["no-restricted-imports"]);
    expect(await reported("src/engine/file/ics.ts", code)).toEqual(["no-restricted-imports"]);
  });
});
