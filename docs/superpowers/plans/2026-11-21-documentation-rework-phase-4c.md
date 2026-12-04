<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Documentation rework, phase 4c Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the built behaviour of the spec's "Allowance display", "Problems", "Colors, light and dark mode", "Multilingual support (from the start)", "Accessibility" and "Controls, icons and fonts" into six new reference pages, and point every citation at them.

**Architecture:** one task per page, each with a move commit (unchanged built text, citations, open issues repointed, issue 0055 row) and a rewrite commit (reference register, every fact checked against the code), as `docs/dev/en/howto/docs.md` describes. Planned parts stay in the spec as tracking.

**Tech Stack:** Markdown, the docs checks (`npm run check`); facts are checked against `src/ui/` (allowance, calendar, controls, styles, i18n), `scripts/css-rules.ts`, `scripts/orca-speech.ts`, the catalogs and the end-to-end tests under `e2e/`.

**Spec:** `docs/superpowers/specs/2026-11-14-documentation-rework-design.md`, "Phases", phase 4, with the scope in `docs/superpowers/specs/2026-11-20-documentation-rework-phases-3-and-4.md` (plan 4).
- The binding destinations are the rows of `issues/0055-move-the-spec-into-the-docs.md` for these six sections: `allowance-display.md`, `problems.md`, `colors.md`, `multilingual-support.md`, `accessibility.md`, `controls.md`.
- The move steps are in `docs/dev/en/howto/docs.md`; the style rules in `docs/dev/en/reference/documentation-style.md`; project rules in `AGENTS.md`.

**Calls made in this plan:**
- **Six tasks in this order:** allowance display, problems, colours, multilingual support, accessibility, controls. Later pages link to earlier ones.
- **One binding place per fact, decided here:**
  - What a stretch is and how the totals are formed: `counting-model.md` ("Stretches", "Totals"); `allowance-display.md` states how the panel shows them and links there.
  - The problems list in the allowance panel, the problem mark on the day number and the problem sentences: `problems.md`; `allowance-display.md` and `day-cell.md` link to it (the problem box sentence on `day-cell.md` gets its link, as plan 4a decided). The spec's "**Detail view:** the day's problems as sentences in the overdraft colour" is cut as stated on `day-detail.md`.
  - How the screen reader and axe checks work (the ARIA snapshots, the Orca check, the axe exception): `test-strategy.md`, "Test levels", which already has the axe rule; `accessibility.md` states what the app gives assistive technology and links there. The Orca steps stay on `docs/dev/en/howto/release.md`.
  - The language rule (German for a browser language "de" or "de-…"): `multilingual-support.md`; `start-screen.md` links to it instead of stating it.
  - The sizes rule: the "Sizes" hard rule in `AGENTS.md` states it; `controls.md` links to it. Its reason ("users who raise the browser's text size need the boxes and breakpoints to grow with it, or text overflows fixed boxes") goes to `docs/dev/en/explanation/ui-principles.md` with a statement, and the hard rule's "The reason is in `docs/SPEC.md`, "Controls, icons and fonts"" points to `ui-principles.md` instead.
  - The compact toolbar and the More menu: `controls.md`; "the compact toolbar" on `calendar-views.md` links to it, and `screen-sizes.md`, "Breakpoints", adds that the main screen's width also switches the compact toolbar below 32.5rem (decided in plan 4a).
- **Reasons the moved text gives** go to `ui-principles.md` together with a statement in its top part, or are cut. Kept: the sizes reason above; "Blue is reserved for leave", so a filled button never looks like a leave day; the live regions are plain divs because of how Orca 50 filters live-region changes (state it with the Orca version). Cut: the clash of a corner mark with small shares and the frame vanishing under rings (problem mark), and the rest, each listed in the body.
- **Evidence:** "A finished value per mode was tried and did not make a switch faster in Firefox ESR …" (colours) is an observation; it goes to `ui-principles.md` only if it explains a statement there, otherwise to issue 0032's notes if that issue is open, otherwise it is cut. Decide by the issue's status.
- **The contrast targets** waiting in issue 0055's notes for "Colors, light and dark mode" (text tokens at least 4.5:1, borders and day-type fills at least 3:1) are written into `colors.md` and the note is removed, as phase 3 decided.
- **Headings are fixed here**, because code comments will cite them by name: see each task's Interfaces block.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `docs-phase-4c`. Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e; changed e2e files are comments only.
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

1. **Planned work moved as built.** Candidates: "Change allowance" in the overdraft line and the bridge day hints (allowance display); dismissing a time-off need (issue 0043, dismiss a time-off need for one day); the "High contrast" and "Color vision deficiency" schemes, the editor and the print palette (colours); the bilingual help and PDF templates, `Intl.Collator` for sorted lists and the locale's decimal separator (multilingual support); forced colours for the day types and the allowance bar (issue 0040, forced colours: day types and the allowance bar); Open and Save, the File menu, colour picking, the order of calendar sources and the print font (controls). Each task checks its candidates against `src/ui/`.
2. **A stated fact the code contradicts.** The overdraft bar's scale, tick and hatch, the legend's entries and order (`src/ui/allowance/`); the problem kinds and their sentences, the mark, the list and its buttons (`src/ui/calendar/problems.ts`, `AllowancePanel.svelte`, `MainScreen.svelte`); the colour roles and token names, the mode on the root, the navy values, the neutral hue and chroma factor (`src/ui/styles/tokens.css`, `App.svelte`); the catalog check, the pseudo-locales, the right-to-left rules and the mirrored icons (`scripts/check-catalogs.js`, `scripts/css-rules.ts`, `src/gallery/main.ts`, `src/ui/icons/names.ts`); the cell label, the grid, the empty slots, the live regions, forced colours (`src/ui/calendar/label.ts`, the views, `HintLine.svelte`); the CSS check's rules, the button look, the More menu threshold and its forms, the settings switches, the icon set, the dialogs (`scripts/css-rules.ts`, `src/ui/controls/`, `src/ui/screens/`). Each rewrite checks them.
3. **A fact in two binding places.** The calls above say which page holds what; the others link. The rewrites grep the other UI reference pages for the facts they state.
4. **A spec pointer left in moved text,** such as "(see Format)", "see Problems", "see Output" or "release checklist" without a link. Each rewrite step greps for them.
5. **A citation left pointing at a moved section,** in code, tests, scripts and open issues. Each move step greps the whole repository for the section's names.

---

### Task 1: The allowance display

**Files:**
- Create: `docs/dev/en/reference/allowance-display.md`
- Modify: `docs/SPEC.md` ("Allowance display"); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/legend.spec.ts:4`, `src/ui/allowance/Legend.svelte:6`, `src/ui/allowance/legend.ts:4`; the open issue 0007 (mark stretches cut at the computation margin)
- Read, to check facts: `src/ui/allowance/AllowancePanel.svelte`, `AllowanceBar.svelte`, `bar.ts`, `Legend.svelte`, `legend.ts`, `src/ui/screens/MainScreen.svelte` (the compact bar), the catalogs; `e2e/allowance.spec.ts`, `e2e/legend.spec.ts`; `docs/dev/en/reference/counting-model.md` ("Stretches", "Totals")

**Interfaces:**
- Produces: `allowance-display.md` with the H1 `# Allowance display` and the H2 headings `## Totals`, `## Overdraft`, `## Stretches`, `## Totals per calendar year`, `## Legend` and `## Panel headings`.

- [x] **Step 1: Move commit.** Move the built bullets unchanged under the headings above. "Change allowance" in the overdraft line and the bridge day hints stay as planned. Update the citations listed under Files, then run `git grep -n -E 'Allowance display' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec; repoint issue 0007 for the moved text. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the allowance display out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read". "Stretches" and "Totals per calendar year" state how the panel shows them and link `counting-model.md` for what they are (see "Calls made in this plan"); the problems list is linked to `problems.md` once Task 2 exists, so leave it unnamed or name it without a link here. Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above)' docs/dev/en/reference/allowance-display.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the allowance display for its quadrant"; the body lists the facts checked and every case where the code differed.

### Task 2: Problems

**Files:**
- Create: `docs/dev/en/reference/problems.md`
- Modify: `docs/SPEC.md` ("Problems"); `docs/dev/en/reference/day-cell.md` (the problem box sentence gets its link); `docs/dev/en/reference/allowance-display.md` (a link to the problems list); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/problems.spec.ts:4`, `src/ui/allowance/AllowancePanel.svelte:26`, `src/ui/calendar/DayCell.svelte:32` and `:259`, `src/ui/calendar/problems.ts:4`, `src/ui/screens/MainScreen.svelte:153` and `:169`; the open issue 0051 (mandatory leave that lies wholly on time without work is silent)
- Read, to check facts: `src/ui/calendar/problems.ts`, `DayCell.svelte`, `label.ts`, `src/ui/allowance/AllowancePanel.svelte`, `src/ui/screens/MainScreen.svelte`, the engine's problem codes under `src/engine/counting/`, the catalogs (`problem.*`); `e2e/problems.spec.ts`, `tests/ui/calendar/problems.test.ts`

**Interfaces:**
- Produces: `problems.md` with the H1 `# Problems` and the H2 headings `## Kinds`, `## Day cell`, `## Allowance panel` and `## Compact bar`.

- [x] **Step 1: Move commit.** Move the built text unchanged under the headings above. Cut the "**Detail view:**" bullet as stated on `day-detail.md` (list it in the body). Dismissing a time-off need stays as planned (issue 0043). Update the citations listed under Files and grep `git grep -n -E '"Problems"|, Problems' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for others; repoint issue 0051 for the moved text. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the problems out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read": every kind the plan reports and its sentence in both catalogs, the mark on the day number in every state and in forced colours, the cell label, the list and its order, the row's button and what it does, the row outside the period with "Urlaub entfernen" and the focus after it, the compact bar's count. Cut the reasons for the mark (see "Calls made in this plan"). Link `day-detail.md` for the problems in the detail. Add the link from `day-cell.md`'s problem box sentence to `problems.md#day-cell`, and from `allowance-display.md` to `problems.md#allowance-panel`. Run the spec-pointer grep on `problems.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the problems for their quadrant".

### Task 3: Colours, light and dark mode

**Files:**
- Create: `docs/dev/en/reference/colors.md`
- Modify: `docs/SPEC.md` ("Colors, light and dark mode"); `docs/dev/en/explanation/ui-principles.md` (blue reserved for leave, with a statement); `issues/0055-move-the-spec-into-the-docs.md` (the row, and the contrast-target note removed); the comments at `e2e/toolbar.spec.ts:27`, `src/ui/App.svelte:11`, `src/ui/styles/tokens.css:7`
- Read, to check facts: `src/ui/styles/tokens.css`, `src/ui/App.svelte`, the mode control in the toolbar, `scripts/css-rules.ts`; `e2e/toolbar.spec.ts`; issue 0032 (light/dark switch not instant in Firefox ESR) for its status

**Interfaces:**
- Produces: `colors.md` with the H1 `# Colours` and the H2 headings `## Colour roles`, `## Colour schemes`, `## Mode`, `## Neutral surfaces`, `## Primary action colour`, `## Patterns` and `## Contrast`.

- [x] **Step 1: Move commit.** Move the built bullets unchanged under the headings above. The "High contrast" and "Color vision deficiency" schemes, the editor, the editor's contrast check and the print palette stay as planned; split the bullets that name them. Update the citations listed under Files and grep `git grep -n -E 'Colors, light|light dark' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for others. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the colours out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read": every colour role and its token name, the scheme "Standard" for light and dark, the three modes and `color-scheme` on the root, how user schemes would be written (only if built; otherwise it stays planned), the mixed colours, the neutral hue and chroma factor, the navy values and their text colour, patterns never colour alone. Write the contrast targets under `## Contrast` from issue 0055's note and remove the note. "Blue is reserved for leave" with its reason goes to `ui-principles.md` with a statement; `colors.md` states the colours. Decide the evidence sentence by issue 0032's status (see "Calls made in this plan"). Run the spec-pointer grep on `colors.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the colours for their quadrant".

### Task 4: Multilingual support

**Files:**
- Create: `docs/dev/en/reference/multilingual-support.md`
- Modify: `docs/SPEC.md` ("Multilingual support (from the start)"); `docs/dev/en/reference/start-screen.md` (the language rule becomes a link); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `src/ui/calendar/grid-nav.ts:4`, `src/ui/controls/Icon.svelte:37`, `src/ui/icons/names.ts:23`, `src/gallery/main.ts:5`, and the "Multilingual support" part of `scripts/css-rules.ts:4`
- Read, to check facts: `src/ui/i18n/` (catalogs, `locale.ts`, the formatters), `scripts/check-catalogs.js`, `scripts/css-rules.ts`, `src/gallery/main.ts` (pseudo-locales), `src/ui/icons/names.ts`, `src/ui/calendar/grid-nav.ts`; `docs/dev/en/reference/glossary.md` and `file-format.md` for what files store

**Interfaces:**
- Produces: `multilingual-support.md` with the H1 `# Multilingual support` and the H2 headings `## Catalogs`, `## Formatting`, `## Language`, `## Right-to-left`, `## Pseudo-locales` and `## Checks`.

- [x] **Step 1: Move commit.** Move the built bullets unchanged under the headings above. The bilingual help and PDF templates, `Intl.Collator` for sorted lists and the locale's decimal separator in number fields stay as planned; split the bullets that name them. "(see Format)" is a spec pointer: replace it with nothing in the move and link `file-format.md` in the rewrite. Update the citations listed under Files and grep `git grep -n -E 'Multilingual support' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for others. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the multilingual support out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read": ICU MessageFormat and plurals, the `Intl` formatters, week start from the country data, holiday names as keys, what files store (link `file-format.md` instead of restating), the runtime language switch, the language rule (from `start-screen.md`, which then links here), the catalog check and what it fails on, the right-to-left rules (logical properties, `dir` from the catalog, arrow keys, mirrored icons), the two pseudo-locales and where they are registered, no `text-transform: uppercase`, the engine test with a Saturday week start. The "i18n" hard rule in `AGENTS.md` states the catalogs and no sentence concatenation: link it instead of restating. Run the spec-pointer grep on `multilingual-support.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the multilingual support for its quadrant".

### Task 5: Accessibility

**Files:**
- Create: `docs/dev/en/reference/accessibility.md`
- Modify: `docs/SPEC.md` ("Accessibility"); `docs/dev/en/reference/test-strategy.md` ("Test levels": the two check layers and the Orca rules, see "Calls made in this plan"); `docs/dev/en/explanation/ui-principles.md` (the live regions as divs, with a statement); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/screen-reader.spec.ts:4`, `src/ui/calendar/label.ts:4`, `scripts/orca-speech.ts:4`; the open issues 0040 (forced colours: day types and the allowance bar), 0044 (Orca check in a private session) and 0049 (leave bar parts below ¼ are under the target size) for the moved text
- Read, to check facts: `src/ui/calendar/label.ts`, `MonthTiles.svelte`, `MonthColumns.svelte`, `DayCell.svelte`, `HintLine.svelte`, `SheetStatus.svelte`, the forced-colours rules in the CSS, `scripts/orca-speech.ts`, `scripts/orca.js`; `e2e/screen-reader.spec.ts`, `e2e/gallery.spec.ts`; `docs/dev/en/howto/release.md`

**Interfaces:**
- Produces: `accessibility.md` with the H1 `# Accessibility` and the H2 headings `## Contrast and focus`, `## Day labels`, `## Calendar grid`, `## Reading order`, `## Live regions` and `## Forced colours`.

- [x] **Step 1: Move commit.** Move the built text unchanged: what the app gives assistive technology under the headings above; the two check layers and the Orca rules under "Test levels" of `test-strategy.md`. Forced colours for the day types and the allowance bar stay as planned (issue 0040). Update the citations listed under Files and grep `git grep -n -E '"Accessibility"' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for others; repoint the open issues listed under Files for the moved text. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the accessibility section out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read": WCAG AA for the built-in scheme that exists, the label's parts and order (quote the English catalog pattern), keyboard and focus (link `calendar-interaction.md#keyboard`), the ARIA grid, roving tabindex and `aria-selected`, the empty slots, the panel after the calendar, the live regions (which elements, polite, link `screen-sizes.md#hint-line`), forced colours as built. `colors.md#contrast` holds the contrast targets: link it. The reason for div live regions goes to `ui-principles.md` with a statement. On `test-strategy.md`, check the moved check text against `e2e/screen-reader.spec.ts` and `scripts/orca-speech.ts` and merge it with the existing accessibility bullet without repeating the axe exception. Run the spec-pointer grep on `accessibility.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the accessibility section for its quadrant".

### Task 6: Controls, icons and fonts

**Files:**
- Create: `docs/dev/en/reference/controls.md`
- Modify: `docs/SPEC.md` ("Controls, icons and fonts"); `AGENTS.md` (the "Sizes" hard rule's last sentence); `docs/dev/en/explanation/ui-principles.md` (the sizes reason, with a statement); `docs/dev/en/reference/calendar-views.md` ("the compact toolbar" gets a link); `docs/dev/en/reference/screen-sizes.md` ("Breakpoints": the compact toolbar below 32.5rem); `issues/0055-move-the-spec-into-the-docs.md` (the row, and the stage 2 note on `AGENTS.md`'s "Sizes" line); the comments at `src/ui/controls/Button.svelte:10`, `src/ui/controls/Checkbox.svelte:30`, `src/ui/controls/control.css:4`, `src/ui/styles/tokens.css:35`, and the "Controls, icons and fonts" part of `scripts/css-rules.ts:4`
- Read, to check facts: `scripts/css-rules.ts`, `src/ui/styles/` (the layer order), `src/ui/controls/`, `src/ui/icons/`, the toolbar and the More menu under `src/ui/screens/`, `src/ui/controls/Sheet.svelte`, `Popover.svelte`; `e2e/toolbar.spec.ts`, `e2e/narrow.spec.ts`

**Interfaces:**
- Produces: `controls.md` with the H1 `# Controls, icons and fonts` and the H2 headings `## Styles`, `## Buttons`, `## More menu`, `## Settings switches`, `## Icons`, `## Dialogs and popovers` and `## Fonts`.

- [x] **Step 1: Move commit.** Move the built text unchanged under the headings above, with the built rows of the table placed under their headings. The file commands (Open, Save, the File menu), colour picking, the order of calendar sources and the print font stay as planned. "**Sizes follow the text size:**" is a duplicate of the "Sizes" hard rule in `AGENTS.md` apart from its reason: cut the rule (list it in the body) and leave the reason for the rewrite. Update the citations listed under Files and grep `git grep -n -E 'Controls, icons' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for others. Tick the row in issue 0055. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the controls, icons and fonts out of the spec".
- [x] **Step 2: Rewrite commit.** Rewrite in reference register and check each fact against the files under "Read": no component or icon library, the CSS layer order, every rule of the CSS check (and the reason for `in srgb` stays only if it is a needed fact; otherwise cut), the button look in px and its pressed state, one primary button per area, the More menu below 32.5rem of the main screen's width and its two forms, the native checkboxes and `menuitemcheckbox` items, the icon set and how it is shipped, `<dialog>` and popover with their opening handlers, system fonts for the UI. Link the "Sizes" hard rule for rem and px. The sizes reason goes to `ui-principles.md` with a statement, and the "Sizes" hard rule in `AGENTS.md` points there for its reason. Add the links on `calendar-views.md` and the line on `screen-sizes.md` named under Files. Update issue 0055's stage 2 list: the `AGENTS.md` "Sizes" line no longer mentions the spec. Run the spec-pointer grep on `controls.md`. Expected: no output. Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the controls, icons and fonts for their quadrant".
