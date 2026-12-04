// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The build puts the page's scripts and the engine worker's code into the HTML file, and the worker's build fails
// when its code holds `<script`, `</script` or `<!--`, in any case, which would end or change the page's inline
// script (docs/dev/en/reference/architecture.md, "Single-file build"; `SCRIPT_BREAKER` in scripts/build/vite-restlos.ts).
// The same check refuses `fetch(` in `.ts` and `.svelte` files, which e2e/shell.spec.ts refuses in the built file.
// Only the e2e tests build, so this check finds the three sequences in the text of every `.ts` file under src/ first.
// A source file that needs one writes it so that no literal holds it, as a character comparison or a regex class:
// a minifier folds "<" + "!--" back into one literal. Run through `npm run check` (scripts/check-references.js).

import type { TextFile } from "./reference-rules.ts";

/** The three sequences, in any case. */
const BREAKER = /<!--|<\/?script/gi;

/** The text e2e/shell.spec.ts refuses in the built file; a minifier keeps property and private names, so any `fetch(` counts. */
const FETCH_CALL = /fetch\(/;

/**
 * One error per line of a `.ts` file under src/ that holds `<script`, `</script` or `<!--`, in any case, and one per
 * line of a `.ts` or `.svelte` file under src/ that holds `fetch(`.
 */
export function checkInlineScripts(files: readonly TextFile[]): string[] {
  const errors: string[] = [];
  for (const { path, text } of files) {
    if (!path.startsWith("src/")) continue;
    const isTs = path.endsWith(".ts");
    if (!isTs && !path.endsWith(".svelte")) continue;
    text.split("\n").forEach((line, index) => {
      if (FETCH_CALL.test(line)) errors.push(`${path}:${String(index + 1)}: fetch( is refused: e2e/shell.spec.ts fails when the built file holds it, because no code path may reach the network; a minifier keeps method and property names, so rename the identifier (e.g. storedTemplate, downloadOwn).`);
      if (!isTs) return;
      const found = [...line.matchAll(BREAKER)].map((match) => match[0]);
      if (found.length === 0) return;
      errors.push(`${path}:${String(index + 1)}: ${found.join(", ")} would break the page's inline script once built; write it so that no literal holds it, as a character comparison (text[at] === "<" && text.startsWith("!--", at + 1)) or a regex class (/<[!]--/). A minifier folds string concatenation back into one literal.`);
    });
  }
  return errors;
}
