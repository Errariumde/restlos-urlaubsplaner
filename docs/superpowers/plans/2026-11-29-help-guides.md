<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The help gets the pages that the built features still owe. These are the tutorial with its link on the start screen, the how-tos, the explanations, and the reference topics `calendar`, `day-rules` and `typst-data`, whose field table is generated from the Typst schema. The spec's help parts move into the docs.

**Architecture:**
- **Pages:** every page is a Markdown topic in `docs/user/{en,de}/<quadrant>/`, checked and converted by the help build of Plan 1.
- **The field table:** one new block placeholder, `{typst:fields}`, turns into a `table` node at build time from `TYPST_SCHEMA`, which gains a German description beside each English one.
- **New entry points:** the start screen gets a link to the tutorial. The download note's "Mehr dazu" and the Vorlagen page's "?" point to their how-tos. Earlier topics link the new ones where the dev pages connect them.

**Tech Stack:** Svelte 5, TypeScript, Vitest, Playwright, markdown-it (build only), the help sources and checks of Plan 1 (`npm run help:sync`, `npm run help:topics`, `scripts/check-help.js`).

**Spec:** `docs/superpowers/specs/2026-11-28-help-design.md`. It has the sections "Topics", "Docs and tracking", "Tests", "Plans" (item 4), the placeholder `{typst:fields}` under the help syntax, Flow A ("first start"), and the calls of Plans 1–3. Plans 1–3 are built: the help tree and its checks, the help dialog, the "?" on every dialog and the day detail, and the reference topics. The reference is `docs/dev/en/reference/help.md`.

## Global Constraints

- **Security:**
  - no `{@html}`, no `eval`/`new Function`, no network at runtime;
  - the help's external link allowlist (`scripts/build/help/links.ts`, `EXTERNAL_LINKS`) stays empty: a source outside the repository is named in the text, never linked.
- **Texts:** every user-visible string is in both catalogs, through `docs/dev/en/howto/ui-texts.md`. They are ICU messages, with no sentences built by concatenation. English labels go in “…”, German ones in „…“, and German UI texts use du.
- **The voice of each quadrant** (`docs/dev/en/reference/documentation-style.md`):
  - reference pages are indicative and impersonal, with no second person;
  - tutorials and how-tos address the reader, with du in German, and give steps;
  - explanations give reasons, impersonally;
  - one page has one mode, and every page is in German without gender characters.
- **Facts:**
  - A sentence about restlos states only what a page in `docs/dev/en/reference/` says, or the dev explanation pages for reasons. Where the code shows a fact that no dev page states, the task states it in the dev page in the same commit.
  - A sentence about another program, a law or a browser setting states only what a source the task researched says, with the source named in the task's report. The sentence carries the source's certainty: "laut Hilfe von Google" / "according to Google's help" for documentation that wasn't tested.
  - No invented employer forms, rules or numbers.
- **The faults the reviews of Plan 3 found.** Before a sentence is written, the whole source paragraph is read, and the code too where the dev page is ambiguous. The faults to avoid:
  - a skipped case;
  - a dropped condition;
  - twins that state different conditions;
  - an intro that claims more sharing than there is;
  - a misread word, such as "Close" meaning the plan, not the dialog;
  - a fact taken from the code that no dev page states.
- **Labels:** `{ui:key}` (a message without arguments) and keys `{shortcut:action}` are never copied as text.
- **Order of work for a page:**
  1. the English page first;
  2. the German twin in the same commit;
  3. `npm run help:sync -- de <quadrant>/<page>.md` after checking the German;
  4. `npm run help:topics`.
- **The order in `docs/user/help.json`,** each task inserting its topics at their places: `first-plan`, `part-time`, `calendar-apps`, `typst-templates`, `firefox-saving`, `typst-data`, `calendar`, `day-detail`, `new-plan`, `plan-settings`, `calendar-sources`, `calendar-file`, `print`, `files`, `settings`, `recovery`, `day-rules`, `keyboard-shortcuts`, `privacy`, `counting`, `part-time-counting`.
- **Links:**
  - A topic links only to topics that exist when it is committed.
  - Each topic task also adds the links from the earlier topics to its new one, where their dev pages connect them, in both languages, with their German hashes re-recorded.
- **Sizes:** rem for text, spacing and breakpoints; px only for borders and marks up to 16 px.
- **Browsers:** features of the current Firefox ESR only.
- **Packages:** no new package. Run the Svelte MCP autofixer on changed components when it is available.
- **Licences:** EUPL-1.2 for code, CC-BY-4.0 for docs, help pages and issues. `reuse lint` passes.
- **Repository text** stands on its own, and an issue number carries a short description. Docs and code never cite `docs/SPEC.md`. Task 11 moves the spec's help parts, following `docs/dev/en/howto/docs.md`.
- **Commands:**
  - npm scripts only; never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand;
  - e2e only as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=<browser>`.
- **Checks:**
  - `npm run check:fast` between a task's commits, and `npm run check` before its last;
  - the perf gate counts only when the task changed a file it loads;
  - one check, suite, build or e2e run at a time;
  - `free -m` before each run, and no start with less than 3 GB available.
- **Screenshots:** never `--update-snapshots`. An existing gallery image that changes is added, with what changed, to issue 0110 (approve the gallery images with the help button).
- **Git:**
  - Work on `help-guides` in `/home/ai/Projekte/restlos-urlaubsplaner`.
  - `git add` in a call of its own, then a plain `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Never sign, push or tag. Never `git stash`, `git reset`, `git checkout --` or `git restore`.
  - Never touch `tests/perf/baseline.json` or `.claude/`.

## Review Focus

1. **The tutorial on a phone:**
   - Each step of `first-plan` names controls that exist where the reader is: at 375 px some toolbar commands sit in the menu "Mehr".
   - A reader who follows the steps in German or English, at 1280 px or 375 px, reaches each next step.
   - Task 10's click-through follows the steps literally.
2. **The field table at 375 px:**
   - The generated table of `typst-data` holds long paths such as `wall.months[].days[].marks[]`. It scrolls inside its own box (the table's side-scroll action of Plan 2), and the help page never scrolls sideways.
   - Task 2's e2e checks the box's and the page's scroll widths.
3. **A field description missing in a language:** the build fails with the field's path and the language, and never shows an empty cell. Task 1's unit test.
4. **The download note's "Mehr dazu":**
   - It opens `firefox-saving`, and Escape returns the focus to the button.
   - The note's own close button still works after the help has closed. Task 4's e2e.
5. **The tutorial's link on the start screen:**
   - It doesn't take the start screen's first focus, and it sits in the Tab order after "Neuer Plan".
   - Escape after the tutorial returns the focus to the link.
   - Task 10's e2e and the existing `e2e/start.spec.ts` Tab walks.

---

### Task 1: The placeholder `{typst:fields}` and the schema's German descriptions

**Files:**
- Modify:
  - `src/ui/print/typst/schema.ts`: every field's description in English and German;
  - `scripts/build/help/convert.ts`: the placeholder;
  - the converter's context, wherever `groups` comes from;
  - `src/ui/i18n/{de,en}.json`: the table's head and its connecting words;
  - `docs/dev/en/reference/help.md`, "`{typst:fields}`", from planned to built;
  - `docs/dev/en/reference/typst-data.md`, "Schema", which gains the German descriptions.
- Create: `scripts/build/help/typst-fields.ts`
- Test: `tests/scripts/help-convert.test.ts`, `tests/ui/print/typst/schema.test.ts`

**Interfaces:**
- Produces:
  - `export interface Descriptions { readonly en: string; readonly de: string; readonly [language: string]: string }` in `schema.ts`;
  - `SchemaNode.description: Descriptions`;
  - `renderReference(schema)` keeps writing the English text, so `npm run reference:typst` leaves `typst-data.md` unchanged;
  - `export function fieldsTable(schema: SchemaNode, language: string, t: (key: string, args?: Record<string, unknown>) => string): { head: Inline[][]; rows: Inline[][][] } | { missing: string }` in the new `scripts/build/help/typst-fields.ts`, so the print schema stays free of the help tree. Its result is `missing` with the first field's path when a field has no description in `language`.
  - The converter: a paragraph that is only `{typst:fields}` becomes `{ kind: "table", head, rows }`, and its placeholder is recorded as `typst:fields`, as `shortcuts:<group>` is.
- The table's cells:
  - **Path:** `codeSpan` of the path.
  - **Type:** language-neutral, the `codeSpan` of `${type}${item ? `[${item.type}]` : ""}${nullable ? " | null" : ""}`.
  - **Description:** the description in the page's language, then "Werte: {values}" / "Values: {values}" (`help.typst.values`) when the field has `values`, then "Nur bei {field} {values}." / "Only with {field} {values}." (`help.typst.only`) when it has `only`. The value lists are joined with `Intl.ListFormat` of the page's language: `type: "conjunction"` for `values`, `"disjunction"` for `only`.
  - **Head:** "Pfad", "Typ", "Beschreibung" / "Path", "Type", "Description" (`help.typst.path`, `help.typst.type`, `help.typst.description`).

- [x] **Step 1: Write the failing tests**
  - `"{typst:fields} becomes the schema's table in the page's language"`: a German page holding only the placeholder gives a table with the German head. Its first row is `api`, with type `integer`, and its description ends with "Werte: 1".
  - `"a field without a description in the page's language fails"`: a schema whose field lacks `fr`, converted for a page in `fr`. The error names the field's path and "fr", with file and line.
  - `"renderReference keeps the English table"`: `withReference(page)` of the current `typst-data.md` equals the file.
- [x] **Step 2: Run them and see them fail.** `npm test -- <files>`.
- [x] **Step 3: Give every field its German description,** in the glossary's terms (`docs/dev/en/reference/glossary.md`: Soll, Kontingent, Pflichturlaub …). Implement `fieldsTable` and the converter's case. The converter needs the schema in its context; `schema.ts` is loadable in Node.
- [x] **Step 4: Run the tests and `npm run reference:typst`,** and see that `typst-data.md`'s table is unchanged.
- [x] **Step 5: Update `help.md`:** `{typst:fields}` is built, with its columns. Update `typst-data.md`, "Schema": the descriptions are in English and German, and the help's table uses them.
- [x] **Step 6: `npm run check`,** which runs the perf gate, since `schema.ts` may be in its import closure. Then commit.

### Tasks 2–10: the topic tasks

Every topic task does the following, beyond its own steps:
- **Research:** where the topic speaks of another program, a law or a browser, the task first searches the web (WebSearch, WebFetch). It reads the vendor's or the law's own text, and lists each source with its date in the report.
- **The pages:** the English page and the German twin, `help.json` at its place, `help:sync`, `help:topics`, and the links from the earlier topics (Global Constraints).
- **Tests:** an e2e test in `e2e/help-guides.spec.ts` (new in Task 2) that opens the topic from its entry point, or through Contents when it has none. It checks the title and each anchor the task names, and that Escape returns the focus to the entry point.
- **The report:** each sentence's source (the page and line, or the researched source).

The steps of each topic task:

- [x] **Step 1:** research where the task names it, and read every source paragraph whole.
- [x] **Step 2:** write the e2e test, and see it fail.
- [x] **Step 3:** write the English page, then the German twin. Then the app change the task names, the links from the earlier topics, and the dev page's statements.
- [x] **Step 4:** `help:sync`, `help:topics`, and the e2e in Chromium and Firefox, with the specs the change touches.
- [x] **Step 5:** `npm run check`, then commit.

### Task 2: The reference topic `typst-data`

**Files:**
- Create: `docs/user/{en,de}/reference/typst-data.md`, `e2e/help-guides.spec.ts`
- Modify: `docs/user/help.json`; `docs/user/{en,de}/reference/print.md` (a link to `typst-data` from `#typst`)
- **Anchors:** `shapes`, `texts`, `images`, `fields`.
- **Content:**
  - from `docs/dev/en/reference/typst-data.md`: `api`, the shapes `date` and `amount`, the sentences, safe text, empty values, `texts`, `images`;
  - the field table as the paragraph `{typst:fields}` under `## … {#fields}`.
- **Tests:**
  - `"typst-data: Contents opens the topic and its field table"`;
  - `"typst-data: the field table scrolls in its own box at 375 px"`: at 375 px the table's box has `scrollWidth > clientWidth`, and the help's scroller has `scrollWidth <= clientWidth`.

### Task 3: The how-to `typst-templates` and the Vorlagen page's "?"

**Files:**
- Create: `docs/user/{en,de}/howto/typst-templates.md`
- Modify:
  - `src/ui/print/PrintDialog.svelte`: the Vorlagen page's target, from `{ topic: "print", anchor: "templates" }` to `{ topic: "typst-templates" }`;
  - `docs/dev/en/reference/print.md`: its "Help" bullet;
  - `docs/user/{en,de}/reference/print.md`: `#templates` links the how-to;
  - `e2e/help-dialogs.spec.ts`: the print test's expected topic on the Vorlagen page.
- **Anchors:** `starter`, `local`, `typst-app`, `load`, `overlay`.
- **Steps for the reader,** from `docs/dev/en/reference/typst-export.md` ("Own templates", "The library", the starter) and `print.md` (the Vorlagen page):
  - get the starter from the Vorlagen page;
  - edit it with Typst on the computer or in the typst.app web app, as `typst-export.md` describes single file and project;
  - use the data fields, with links to `typst-data#fields` and `typst-data#texts`;
  - load the finished template on the Vorlagen page.
- **`#overlay`:** the overlay on an existing PDF form of the employer, as the alternative to writing a sheet from scratch, stated as far as `typst-export.md` and the starter support it. If the dev pages don't describe an overlay, the section says only what Typst's own documentation supports (researched) and the restlos fields it needs. It never invents a form.
- **Tests:** `"typst-templates: the Vorlagen page's ? opens the how-to"`, in `e2e/help-dialogs.spec.ts`, replacing the old expectation `print#templates`.

### Task 4: The how-to `firefox-saving` and the download note's "Mehr dazu"

**Files:**
- Create: `docs/user/{en,de}/howto/firefox-saving.md`
- Modify:
  - `src/ui/files/DownloadNote.svelte`: a `MoreButton` with the target `{ topic: "firefox-saving" }`, on its own row below the note's sentence, as the notes of `files` have it (the download note is a `role="note"`, not a live region);
  - `src/ui/i18n/{de,en}.json`: its subject, equal to the how-to's title;
  - `docs/dev/en/reference/file-operations.md`, "Download note": the button;
  - `docs/user/{en,de}/reference/files.md`: links to the how-to from the download and the Firefox fact.
- **Research:** the current wording of the Firefox setting "Always ask you where to save files" in English and German, in Firefox ESR and the release. It is under Settings → General → Files and Applications; read its place from Mozilla's support pages. Name the version in the report.
- **Steps for the reader:** open Firefox's settings, find the setting, turn it on. Then save with restlos and pick the original file in the save dialog. The result: Save overwrites the file instead of collecting copies such as "(1)" (`file-operations.md`). Steps only for Firefox; the Safari and iPhone pointers wait for the GitHub Pages version.
- **Tests:**
  - `"firefox-saving: the download note's Mehr dazu opens the how-to"`: Escape returns the focus to the button, and the note's close button then closes the note (Review Focus 4);
  - the note's sentence stays its own paragraph, with the button after it in the Tab order.

### Task 5: The how-to `calendar-apps`

**Files:**
- Create: `docs/user/{en,de}/howto/calendar-apps.md`
- Modify:
  - `docs/dev/en/reference/calendar-file.md`: a section "Calendar apps" with what the apps are known to do on import, each with its source and the date it was read;
  - `docs/user/{en,de}/reference/{calendar-file,calendar-sources}.md`: links to the how-to.
- **Anchors:** `separate-calendar`, `subscription`, `apps`.
- **Sources:**
  - the spec's ".ics export (RFC 5545)" help bullet;
  - issue 0010 (calendar sources and iCal) decision 6 and its calendar research;
  - a new search for what changed since 24 October 2026: Nextcloud's "replace existing events" import, Google's re-import, Outlook, Apple, Thunderbird.
- **Steps for the reader:**
  - the workflow that works in every app: a separate calendar for restlos, deleted and created again before each new import. The page says why not just emptying it: deleted events may still block their ids;
  - as an option, a subscription through a public share link (Nextcloud). The page says the link is public;
  - per app, what to expect, with the certainty of its source.
- **Plain facts the page states:**
  - an import is no synchronisation;
  - deleted days must be removed by hand;
  - some apps duplicate on re-import;
  - share rule sets, not plan files, because a copied plan keeps its ids (issue 0010, finding 2).

### Task 6: The explanation `counting`

**Files:**
- Create: `docs/user/{en,de}/explanation/counting.md`
- Modify: `docs/user/{en,de}/reference/day-detail.md` (a link from `#required` and the leave bar's cost)
- **Sources:** `docs/dev/en/explanation/counting-choices.md` (the reasons), `docs/dev/en/reference/counting-model.md` (the facts it explains).
- **What it explains:**
  - why a day has required work and a cost, and why the cost is the overlap with the day's working time, with the example of 24 December;
  - why units smaller than a day (480 to a day);
  - why the lowest layer wins, and then the forced rules and the manual override;
  - why mandatory leave under own leave costs nothing extra.
- **Voice:** impersonal.

### Task 7: The how-to `part-time` and the explanation `part-time-counting`

**Files:**
- Create: `docs/user/{en,de}/howto/part-time.md`, `docs/user/{en,de}/explanation/part-time-counting.md`
- Modify: `docs/user/{en,de}/reference/{new-plan,plan-settings}.md` (links from `#working-time`)
- **Research:** § 3 and § 5 BUrlG in the law's own text. Find how German labour courts convert an allowance for fewer working days, as the Federal Labour Court's rulings or official guidance state it. Record each source and its date; no legal advice.
- **`part-time` (how-to):**
  - set the work week in the New dialog or Plan settings: "frei", "halb", "ganz" (`new-plan.md`, "Working time");
  - enter the allowance oneself;
  - see what a day costs in the day detail.
  - A work week with start dates in a rule set is described only as far as `counting-model.md` and `file-format.md` state it.
- **`part-time-counting` (explanation):**
  - the two common methods: a free weekday with required work 0 and a reduced allowance, against required work ½ on every day;
  - what each means in restlos;
  - that partial entitlements can be rounded as § 5 BUrlG states, and that restlos doesn't round: the user enters the allowance;
  - the source is the spec's "Work week with validity" text, which Task 11 moves here;
  - it links `counting`.

### Task 8: The reference topic `day-rules`

**Files:**
- Create: `docs/user/{en,de}/reference/day-rules.md`
- Modify: `docs/user/{en,de}/reference/{calendar-sources,day-detail}.md` (links)
- **Anchors:** `holidays`, `rules`, `outdated`.
- **Sources:** `holiday-rules.md`, `day-rules-format.md`, `holiday-data-format.md`, `counting-model.md`, `explanation/holiday-sources.md` for reasons it names in one clause.
- **`#outdated`,** from the spec's "Maintaining holiday data": the holiday data can become outdated, and the plan's own day rules or iCal files take precedence. It says this openly, as the spec asks, with the precedence as the reference states it.

### Task 9: The reference topic `calendar`

**Files:**
- Create: `docs/user/{en,de}/reference/calendar.md`
- Modify: `docs/user/{en,de}/reference/{day-detail,keyboard-shortcuts}.md` (links)
- **Anchors:** `views`, `marking`, `selection`, `allowance-bar`, `problems`.
- **Sources:** `calendar-views.md`, `calendar-interaction.md`, `day-cell.md`, `allowance-display.md`, `problems.md`, `keyboard-shortcuts.md`.

### Task 10: The tutorial `first-plan` and its link on the start screen

**Files:**
- Create: `docs/user/{en,de}/tutorials/first-plan.md`
- Modify:
  - `src/ui/screens/StartScreen.svelte`: a muted link-styled button "Neu hier? Erste Schritte" / "New here? Getting started" (`start.firstSteps`). It sits after "Neuer Plan" in the DOM and the Tab order, opens `help.show({ topic: "first-plan" }, button)` inside its click, and is not the first focus;
  - `src/ui/i18n/{de,en}.json`;
  - `docs/dev/en/reference/start-screen.md`: the link;
  - `e2e/start.spec.ts`: its Tab walks, if they list the start screen's stops.
- **The steps,** each ending with what to do after closing the help, with the UI label (design, "Tutorial steps"), for example "Schließe die Hilfe und wähle {ui:start.newPlan}.":
  1. a new plan through the New dialog's ways, place, working time and period (`new-plan.md`);
  2. the calendar and marking a day as leave (`calendar-interaction.md`);
  3. the day detail (`day-detail.md`);
  4. the allowance bar (`allowance-display.md`);
  5. saving (`file-operations.md`);
  6. printing (`print.md`).
- **Phone width:** each step names the control as the reader finds it at their width. Where a command sits in the menu "Mehr" at the compact toolbar, the step says so (`screen-sizes.md`, `controls.md`).
- **Tests:**
  - `"first-plan: the start screen's link opens the tutorial and Escape returns to the link"`;
  - `"first-plan: Weiterlesen offers the tutorial after it was read"` (Flow A);
  - `"first-plan: the link follows Neuer Plan in the Tab order and is not the first focus"`.
- **The click-through:** a temporary spec, never committed, follows the tutorial's steps literally in German and English at 1280 px and 375 px. Each finding is fixed in the page, or in the app with a test when it is a defect of the app.

### Task 11: The spec moves, issue 0055 and the last checks

- [x] **Move the help parts of the spec** following `docs/dev/en/howto/docs.md`, each with its status line:
  - "Built-in help" goes to `docs/dev/en/reference/help.md`, with the chapters mapped to the topics. "Colors", the web app's installation and "About/Licenses" stay as tracking until they are built.
  - "Work week with validity": its help text is in `part-time-counting`. The section's remaining planned part, if any, stays.
  - "Maintaining holiday data": in `day-rules#outdated`.
  - ".ics export (RFC 5545)": the help part is in `calendar-apps` and `calendar-file.md`, "Calendar apps".
  - "Own templates: workflow and help": the help page and item 3 are in `typst-templates` and `typst-data`.
  - "Multilingual support": the bilingual help, in `docs/dev/en/reference/multilingual-support.md`.
  - "Delivery format": the Firefox note is in `firefox-saving`. The Safari and iPhone pointers stay as tracking with the GitHub Pages version.
- [x] **Issue 0055 (move the spec into the docs):** each row of these sections follows its move.
- [x] **`README.md`:** the privacy sections (German and English) name the browsers as the help's `privacy` page now does ("Chrome, Edge and other Chromium browsers").
- [x] **Issue 0112 (manual checks of the help):** add a check of the tutorial with Orca: follow its first step from the start screen's link.
- [x] **`npm run check`, then the e2e of `e2e/help-guides.spec.ts`, `e2e/help-dialogs.spec.ts` and `e2e/help.spec.ts` in Chromium, Firefox and WebKit.** Commit.
