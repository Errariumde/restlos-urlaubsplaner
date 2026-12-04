<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help in the dialogs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every modal dialog and the day detail get a "?" that opens their own help topic at the anchor of the page that shows. The key `?` does the same on the topmost layer, and "Mehr dazu" buttons in notes and refusals lead to the topic at its anchor.

**Architecture:**
- **The "?":** `Dialog.svelte` takes an optional help target and draws a "?" in its title row.
- **The layer stack:** a small stack in `src/ui/help/layers.svelte.ts` records every open layer (dialogs, sheets, popovers) with its target or none. The key `?` reads its top.
- **The topics:** each dialog's topic is a reference page in both languages, written from the dev reference pages. The dialog names its anchors through the generated `HelpAnchor` type.

**Tech Stack:** Svelte 5, TypeScript, Vitest, Playwright, the help sources of Plan 1 (`docs/user/`, `npm run help:sync`, `npm run help:topics`).

**Spec:** `docs/superpowers/specs/2026-11-28-help-design.md`: "Entry points", "The help dialog", "The key `?`", "Topics", "Tests", "Plans" item 3. Plans 1 and 2 are built: the help tree and its checks, `HelpTopic.svelte`, `HelpDialog.svelte` with `help.show(request, opener)`, the shortcut table, the key `?` on the screens, the topics `keyboard-shortcuts` and `privacy`; reference `docs/dev/en/reference/help.md`.

## Global Constraints

- **Security:** no `{@html}`, no `eval`/`new Function`, no network at runtime.
- **Texts:** every user-visible string in both catalogs, through `docs/dev/en/howto/ui-texts.md`; ICU messages, no sentences built by concatenation; English labels in “…”, German in „…“; German UI texts use du.
- **Help pages:**
  - They are reference pages: indicative and impersonal, German without gender characters, the style rules of `docs/dev/en/reference/documentation-style.md`.
  - Facts come only from `docs/dev/en/reference/`. A help page that would contradict one is a defect of the wrong one.
  - Labels are written `{ui:key}` (a message without arguments) and keys `{shortcut:action}`, never copied.
  - Order of work: the English page first, then the German twin in the same commit, then `npm run help:sync -- de <page>` after checking the German, then `npm run help:topics`.
  - A topic's anchors are exactly the ones this plan names. A dialog names them through `HelpAnchor<"<topic>">`.
- **Sizes:** rem for text, spacing and breakpoints; px only for borders and marks up to 16 px.
- **Browsers:** features of the current Firefox ESR only.
- **Packages:** no new package. Run the Svelte MCP autofixer on changed components when it is available.
- **Licences:** EUPL-1.2 for code, CC-BY-4.0 for docs, help pages and issues; `reuse lint` passes.
- **Repository text** stands on its own. An issue number carries a short description. Docs and code never cite `docs/SPEC.md`. Plan 4 moves the spec's help parts; this plan only keeps the "Built-in help" status line true.
- **Commands:** npm scripts only. Never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand. e2e only as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=<browser>`.
- **Checks:**
  - `npm run check:fast` between a task's commits, and `npm run check` before its last; the perf gate counts only when the task changed a file it loads.
  - One check, suite, build or e2e run at a time.
  - Run `free -m` before each run, and don't start one with less than 3 GB available.
- **Screenshots:** never `--update-snapshots`. An existing gallery image that changes is added, with what changed, to issue 0110 (approve the gallery images with the help button), which waits for the maintainer.
- **Git:**
  - Work on `help-dialogs` in `/home/ai/Projekte/restlos-urlaubsplaner`.
  - Run `git add` in a call of its own, then a plain `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Never sign, push or tag. Never `git stash`, `git reset`, `git checkout --` or `git restore`.
  - Never touch `tests/perf/baseline.json` or `.claude/`.

## Review Focus

1. **The help over another dialog:**
   - One Escape closes only the help, and a second one closes the dialog below.
   - The browser's forced close of the help, as `forceClose` sends it, closes only the help.
   - The focus goes back to the "?" or to the element that had it at `?`. Task 1.
2. **A page change while the help isn't open:** the "?" of a dialog with several pages opens the anchor of the page that shows now, not the page it was opened on (New's steps, Kalenderquellen's pages, the settings' import page). The owning task's e2e.
3. **The day detail as a popover:**
   - Its "?" opens the help with `showModal()`, which closes the popover.
   - After Escape, the focus is on the day the detail belonged to, never on `body`. Task 9.
4. **`?` in a field inside a dialog** types the character and opens nothing; `?` in a dialog without a topic, or in a menu, does nothing. Task 1.
5. **"Mehr dazu" inside a dialog** (the Open dialog's refusal) opens the help over that dialog, and Escape returns to the button. Task 7.

---

### Task 1: The "?", the layer stack, the key in dialogs and "Mehr dazu"

**Files:**
- Create: `src/ui/help/layers.svelte.ts`, `src/ui/help/MoreButton.svelte`, `e2e/help-dialogs.spec.ts`
- Modify:
  - `src/ui/controls/Dialog.svelte` (the `help` prop and the "?");
  - `src/ui/controls/Sheet.svelte` and `Popover.svelte` (push a layer, an optional `help` prop);
  - `src/ui/help/help-key.ts` and `HelpDialog.svelte` (the key reads the top layer);
  - `src/gallery/sections/DialogSection.svelte` (a help target, so the gallery shows the "?");
  - `scripts/perf-cache.ts` (the import scan carried from Plan 2);
  - `src/ui/i18n/{de,en}.json`;
  - `docs/dev/en/reference/{help,controls}.md`;
  - issue 0110 (approve the gallery images with the help button), with the changed images.
- Test: `tests/ui/help/layers.test.ts`, `tests/ui/help/help-key.test.ts`, `tests/scripts/perf-cache.test.ts`, `e2e/help-dialogs.spec.ts`, `e2e/gallery.spec.ts`

**Interfaces:**
- Consumes: `help.show(request, opener)`, `HelpRequest` (`src/ui/help/help.svelte.ts`); `HelpTopicId`, `HelpAnchor` (`src/ui/help/topics.ts`).
- Produces:

```ts
// src/ui/help/layers.svelte.ts
export interface HelpTarget { readonly topic: HelpTopicId; readonly anchor?: string | undefined }
/** Records an open layer (a modal dialog, a sheet, a popover) with its help target, or none; returns its removal. */
export function pushLayer(target: () => HelpTarget | undefined): () => void;
/** The top layer: undefined without a layer, else its target (undefined when it has none). */
export function topLayer(): { readonly target: HelpTarget | undefined } | undefined;
// Dialog.svelte, Sheet.svelte, Popover.svelte: a new optional prop
help?: HelpTarget | undefined; // read when "?" or the key is pressed, so it follows the page that shows
// src/ui/help/help-key.ts: replaces opensHelp; the event type is opensHelp's
export function helpKeyAction(
  event: { readonly repeat: boolean; readonly defaultPrevented: boolean } & Parameters<typeof shortcut>[0],
  context: { readonly single: boolean; readonly takesText: boolean; readonly top: { readonly target: HelpTarget | undefined } | undefined },
): "contents" | HelpTarget | undefined;
// MoreButton.svelte props: { target: HelpTarget; subject: string } // visible "Mehr dazu", accessible name "Mehr dazu: {subject}"
```

- **The "?":**
  - With `help` set, `Dialog.svelte`'s title row holds the `h2` and, at its end, an `IconButton` with icon `help`, named `help.about` "Hilfe zu „{title}“" / "Help on “{title}”".
  - A click calls `help.show(target, button)`, so the focus comes back to the "?".
  - The help dialog itself never gets one.
- **The layer stack:**
  - `Dialog.svelte` pushes its layer on opening and removes it on closing, and so do `Sheet.svelte` and `Popover.svelte`.
  - The help dialog pushes a layer without a target.
- **The key:** `helpKeyAction` gives:
  - `"contents"` without a layer, as Plan 2 does;
  - the top layer's target when it has one;
  - undefined with a layer without a target, with the switch off, in a field that takes text, held, or prevented.
  - The opener is left unset, so the focus goes back to the element that had it.
- **"Mehr dazu":**
  - A text button, `help.more` "Mehr dazu" / "More about this".
  - Its accessible name is `help.moreAbout` "Mehr dazu: {subject}" / "More about this: {subject}", so the visible label is part of the name.
  - A click calls `help.show(target, button)`.
- **The import scan:** a comment inside an import's binding list (`import {\n a, // why\n} from "./x"`) no longer hides the import. Strip comments before scanning, keep the closure's test, and add this case.

- [x] **Step 1: Write the failing tests.**
  - `layers.test.ts`: `"keeps the order and removes the right layer"`; `"reads the target when asked"`.
  - `help-key.test.ts`: `"opens the top layer's topic"`; `"does nothing on a layer without a topic"`; the Plan 2 cases.
  - `perf-cache.test.ts`: `"follows an import with a comment in its bindings"`.
  - `e2e/help-dialogs.spec.ts`, on the gallery's dialog section:
    - `"? opens the dialog's topic"`: it shows the topic's heading, or the anchor's.
    - `"one Escape closes only the help"`: a second Escape closes the dialog, and the focus is on the "?" between them.
    - `"the forced close of the help leaves the dialog open"`.
    - `"the key ? in the dialog opens its topic"`.
    - `"? in a field of the dialog types the character"`.
    - `"? with a menu open does nothing"`.
- [x] **Step 2: Run them and see them fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them and see them pass,** in the three browsers. Then run the gallery spec in Chromium and Firefox, and add each changed image to issue 0110 with what changed.
- [x] **Step 5: Docs:**
  - `help.md`, "Entry points" (the "?" of dialogs, "Mehr dazu") and "The key `?`" (the top layer).
  - `controls.md` (the `help` prop of `Dialog`, `Sheet` and `Popover`, and `MoreButton`).
- [x] **Step 6: Check and commit.**

### Tasks 2–8: One topic and its dialog each

Each task writes one reference topic in both languages and gives its dialog the target.
- **Files:**
  - the topic, `docs/user/{en,de}/reference/<topic>.md`;
  - `docs/user/help.json` (the topic in the order below);
  - `sync.json` and `src/ui/help/topics.ts`, by the commands;
  - the dialog's component, with `help={…}` and the anchor per page;
  - a test in `e2e/help-dialogs.spec.ts`.
- **The anchors** are the ones listed for the task, and nothing else.
- **The page:**
  - one `##` section per part of the dialog, saying what each part is and does, in the indicative;
  - labels as `{ui:…}`;
  - links to the other topics by ID where the dev pages connect them;
  - no advice and no steps (those come with the how-tos of Plan 4).
- **The test:**
  - `"<topic>: ? opens its topic at the page that shows"`: for each page with its own anchor, open the dialog on that page, press "?", and see the anchor's heading focused.
  - Then Escape gives the focus back to the "?".
- **`help.json` `order`**, for the reference group: `day-detail`, `new-plan`, `plan-settings`, `calendar-sources`, `calendar-file`, `print`, `files`, `settings`, `recovery`, `keyboard-shortcuts`, `privacy`. Plan 4 inserts its topics.

| Task | Topic | Dialog (file) | Anchors | Page → anchor | Facts from |
| --- | --- | --- | --- | --- | --- |
| 2 | `new-plan` | `src/ui/files/NewDialog.svelte` | `ways`, `place`, `working-time`, `period`, `rule-set`, `next-period` | ways page → `ways`; Empty's steps → `place`, `working-time`, `period`; the rule set's steps → `rule-set`; next period → `next-period` | `new-plan.md` |
| 3 | `plan-settings` | `src/ui/plan/PlanSettingsDialog.svelte` | `name`, `place`, `working-time`, `period`, `apply` | one page → none (the title) | `plan-settings.md` |
| 4 | `calendar-sources` | `src/ui/plan/sources/SourcesDialog.svelte` | `list`, `ics`, `other`, `export`, `refusals` | list → none; ics → `ics`; other → `other`; export → `export`; and a "Mehr dazu" in the list page's refusal alert → `refusals` | `calendar-sources.md`, `ical-import.md` |
| 5 | `calendar-file` | `src/ui/export/IcsDialog.svelte` | `options`, `left-out`, `times` | one page → none | `calendar-file.md` |
| 6 | `print` | `src/ui/print/PrintDialog.svelte` | `sheets`, `options`, `typst`, `templates` | main page → none; Vorlagen page → `templates` | `print.md` |
| 7 | `files` | `src/ui/files/OpenDialog.svelte`, `ChooseDialog.svelte`, `UnsavedPrompt.svelte`; notes in `FirstSaveNote.svelte` and `RevisionNote.svelte` | `open`, `choose`, `unsaved`, `save`, `first-save`, `revision`, `other-tab`, `refusals`, `recovery-copy` | Open dialog: the copy page → `recovery-copy`, refused → `refusals`, others → `open`; Choose → `choose`; Unsaved → `unsaved`; "Mehr dazu" in the first-save note → `first-save`, the revision note → `revision`, the other-tab note → `other-tab`, the refusals `newerSchema` and `settingsFile` → `refusals` | `file-operations.md`, `files.md` |
| 8 | `settings` and `recovery` | `src/ui/settings/SettingsDialog.svelte`; `src/ui/recovery/DiscardDialog.svelte`, `OffDialog.svelte` | `settings`: `display`, `keyboard`, `recovery`, `backup`, `import`; `recovery`: `discard`, `off` | settings: main → none, import → `import`, recoveryOff → `recovery`; Discard → `recovery#discard`; Off → `recovery#off` | `settings.md`, `start-screen.md`, `files.md` |

Notes for the table:
- **Task 4:** the refusal alert's "Mehr dazu" sits next to its sentence, before the optional action button.
- **Task 6:** the design sends the Vorlagen page's "?" to the how-to `typst-templates`. Plan 4 writes that how-to and switches the target then.
- **Task 7:**
  - The `files` page names the Firefox setting only as a fact from `file-operations.md`. Plan 4's how-to `firefox-saving` and its "Mehr dazu" in the download note come later.
  - A "Mehr dazu" inside the Open dialog opens the help over it (Review Focus 5).
- **Task 8:** the recovery Off dialog and the settings' confirmation page share their texts. Each links the other's topic where the dev pages connect them.

### Task 9: The day detail

**Files:**
- Create: `docs/user/{en,de}/reference/day-detail.md`.
- Modify: `src/ui/calendar/DayDetail.svelte`; `docs/user/help.json`; `sync.json` and `topics.ts` by the commands; `docs/dev/en/reference/day-detail.md` (its "?"); `e2e/help-dialogs.spec.ts`; issue 0110 with the day detail's changed gallery images.
- **Anchors:** `leave-bar`, `reasons`, `required`.
- **The "?":**
  - It sits at the end of the detail's heading row, named `help.about` with the detail's label "Details für {date}".
  - It opens `day-detail` with no anchor.
  - From the popover, the help's `showModal()` closes the popover. The opener is the day cell (the popover's anchor), so Escape gives the focus back to the day.
  - From the sheet, the help opens over the sheet, and Escape gives the focus back to the "?".
  - The detail passes its target to `Popover`/`Sheet` through their `help` prop, so the key `?` does the same.
- **The tests:**
  - `"day detail: ? from the popover returns to the day"`;
  - `"day detail: ? from the sheet returns to the ?"` (at 375 px);
  - `"day detail: the key ? opens its topic"`.

### Task 10: The click-through and the issues

- [x] **Click through headless** with a temporary spec that is never committed. Use Chromium, German and English, at 1280 px and 375 px. Cover every dialog's "?" on each of its pages, the key `?` in each dialog, the day detail as popover and sheet, and each "Mehr dazu". Write each finding with the element, the state, what shows and what should.
- [x] **Fix** findings inside the design, with a test. Anything else becomes an issue.
- [x] **Issue 0112** (manual checks of the help): complete the checks that waited for the dialogs' "?". These are VoiceOver and Safari with the help over a dialog, the Firefox ESR's Escape on two stacked dialogs, and Orca on the help over Plan settings.
- [x] **The spec's "Built-in help" status line:** what remains for Plan 4.
- [x] **Check and commit.**
