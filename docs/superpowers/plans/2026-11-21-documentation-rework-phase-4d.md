<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Documentation rework, phase 4d Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Point the last mentions of `docs/SPEC.md` outside `issues/` at the pages their text moved to, then switch on stage 2 of the spec citation rule.

**Architecture:** Task 1 rewrites the remaining lines while stage 1 still holds. Task 2 widens the check in `scripts/citation-rules.ts` to the whole repository with a short exemption list and an allowlist of one line per file, test first, and updates the texts that describe the rule.

**Tech Stack:** Markdown, TypeScript (`scripts/citation-rules.ts`, Vitest in `tests/scripts/`), `npm run check`.

**Spec:** `docs/superpowers/specs/2026-11-14-documentation-rework-design.md`, "The citation rule, in two stages" (stage 2: no mention of `SPEC.md` anywhere except `issues/` and the one rule in `AGENTS.md`), with the scope in `docs/superpowers/specs/2026-11-20-documentation-rework-phases-3-and-4.md` (plan 5). The lines to rewrite are listed in `issues/0055-move-the-spec-into-the-docs.md`, "The citation rule" and "Indirect mentions".

**Calls made in this plan:**
- **Exemptions of stage 2, exact:** `issues/` (open issues may cite the section they implement; done issues are history), `docs/superpowers/` (outside the repository by rule), `docs/SPEC.md` itself, and the checks of the spec with their tests, because they name the file they check: `scripts/citation-rules.ts`, `scripts/spec-status-rules.ts`, `scripts/check-references.js`, `tests/scripts/citation-rules.test.ts`, `tests/scripts/spec-status-rules.test.ts`, `tests/scripts/reference-rules.test.ts`, `tests/scripts/docs-rules.test.ts`. Nothing else is exempt.
- **The allowlist allows one line per file**, so "the one rule in `AGENTS.md`" is exact: `AGENTS.md` (the "Authority" rule) and `docs/dev/en/howto/docs.md` (the move steps, needed while planned parts still move out of the spec), each with the step that removes it. A second citing line in an allowlisted file fails. This also narrows the whole-file gap noted in issue 0056 (edge cases in the docs checks).
- **`README.md`** points to the developer docs and the roadmap instead of the spec, in both languages: `docs/dev/en/` and `docs/dev/en/explanation/roadmap.md`.
- **`docs/ai-tooling.md`** drops the spec's row from its table of instruction files; the authority rule in `AGENTS.md` is where agents learn about the spec.
- **The "Delivery format" note** waiting in issue 0055 ("users may update restlos by replacing the HTML file under the same name, or by keeping a new copy next to the old one under a new name …") is written into `docs/dev/en/explanation/delivery-format.md` in its register, and the note is removed, as the issue asks for every moved section.
- **The comment at `src/ui/styles/tokens.css:49`** names a maintainer's ruling ("maintainer, 2026-11-04: L2 light, D+ dark"); it keeps the rule ("One blue for full and half leave in each mode") and drops the pointer, as `AGENTS.md`, "Text in the repository", requires.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `docs-phase-4d`. Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e; changed e2e files are comments only.
- **Subagents:** implementers and reviewers run on Opus at medium effort; scoped re-reviews of small fixes may run on Sonnet. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`).
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Keep commands simple, one tool each. Run the full check as `nice -n 19 npm run check`.
- **Packages:** never add, remove or update one.
- **`nice -n 19 npm run check`** must pass before every commit.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then commit as its own Bash call in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **SPDX headers:** every new page starts with the CC-BY-4.0 HTML comment that `docs/dev/en/howto/docs.md` has.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews or `docs/superpowers/`; an issue number always gets a short description; no "Ruling …".
- **Move commits:**
  - Built text moves unchanged. The only edits allowed are the ones `npm run check` demands, and splitting a sentence, bullet or table row that mixes built and planned parts, with as few word changes as possible.
  - The status line decides what is built; where it is unclear, check the code under `src/ui/`.
  - Planned text stays in the spec, and its status line names what remains. A section with no text left gets ``Status: moved to `<path>`.``; a section with only planned text left gets `Status: planned for version N.` with the lowest version from its old line.
  - The same commit updates every citation of the moved text, repoints every open issue that cites the section for text that moved, and ticks the section's row in issue 0055 (`[ ]` to `[x]`, " (new)" dropped from the path).
  - The commit body lists every allowed edit, every cut with the place that states its fact, and every split.
- **Cutting duplicates:** a sentence, bullet or table row whose fact a reference page, a how-to or a hard rule in `AGENTS.md` already states is cut instead of moved. Each cut is listed in the body with the place that states it.
- **Rewrite commits:**
  - Reference register: indicative, terse, no rationale, no second person; must, must not and may as defined on the style page.
  - Check every fact against the code and the end-to-end tests that pin it. When the code does something else, the page states what the code does, and the body lists the case. Never change code toward the spec.
  - A reason clause ("so that …", "because …") goes to `docs/dev/en/explanation/ui-principles.md` only if the moved text gives it and only together with a statement in that page's top part that it explains; otherwise it is cut.
  - A wrong or imprecise fact found by a review is fixed in the task's fix round, whatever severity the review gives it.
  - Developer pages use relative links; the repository root is `../../../../` from `docs/dev/en/reference/`.
- **Citations of the new pages** have the form `docs/dev/en/reference/<page>.md, "<heading>"`, with a heading from the task's Interfaces block. Code comments keep their wording otherwise.
- **No spec pointers in moved text:** a page never points to a spec section, by name or by "see below". The citation check sees only the file name.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`, and code other than the comments named in a task.

## Review Focus

1. **An exemption that is too wide:** a folder or a file outside the list above that lets a real citation pass. The tests pin the exact list.
2. **A rewritten pointer that names a page not holding the fact:** `docs/feasibility.md` L8 must name the pages that build on the feasibility results, each checked by reading it; `README.md` must name pages that exist.
3. **A text that still describes stage 1:** the check's description in `AGENTS.md` ("Text in the repository"), the header comment of `scripts/check-references.js`, the doc comments in `scripts/citation-rules.ts`, and issue 0055's "The citation rule".
4. **An indirect mention left pointing at moved text:** `git grep -n -i -E "the spec('s)?\b|\bSPEC\b" -- src scripts e2e tests docs ':!docs/superpowers' ':!docs/SPEC.md'` lists them; each that points to moved text is reworded, each that points to planned text stays.
5. **A failing check after the switch:** `npm run check` must pass on the whole repository with stage 2 on.

---

### Task 1: The last mentions of the spec

**Files:**
- Modify: `README.md` (L12 German, L41 English); `CONTRIBUTING.md` (L26, "(including `docs/SPEC.md`)" is cut); `AGENTS.md` (L40, "feasibility tests from the spec" becomes "feasibility tests (`docs/feasibility.md`)"); `docs/ai-tooling.md` (L16, the row is cut); `docs/feasibility.md` (L8); `docs/dev/en/explanation/delivery-format.md` (the update note); `issues/0055-move-the-spec-into-the-docs.md` (the "Delivery format" note removed; the stage 2 list's lines marked done in Task 2); `src/ui/screens/MainScreen.svelte:302` (cites `docs/dev/en/reference/screen-sizes.md`, "Always in view"); `src/ui/styles/tokens.css:49`
- Read: the pages each rewritten line will name; `docs/dev/en/reference/screen-sizes.md` ("Always in view"); `docs/dev/en/reference/files.md`, `browsers-and-file-urls.md`, `security.md`, `architecture.md`, `keyboard-shortcuts.md` for `docs/feasibility.md` L8

**Interfaces:**
- Produces: a repository in which `git grep -n -E 'SPEC\.md|\bSPEC\b' -- ':!issues/' ':!docs/superpowers/' ':!docs/SPEC.md'` lists only `AGENTS.md` L14, `docs/dev/en/howto/docs.md` (one line) and the seven exempt check files.

- [x] **Step 1: Rewrite the lines under Files.** `README.md`: replace "Die Spezifikation (englisch) steht in [`docs/SPEC.md`](docs/SPEC.md)." with a pointer to the developer documentation (English) in `docs/dev/en/` and to the roadmap (`docs/dev/en/explanation/roadmap.md`), and the English line the same way. `docs/feasibility.md` L8: name the pages that build on the results, after checking each page states such a fact. `delivery-format.md`: write the update note in the page's register (explanation: a decision with its reason) and remove it from issue 0055's "Facts and reasons to write in when a section moves".
- [x] **Step 2: Grep the indirect mentions.** Run `git grep -n -i -E "the spec('s)?\b|\bSPEC\b" -- src scripts e2e tests docs ':!docs/superpowers' ':!docs/SPEC.md'`. Reword each line that points to text that has moved, citing its page; leave the lines that name planned text or describe the checks, and list both in the commit body.
- [x] **Step 3: Verify.** Run `git grep -n -E 'SPEC\.md|\bSPEC\b' -- ':!issues/' ':!docs/superpowers/' ':!docs/SPEC.md'`. Expected: only `AGENTS.md:14`, one line of `docs/dev/en/howto/docs.md`, and lines in the seven exempt check files. Run `nice -n 19 npm run check`. Expected: PASS.
- [x] **Step 4: Commit** with the subject "Point the last mentions of the spec at the pages their text moved to"; the body lists each line and its new target.

### Task 2: Stage 2 of the spec citation rule

**Files:**
- Modify: `scripts/citation-rules.ts` (`SPEC_CITATION_SCOPE` replaced by `SPEC_CITATION_EXEMPT`, `SPEC_CITATION_ALLOWLIST`, `checkSpecCitations`, their doc comments); `scripts/check-references.js` (header comment); `AGENTS.md` (L28, the check's description); `issues/0055-move-the-spec-into-the-docs.md` ("The citation rule": stage 2 on; the acceptance criterion); `issues/0056-edge-cases-in-the-docs-checks.md` (the allowlist note: one line per file now)
- Test: `tests/scripts/citation-rules.test.ts`

**Interfaces:**
- Produces: `export const SPEC_CITATION_EXEMPT: readonly string[]` (the prefixes and paths of "Calls made in this plan", in that order); `export const SPEC_CITATION_ALLOWLIST: Readonly<Record<string, string>>` with the keys `AGENTS.md` and `docs/dev/en/howto/docs.md`, each value starting with "removed "; `checkSpecCitations(files: readonly TextFile[]): string[]` unchanged in signature. A path is exempt when it equals an entry or starts with an entry that ends in `/`.

- [x] **Step 1: Write the failing tests** in the `describe("checkSpecCitations")` block, replacing the stage 1 cases that no longer hold:
  - `checkSpecCitations([{ path: "src/a.ts", text: "// docs/SPEC.md\n" }])` equals `["src/a.ts:1: a citation of the spec, which docs and code never cite; cite the reference page, or move the section into docs/dev/en/reference/ first."]`;
  - `{ path: "README.md", text: "see docs/SPEC.md\n" }` and `{ path: "e2e/a.spec.ts", text: "// SPEC\n" }` give one error each;
  - `{ path: "issues/0001-x.md", … }`, `{ path: "docs/superpowers/plans/x.md", … }`, `{ path: "docs/SPEC.md", … }` and `{ path: "scripts/spec-status-rules.ts", … }`, each with the text `"docs/SPEC.md\n"`, give `[]`;
  - `{ path: "AGENTS.md", text: "docs/SPEC.md\n" }` gives `[]`; `{ path: "AGENTS.md", text: "docs/SPEC.md\nx\nSPEC\n" }` gives `["AGENTS.md:3: a further citation of the spec in a file the allowlist allows one (removed …); cite the reference page instead."]` with the entry's reason in the parentheses;
  - `{ path: "issuesx/a.md", text: "docs/SPEC.md\n" }` gives one error (a prefix entry matches only as a folder);
  - the constants: `SPEC_CITATION_EXEMPT` equals the list in "Calls made in this plan"; `Object.keys(SPEC_CITATION_ALLOWLIST).sort()` equals `["AGENTS.md", "docs/dev/en/howto/docs.md"]`; every reason matches `/^removed /`;
  - the existing cases for a skill, `docs/user/`, "the CommonMark spec" and the section-name citations stay.
- [x] **Step 2: Run** `npm test -- tests/scripts/citation-rules.test.ts`. Expected: FAIL (the import of `SPEC_CITATION_EXEMPT` and the new cases).
- [x] **Step 3: Implement** in `scripts/citation-rules.ts`: the two constants and `checkSpecCitations` as the tests pin; the doc comments state stage 2 (the rule, the exemptions with their reasons, one line per allowlisted file).
- [x] **Step 4: Run** `npm test -- tests/scripts/citation-rules.test.ts`. Expected: PASS.
- [x] **Step 5: Update the texts that describe the rule:** `AGENTS.md` L28 ("on citations of the spec outside `issues/`, apart from the authority rule and the move steps of the docs how-to" or equivalent, matching the code); the header comment of `scripts/check-references.js`; issue 0055's "The citation rule" (stage 2 on since this plan, with the exemptions) and its stage 2 list (each line rewritten in Task 1); issue 0056's allowlist note.
- [x] **Step 6: Verify.** Run `nice -n 19 npm run check`. Expected: PASS, with stage 2 on for the whole repository.
- [x] **Step 7: Commit** with the subject "Switch on stage 2 of the spec citation rule".
