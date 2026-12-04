<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Bundled Rule Sets: Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The six example rule sets that New will offer are checked against their sources (issue 0016, verify the example file interpretations) and embedded in the page as the JSON data block `rule-sets`.

**Architecture:** Three data tasks correct and re-check the files in `examples/rules/` by their how-to, each changed file with `revision` + 1; one build task adds `BUNDLED_RULE_SETS` and a Vite plugin beside `exampleData` that embeds the six files through `insertDataBlock`, with tests and the docs that describe files and build. No UI change.

**Tech Stack:** JSON rule set files, Vitest, Vite plugins in TypeScript (`scripts/build/vite-restlos.ts`), Markdown docs.

**Spec:** `docs/superpowers/specs/2026-12-01-bundled-rule-sets-design.md` ("Plans" item 1, "The bundled rule sets", "Issue 0016", "Docs"). Sources and quotes: `docs/superpowers/specs/2026-12-01-bundled-rule-sets-research.md`.

## Global Constraints

- Branch `bundled-rule-sets-data` in `/home/ai/Projekte/restlos-urlaubsplaner`; no other branch, no worktree.
- The how-to `docs/dev/en/howto/holiday-data.md`, "Rule sets that come with restlos" (renamed "Example rule sets" in Task 4): open every link before citing it and set its `checked` to the ISO date it was opened; replace a link that can't be opened with an official one that can; write no rule that goes beyond what its basis supports. Quote only what the opened page says; a quote from a fetch tool is compared with the page or PDF text before it goes into a file.
- `file-format.md`, "Contract": `contract.name` holds the year of the version; `description` has German and English, names who the rule set is for and what the model can't express, and ends with the warning sentence the test pins ("Es gibt keine Gewähr, dass die Regeln stimmen, vollständig oder aktuell sind." / "There is no guarantee that these rules are correct, complete or up to date."). References need `title`, `version`, `url` (`https://`) and `checked`.
- Every example rule set that changes gets `revision` + 1 in the same commit. `beispiel-gmbh.regeln.json` changes only when one of its links is broken: the built-in example plan and many e2e tests are made from its revision 1, byte for byte (`tests/examples/plans.test.ts`).
- Files are written canonically: `writeFile` of the read file gives the file text again (the test in `tests/examples/rule-sets.test.ts` enforces it); use `npm run plan -- <file>` to see what the engine reads.
- No engine, file-format or UI change; no new npm package; no perf baseline change.
- Docs: reference states facts about what is built, explanation gives reasons; no pointers to reviews, sessions, plans or `docs/superpowers/`; docs never cite `docs/SPEC.md`; an issue number carries a short description; developer docs in English.
- Commands: npm scripts only, never `npx`, `npm exec` or `node_modules/.bin`; one check or test suite at a time, `free -m` first, no start under 3 GB available. `npm run check:fast` before each commit of a task, `npm run check` before its last.
- Git: `git add` in its own Bash call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. A file changed without `revision` + 1: a plan made from revision 1 would then see the changed file as `same` and never take the change. The reviewer of each data task compares `git diff` of every changed file with its `revision` line.
2. A reference whose `version` or quote no longer matches the opened source (a newer agreement under the same link, or a quote copied from a summary): the reviewer re-opens at least one link per changed file and compares the cited paragraph.
3. A rule set that keeps reading but changes what it computes for a common case, such as 24 and 31 December on a Saturday: Task 1 pins Saturday 24 December (2033) as half a day; the hand-computed tests of `tests/examples/rule-sets.test.ts` stay green for every other file.
4. The dev server or the gallery without the `rule-sets` block: New's list in the next plan would be empty there only. Task 4 tests that both plugin lists contain the plugin.
5. A text in a rule set that could end the data block's `<script>` element, such as `</script>` or `<!--` in a description: Task 4 tests the escaping with such a value.

---

### Task 1: Metall-Elektro BW without the Saturday rules

Issue 0016, point 1. `examples/rules/metall-elektro-bw.regeln.json` loses `saturday-before-christmas` and `saturday-before-new-year`; the 24 and 31 December rules keep `sat` in their `weekdays`.

**Files:**
- Modify: `examples/rules/metall-elektro-bw.regeln.json`
- Test: `tests/examples/rule-sets.test.ts` (the test "Metall-Elektro BW, Mon–Sat week, 2028: …", about line 121)

**Interfaces:**
- Consumes: the helpers `run`, `required`, `listed`, `year`, `MON_SAT` of `tests/examples/rule-sets.test.ts` and `tests/examples/helpers.ts`.
- Produces: the file at `revision` 2 with two rules, `christmas-eve` and `new-years-eve`.

- [x] **Step 1: Turn the 2028 test into its opposite**

Rename it "Metall-Elektro BW, Mon–Sat week, 2028: the Saturdays before a Sunday 24 and 31 Dec are full working days" and replace its assertions, with a comment that § 27 and § 35.4 of the MTV name 24 and 31 December themselves and a Saturday before a Sunday is not "unmittelbar vor" the holiday:

```ts
const result = run("metall-elektro-bw", { state: "BW", week: MON_SAT, range: year(2028), allowance: "30", days: [] });
expect(required(result, "2028-12-23")).toEqual({ value: 480, freePart: "end", by: "workWeek" });
expect(required(result, "2028-12-30")).toEqual({ value: 480, freePart: "end", by: "workWeek" });
expect(required(result, "2028-12-24").value).toBe(0);
expect(required(result, "2028-12-31").value).toBe(0);
expect(listed(result)).toEqual([]);
// A Saturday 24 or 31 December is itself the Werktag right before the holiday: 2033.
const saturday = run("metall-elektro-bw", { state: "BW", week: MON_SAT, range: year(2033), allowance: "30", days: [] });
expect(required(saturday, "2033-12-24")).toEqual({ value: 240, freePart: "end", by: "ruleAtMost" });
expect(required(saturday, "2033-12-31")).toEqual({ value: 240, freePart: "end", by: "ruleAtMost" });
```

Keep the 2027 assertions that follow (Thu 23 Dec full, Fri 24 Dec half). If `listed(result)` for 2028 is not `[]` once the rules are gone, work out the value by hand and write the reasoning in the comment.

- [x] **Step 2: Run it to verify it fails**

Run: `npm test -- tests/examples/rule-sets.test.ts`
Expected: FAIL on `2028-12-23` (`value: 240, by: "ruleAtMost"` received).

- [x] **Step 3: Change the file**

Open the MTV (the reference `mtv`'s `url`) and check § 27 Abs. 1 and 3 and § 35.4 against the research. Then: remove the two Saturday rules; in both descriptions replace the sentence on the Sunday case with one that says that when Christmas Eve or New Year's Eve is a Sunday, the MTV's wording gives no earlier end on the Saturday before (§ 27 and § 35.4 name 24 and 31 December themselves), to be checked for the workplace; set the reference's `checked` to the day it was opened; set `revision` to 2. Keep the order of keys and the canonical layout (`npm run plan -- examples/rules/metall-elektro-bw.regeln.json` reads it).

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/examples`
Expected: PASS, including "loads with an empty report and is written canonically" and "names its basis" for this file.

- [x] **Step 5: Run `npm run check:fast`**

Expected: exit 0.

- [x] **Step 6: Commit**

```bash
git add examples/rules/metall-elektro-bw.regeln.json tests/examples/rule-sets.test.ts
```
```bash
git commit -m "Drop the Saturday rules of the Metall-Elektro BW rule set" -m "The MTV's § 27 and § 35.4 name 24 and 31 December themselves; a Saturday before a Sunday 24 or 31 December gets no earlier end (issue 0016, verify the example file interpretations)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Versicherungen on the MTV of November 2026, Karneval renamed and citing IHK Köln

Issue 0016, points 2, 3 and 5.

**Files:**
- Modify: `examples/rules/versicherungen.regeln.json`, `examples/rules/karneval-rheinland.regeln.json`
- Test: `tests/examples/rule-sets.test.ts` (no new test; the file checks and the hand-computed Versicherungen and Karneval tests must stay green)

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: both files at `revision` 2.

- [x] **Step 1: Versicherungen**

Open `https://www.agv-vers.de/tarifvertraege` and the MTV "in der seit 3. November 2026 geltenden Fassung" (`https://www.agv-vers.de/fileadmin/doc/tarifvertraege_downloads/tarifvertraege/MTV_20261103.pdf`). Compare § 11 Ziff. 1, § 12 Ziff. 1 and 2 and § 13 Ziff. 1 with the quotes in the file's rule notes and description. If they read the same: the reference `mtv` gets that `url`, its `version` "in der seit 3. November 2026 geltenden Fassung" / "as in force since 3 November 2026", and `checked`; the description's "in der Fassung vom Mai 2026" / its English follows; the name stays "Versicherungen (MTV 2026)". Add to both descriptions one sentence, after the advice to keep Saturday at 0: whoever works on Saturday in place of another weekday under a works agreement enters the Saturday as a working day and that weekday as free. If a paragraph reads differently, change the rule or note that quotes it, by the how-to's rules. Set `revision` to 2.

- [x] **Step 2: Karneval**

Open the IHK Köln page "Rosenmontag – Feiertag im Rheinland?" (`https://www.ihk.de/koeln/hauptnavigation/recht-steuern/rosenmontag-5204174`) and check that it says that neither Weiberfastnacht nor Rosenmontag is a public holiday and that employment contracts, works agreements or collective agreements often settle the question. Then: the name becomes "Karneval im Rheinland (betriebliche Praxis, Vorschlag, Stand 2026)" / "Carnival in the Rhineland (company practice, suggestion, as of 2026)"; a reference `ihk-koeln` is added after the existing two, with `title` "IHK Köln: „Rosenmontag – Feiertag im Rheinland?“", `version` saying the page has no date (German and English, as the other references write theirs), the `url` and `checked`; both rules, `weiberfastnacht` and `rosenmontag`, cite it after their current references. Open the two existing references again and set their `checked`; set `revision` to 2. If the page doesn't open, leave it out and say so in issue 0016's point 5 in Task 3.

- [x] **Step 3: Run the tests**

Run: `npm test -- tests/examples`
Expected: PASS.

- [x] **Step 4: Run `npm run check:fast`**

Expected: exit 0.

- [x] **Step 5: Commit**

```bash
git add examples/rules/versicherungen.regeln.json examples/rules/karneval-rheinland.regeln.json
```
```bash
git commit -m "Move the Versicherungen rule set to the MTV of November 2026 and cite IHK Köln for carnival" -m "The MTV's §§ 12 and 13 read as before; the description says how a swapped Saturday is entered. The carnival rule set is named a suggestion as of 2026 and cites the IHK Köln page on Rosenmontag (issue 0016, verify the example file interpretations)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Re-check the remaining references and close issue 0016

**Files:**
- Modify: `examples/rules/banken.regeln.json`, `examples/rules/bauhauptgewerbe.regeln.json`, `examples/rules/oeffentlicher-dienst.regeln.json`; `examples/rules/beispiel-gmbh.regeln.json` and the plans made from it only if one of its links is broken
- Modify: `issues/0016-verify-the-example-file-interpretations.md`
- Modify: `docs/superpowers/specs/2026-12-01-bundled-rule-sets-design.md` (a section "Calls made while building Plan 1 (data)" at its end)
- Test: `tests/examples/rule-sets.test.ts` (existing tests)

**Interfaces:**
- Consumes: Tasks 1 and 2's files, unchanged here.
- Produces: every reference of the six files to be bundled opened on the day of this task, with its `checked`.

- [x] **Step 1: Open every reference of `banken`, `bauhauptgewerbe` and `oeffentlicher-dienst`**

For each: open the `url`, find the cited paragraph, compare it with the rule's note, and set `checked`. A newer version of the basis under another link (the issuer's own download page first) replaces `url` and `version` once its cited paragraph is read; when it changes what a rule does, the rule follows, and what the model can't express goes into the description's "Nicht abgebildet" / "Not modelled". TV-H: find the latest consolidated text (the Hessian interior ministry publishes the agreements and their amendments) and check § 6 Abs. 3 in it; the name keeps the year of the version it then cites. Every changed file gets `revision` 2, and its name keeps the year of its version.

- [x] **Step 2: Open the two links of `beispiel-gmbh`**

Only when one is broken, replace it by the how-to and follow the change through `examples/plans/beispiel-gmbh-2027.urlaub.json` and every test that pins its revision (`tests/examples/plans.test.ts`, the e2e specs that import the file); otherwise leave the file as it is.

- [x] **Step 3: Run the tests**

Run: `npm test -- tests/examples`
Expected: PASS. A hand-computed test that changes because a basis changed gets its new value worked out by hand, with the reasoning in its comment.

- [x] **Step 4: Close issue 0016**

Tick each criterion with its outcome in one line: point 1 corrected (Task 1), point 2 confirmed and the source moved to the MTV of 3 November 2026 (Task 2), point 3 renamed (Task 2), point 4 confirmed from the Bavarian State Office for Statistics (the 2025 yearbook's map on the Census 2022 basis shows the city of Augsburg as a community with 15 August as a public holiday; the plans keep `assumption: true`), point 5 cited (Task 2), and the last point met because the app offers no rule set yet. Set `status: done`, `closed:` to today's date and keep `branch: wp-bundled-rule-sets`.

- [x] **Step 5: Record the calls in the design**

Add "### Calls made while building Plan 1 (data)" at the end of the design's "Calls" section: `beispiel-gmbh` keeps its `checked` dates and revision 1 unless a link is broken, because the built-in example plan and the e2e tests are made from it byte for byte (it is not bundled); and one line for each newer basis taken over in Step 1, or "no newer basis found" with the date.

- [x] **Step 6: Run `npm run check`**

Expected: exit 0 (the perf gate skips: no file it loads changed).

- [x] **Step 7: Commit**

```bash
git add examples/rules issues/0016-verify-the-example-file-interpretations.md docs/superpowers/specs/2026-12-01-bundled-rule-sets-design.md
```
```bash
git commit -m "Re-check the sources of the example rule sets and close issue 0016" -m "Every reference of the six rule sets that New will offer was opened again; issue 0016 (verify the example file interpretations) is done." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The `rule-sets` data block

**Files:**
- Modify: `scripts/build/vite-restlos.ts` (after `exampleData`, and `restlos()` / `restlosGallery()`)
- Create: `tests/scripts/rule-sets-block.test.ts`
- Modify: `tests/examples/rule-sets.test.ts` (the "files" describe block)
- Modify: `docs/dev/en/reference/architecture.md` ("Single-file build", "Inlined"), `docs/dev/en/reference/file-format.md` (lines 101–108 and 668), `docs/dev/en/howto/holiday-data.md` ("Rule sets that come with restlos"), `docs/dev/en/howto/release.md` (step 3), `docs/dev/en/reference/test-strategy.md` (row "Examples"), `docs/dev/en/explanation/goals-and-scope.md` (line 25)

**Interfaces:**
- Consumes: the six files after Tasks 1–3.
- Produces, in `scripts/build/vite-restlos.ts`, for the next plan's page code and tests:
  - `export const RULE_SETS_BLOCK_ID = "rule-sets";`
  - `export const RULE_SETS_DIR = "examples/rules";`
  - `export const BUNDLED_RULE_SETS: readonly string[] = ["banken", "bauhauptgewerbe", "karneval-rheinland", "metall-elektro-bw", "oeffentlicher-dienst", "versicherungen"];` (file names without `.regeln.json`, sorted)
  - `export function embedRuleSets(html: string, files: readonly { readonly key: string; readonly text: string }[]): string`: one data block with the JSON array `[{ "key": …, "file": <the parsed file> }, …]` in the given order, written compactly through `insertDataBlock`; a text that isn't JSON throws `SyntaxError`.
  - the plugin `ruleSetData()`, `name: "restlos:rule-set-data"`, which reads `${root}/${RULE_SETS_DIR}/${key}.regeln.json` for each key in order in `transformIndexHtml` (`order: "post"`, as `exampleData`), listed after `exampleData()` in both `restlos()` and `restlosGallery()`.

- [x] **Step 1: Write the failing tests**

`tests/scripts/rule-sets-block.test.ts`, on the pattern of `tests/scripts/example-block.test.ts` (same `PAGE`, a `blockText` for `RULE_SETS_BLOCK_ID`):

```ts
it("carries the bundled rule sets in their order, compact and unchanged in content", () => {
  const files = BUNDLED_RULE_SETS.map((key) => ({ key, text: readFileSync(`${RULE_SETS_DIR}/${key}.regeln.json`, "utf8") }));
  const html = embedRuleSets(PAGE, files);
  expect(html.indexOf(`id="${RULE_SETS_BLOCK_ID}"`)).toBeLessThan(html.indexOf("</body>"));
  expect(JSON.parse(blockText(html))).toEqual(files.map(({ key, text }) => ({ key, file: JSON.parse(text) })));
  expect(blockText(html)).not.toContain("\n");
});
it("can't end its script element or open a comment", () => { /* a file text whose name is "</script><script>alert(1)</script><!-- x": no "<" in the block, two <script elements in all, the value read back */ });
it("gets no CSP hash, only executable scripts do", () => expect(scriptHashes(embedRuleSets(PAGE, [{ key: "a", text: "{}" }]))).toEqual(scriptHashes(PAGE)));
it("fails on a text that isn't JSON", () => expect(() => embedRuleSets(PAGE, [{ key: "a", text: "{" }])).toThrow(SyntaxError));
it("is embedded by the app's and the gallery's plugins", () => {
  for (const plugins of [restlos(), restlosGallery()]) expect(plugins.map((plugin) => plugin.name)).toContain("restlos:rule-set-data");
});
```

In `tests/examples/rule-sets.test.ts`, "example rule sets: files":

```ts
it("bundles every file but beispiel-gmbh, sorted", () => {
  expect([...BUNDLED_RULE_SETS]).toEqual(FILES.filter((name) => name !== "beispiel-gmbh.regeln.json").map((name) => name.replace(/\.regeln\.json$/, "")).sort());
});
```

- [x] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/scripts/rule-sets-block.test.ts tests/examples/rule-sets.test.ts`
Expected: FAIL: `embedRuleSets`, `BUNDLED_RULE_SETS` and `RULE_SETS_BLOCK_ID` are not exported.

- [x] **Step 3: Implement the exports and the plugin in `scripts/build/vite-restlos.ts`**

As the Interfaces block says, with doc comments in the style of `embedExample` and `exampleData` (the block doesn't execute, so the CSP hashes skip it; `insertDataBlock` escapes every `<`).

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/scripts tests/examples`
Expected: PASS.

- [x] **Step 5: Build and look at the block**

Run: `npm run build`, then `grep -o 'id="rule-sets"' dist/restlos-urlaubsplaner.html | wc -l`
Expected: the build passes the size budget and logs no error; the count is `1`.

- [x] **Step 6: The docs**

- `architecture.md`, "Inlined": the built-in example plan, the rule sets from restlos and the help's data blocks are in the page; the example plan and the rule sets are JSON data blocks embedded by `exampleData` and `ruleSetData` in `scripts/build/vite-restlos.ts`; the `rule-sets` block holds `[{ key, file }]` in the order of `BUNDLED_RULE_SETS`.
- `file-format.md`, lines 101–108: "the rule sets that come with restlos" becomes "the example rule sets in `examples/rules/`"; a new paragraph after the further rules: the rule sets from restlos are the example rule sets listed in `BUNDLED_RULE_SETS` in `scripts/build/vite-restlos.ts`, every one but `beispiel-gmbh.regeln.json`, which is fictional; the build embeds them as the data block `rule-sets`. Fix the link to the how-to's renamed heading; line 668 keeps "the seven rule sets".
- `holiday-data.md`: the heading becomes "Example rule sets"; the intro says "For a rule set in `examples/rules/`, follow the further rules for the example rule sets"; add the steps "4. Raise `revision` by 1 with every change of a file, so a plan made from the older revision sees the new one as newer." and "5. To embed a rule set in the page as a rule set from restlos, add its file name without `.regeln.json` to `BUNDLED_RULE_SETS` in `scripts/build/vite-restlos.ts`; it must be real, not fictional." Update every link to the old anchor (`grep -rn "rule-sets-that-come-with-restlos" docs AGENTS.md .claude`; `.claude/skills` is read-only for agents: if a skill links it, note it in the commit message for the maintainer).
- `release.md`, step 3: also open every reference of the rule sets from restlos (`BUNDLED_RULE_SETS`), set its `checked`, and change a rule set whose basis changed, with `revision` + 1, by `docs/dev/en/howto/holiday-data.md`, "Example rule sets".
- `test-strategy.md`, row "Examples": add that `tests/scripts/rule-sets-block.test.ts` checks the `rule-sets` block against the files and that `BUNDLED_RULE_SETS` lists every example rule set but `beispiel-gmbh`.
- `goals-and-scope.md`, line 25: "the rule sets that come with restlos" becomes "the example rule sets".

- [x] **Step 7: Run `npm run check`**

Expected: exit 0 (the docs, reference and citation checks included; the perf gate skips).

- [x] **Step 8: Commit**

```bash
git add scripts/build/vite-restlos.ts tests/scripts/rule-sets-block.test.ts tests/examples/rule-sets.test.ts docs/dev/en
```
```bash
git commit -m "Embed the rule sets from restlos as a data block" -m "BUNDLED_RULE_SETS lists the six real example rule sets; ruleSetData embeds them in the page, the dev server and the gallery as the block rule-sets. The docs call all seven files the example rule sets." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
