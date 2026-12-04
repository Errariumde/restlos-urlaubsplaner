<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A dialog "Einstellungen" ("Settings"), reachable from the start screen and the toolbar, shows and changes what this device remembers, turns the single-letter shortcuts off, and exports and imports the settings as `restlos.einstellungen.json`.

**Architecture:**
- **Task 1:** the settings model gets the shortcuts switch, the reason for missing storage and a change of several fields in one transaction; the key handling reads the switch.
- **Task 2:** the settings file as pure functions: write, read, and what a file would change.
- **Task 3:** the dialog's first page and its three entries, with the half-day times shared with the iCal import page.
- **Task 4:** export and import in the dialog.

**Tech Stack:** TypeScript, Svelte 5, Vitest (no DOM and no IndexedDB), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-23-settings-recovery-design.md`, calls 2, 4, 5, 6, 11 (settings texts) and 13, without the recovery switch and its import warning. Texts, DOM order, focus and announcements: `docs/superpowers/specs/2026-11-24-settings-dialog-ux-check.md` ("Elements in DOM order", "Focus and announcements", "Texts"), called "the UX check" below. It wins over the package's UX review where they differ; the first section of the UX check says where and why.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `settings-dialog`, made from `wp-settings-recovery`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout -- <file>`, `git restore` or `git show HEAD:<path> > <path>`. To show RED, write the tests first and run them; never put a file back to its last commit.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`, in the background, since it can take more than ten minutes. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: this plan changes no gallery image and adds none.
- **Engine and page:** the page computes nothing about the plan itself; the worker does. No engine code touches storage or the settings.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument. Every key is used through a literal `i18n.t("…")`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone and at 375 px, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Docs rule:**
  - A feature commit updates the reference pages its task names, and any other page it makes false.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "Q", "P" or "R" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

- **Where the code lives:** `src/ui/settings/` holds the dialog, its commands and the settings file. `src/ui/half-days/` takes over `half-times.ts` and `HalfDayTimes.svelte` from `src/ui/plan/sources/`, since two features use them now.
- **The settings fields** are `language`, `mode`, `view`, `weeks`, `align`, `shortcuts` and `halves`, in this order everywhere. `shortcuts` is on by default.
- **Live in other tabs:** `language`, `mode`, `shortcuts`. A late read after the first input sets only `shortcuts`.
- **The reason for missing storage:** `"missing"` or `"newer"`. A connection closed for another tab's upgrade (`versionchange` with a new version) is `"newer"`; any other loss, a failed read and a failed write are `"missing"`.
- **The settings file** holds all seven fields with the values that apply, the language as the one that shows, also when it was never chosen. A field missing from a file isn't changed. There is no way back to the browser's language, and `"auto"` is an invalid value.
- **"Übernehmen" writes every valid field of the file** in one transaction, not only those that differ.
- **The dialog's title stays** "Einstellungen" on both pages; the import page starts with a focused `h3`.
- **Not built here:** the part "Wiederherstellung", the copies' half sentences and the import's warning (recovery plan).
- **The refusal code** `settingsNotSupported` becomes `settingsFile`, since the app can import settings now.

## User flow

```mermaid
flowchart TD
  ST["Start screen: Einstellungen…"] --> D["Page 1: title focused"]
  M["Datei / Mehr → Einstellungen…"] --> D
  D -->|"change a valid value"| S["Applied at once, saved; live line emptied"] --> D
  D -->|"a time invalid"| IV["Error at the field; the line says which times apply; said once when the focus leaves the fieldset"] --> D
  D -->|"storage lost meanwhile"| N["Paragraph at the top; live line says it once"] --> D
  D -->|"Exportieren"| E["Download restlos.einstellungen.json; live line, with the times that apply while one is invalid"] --> D
  D -->|"Importieren…"| P{"Picker"}
  P -->|"cancelled"| D
  P -->|"too large, not readable, other file, newer"| R["Alert in the footer, focused"] --> D
  P -->|"nothing would change"| Z["Import page without Übernehmen"]
  P -->|"changes"| V["Import page: one row per change, what isn't taken over"]
  Z -->|"Zurück, Escape"| BI["Page 1, focus on Importieren…, typed times kept"]
  V -->|"Zurück, Escape"| BI
  BI --> D
  V -->|"Übernehmen"| T["One transaction; page 1; title focused; then the live line; the time fields follow"] --> D
  D -->|"Schließen, Escape"| B["Opener, else the element before, else the screen's h1; invalid times dropped"]
```

## Review Focus

- **An invalid half-day time, then Export, Import or Close.** Export holds the times that apply and says so; the typed times survive the import page; Close drops them after the line said which apply (Task 3 and 4 e2e).
- **A hostile or foreign settings file:** `__proto__` as a field, a hundred unknown fields, names with bidirectional controls or of 10,000 characters, two names equal after the cut, the wrong type for every field, `settings: []`. Nothing throws, nothing outside the valid fields changes, and the names can't turn the sentence round (Task 2 unit tests, Task 4 e2e).
- **The toolbar flips between wide and compact while the dialog is open.** The focus after the close is on the screen's heading, not lost (Task 3 e2e).
- **Storage lost while the dialog is open or while an import applies.** The app goes on with the new values and says that they last until a reload (Task 1 unit, Task 3 e2e).
- **A slow pick that answers after the dialog was closed and opened again.** It changes nothing (Task 4 unit test).

---

### Task 1: The shortcuts switch, the storage's reason and several fields at once

**Files:**
- Modify: `src/ui/storage/store.ts`, `src/ui/storage/db.ts`, `src/ui/state/settings.svelte.ts`, `src/ui/main.ts`, `src/ui/state/keys.ts`, `src/ui/screens/MainScreen.svelte`, `src/ui/files/FileLayer.svelte`
- Test: `tests/ui-dom/state/settings.test.ts`, `tests/ui/state/keys.test.ts`, `e2e/settings.spec.ts`
- Docs: `docs/dev/en/reference/` `files.md`, `architecture.md`, `keyboard-shortcuts.md`, `security.md`, `file-operations.md`, `glossary.md`

**Interfaces:**
- **Produces:**
  - `store.ts`: `type Unavailable = "missing" | "newer"`; `Store.update(name: StoreName, changes: ReadonlyMap<string, (old: unknown) => unknown>): Promise<void>`, one transaction over all keys, where a newer record of one key stays as it is and the others are written; `Store.onlost(listener: (reason: Unavailable) => void): void`.
  - `db.ts`: `openStore(): Promise<Store | { readonly unavailable: Unavailable }>`.
  - `settings.svelte.ts`: `Settings.shortcuts: boolean`; `SettingsState.load(store: Promise<Store | { readonly unavailable: Unavailable }>, limit)`; `SettingsState.unavailable: Unavailable | undefined`, set exactly while `storage` is `"none"`; `SettingsState.setAll(values: Partial<Settings>): void`, which changes all fields at once, writes them in one `update` and posts each on the channel; `set(name, value)` stays.
  - `keys.ts`: `shortcut(event: KeyEvent, letters: boolean): Shortcut | undefined`; with `letters` false, the keys without Ctrl or Cmd give `undefined`.
- **Rules:**
  - `#receive` takes `language`, `mode` and `shortcuts`.
  - A read that ends after the limit and after the first input sets `shortcuts` unless this tab touched it, and nothing else.
  - A transaction that fails for one key writes none.

- [x] **Step 1: Write the failing tests.**
  - **`settings.test.ts`:** extend `CHOSEN` by `shortcuts: false`, so the existing per-field tests cover it. New: `setAll` with three fields calls `update` once with three keys, posts three messages and leaves the other fields; `setAll({ language: undefined })` deletes the record; a newer record of one of them stays and the others are written (with the fake's `update` following the new signature); a failing `update` sets `storage` to `"none"`, `unavailable` to `"missing"` and keeps the new values; `load` with `{ unavailable: "newer" }` gives `"newer"`, with `{ unavailable: "missing" }` and with a rejecting read `"missing"`; `onlost("newer")` gives `"newer"`; `unavailable` is `undefined` while loading and ready; the late-read rule for `shortcuts` before and after `noteInput()`, touched and untouched; a message `{ name: "shortcuts", value: false }` applies, `{ name: "shortcuts", value: 1 }` doesn't.
  - **`keys.test.ts`:** with `letters` false, v, w and k give `undefined`, and Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, Ctrl+O, Ctrl+S and their Cmd forms give what they give with `letters` true.
  - **`e2e/settings.spec.ts`:** a stored `shortcuts: false` (`writeRecords`) makes V, W and K change nothing on the main screen, while Ctrl+Z, Space and H still work.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** `MainScreen` and `FileLayer` pass `settings.values.shortcuts`. In `db.ts`, `versionchange` with `newVersion` null (the database is being deleted) is `"missing"`.
- [x] **Step 4: Docs.**
  - `keyboard-shortcuts.md`: the switch under "Views"; H and the other calendar keys aren't affected.
  - `files.md`: the new row, the live and late-read rules; `architecture.md`: `update` over several keys, `onlost`'s reason.
  - `security.md`: the "Stored records" row says that any schema that isn't newer is accepted, as the code does; "Messages from other tabs" names `shortcuts`.
  - `file-operations.md`, "Drop": "A drop anywhere on the page goes to the app" and the end of "Always caught" ("never navigate") hold once the app shows.
  - `glossary.md`: "Geräte-Einstellungen" names the switch.
- [x] **Step 5: Run the tests, `npm run check`, and `settings.spec.ts` and `keyboard.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Let the device turn the single-letter shortcuts off".

### Task 2: The settings file

**Files:**
- Create: `src/ui/settings/file.ts`, `tests/ui/settings/file.test.ts`
- Modify: `src/ui/plan/sources/half-times.ts`, `src/ui/plan/sources/ics-page.svelte.ts`
- Docs: `docs/dev/en/reference/file-format.md` (a section "Device settings", its limit), `docs/dev/en/reference/security.md` (a row)

**Interfaces:**
- **Consumes:** `Settings`, `validField` from Task 1; `minutesOf` and `timeValue`, which move from `src/ui/plan/sources/ics-page.svelte.ts` to `src/ui/plan/sources/half-times.ts` and are exported there (Task 3 moves the file).
- **Produces:**
  - `SETTINGS_FILE_NAME = "restlos.einstellungen.json"`, `SETTINGS_FILE_BYTES = 65_536`.
  - `FIELDS: readonly (keyof Settings)[]`, the seven names in the plan's order.
  - `writeSettings(values: Settings, language: "de" | "en"): string`: `JSON.stringify(file, null, 2)` and a line break, of `{ schema: "restlos/1", kind: "settings", settings: { language, mode, view, weeks, align, shortcuts, halves } }` with the keys in this order and `halves` as `{ morning: { from: "08:00", to: "12:00" }, afternoon: { from: "12:30", to: "16:30" } }`.
  - `type SettingsRefusal = "plan" | "tooLarge" | "newer" | "unreadable" | "other"`.
  - `interface SettingsFile { readonly values: Partial<Settings>; readonly unknown: readonly string[]; readonly invalid: readonly (keyof Settings)[] }`; `values` never has `language: undefined`.
  - `readSettings(text: string): SettingsFile | { readonly refused: SettingsRefusal }`. Never throws.
  - `changedFields(file: SettingsFile, values: Settings, language: "de" | "en"): readonly (keyof Settings)[]`, in the plan's order; the language compares with the one that shows.
  - `shownNames(names: readonly string[]): { readonly names: readonly string[]; readonly more: number }`: each name without control and bidirectional characters (U+0000–U+001F, U+007F–U+009F, U+200E, U+200F, U+061C, U+202A–U+202E, U+2066–U+2069), cut to 60 code points with "…", an empty one as "…"; at most five, a sixth named when it is the last, so `more` is 0 or at least 2.
- **Rules:**
  - **Order of the checks:** the UTF-8 length (`utf8Length`) over `SETTINGS_FILE_BYTES` is `tooLarge`; a leading byte-order mark is dropped; not JSON or not an object is `other`; `kind` `"plan"` or `"ruleSet"` is `plan`, any other `kind` than `"settings"` is `other`; `schema` `restlos/N` with N over 1 is `newer`, anything else than `"restlos/1"` is `other`; `settings` that isn't an object (an array isn't one) is `other`.
  - **Only own keys** of `settings` count; other keys of the file and keys inside `halves` besides the four are ignored without a name. A repeated key is JSON's last one.
  - A time is a string `HH:MM` of a real minute; `halves` is valid as `validField` says.

- [x] **Step 1: Write the failing tests** (`tests/ui/settings/file.test.ts`): the exact text of `writeSettings(DEFAULTS, "en")`; a round trip of a value other than the default for every field; every refusal with the input that gives it, including a plan file with schema `restlos/2` (`plan`), a settings file with `restlos/2` (`newer`), `restlos/01`, a missing schema, `null`, `[]`, `"x"`, the empty text, a byte-order mark before a good file, 65,536 bytes (read) and 65,537 (`tooLarge`), with a two-byte character at the edge; each field with a wrong type and with an out-of-range value is `invalid`, in the plan's order, and the others are still read; `language: "auto"` is invalid; times `"24:00"`, `"8:00"`, `"08:00:30"`, 480 and out of order are invalid; `{"__proto__": 1, "constructor": 2, "colorSchemes": []}` inside `settings` gives these three as unknown and leaves `Object.prototype` alone; a hundred unknown names; `shownNames` for 0, 5, 6 and 7 names, a name of 61 code points with an astral character at the cut, names with each removed character, an empty name, and two names equal after the cut; `changedFields` for no change, all changes, and the language against the one that shows.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs.** `file-format.md`: what the file holds, each field with its values, what a reader does with missing, unknown and invalid fields, the order of the refusals and the limit of 64 KiB. Say that the app doesn't read it yet; Task 4 changes that.
- [x] **Step 5: Run the tests and `npm run check`, then commit.** Subject: "Write and read the settings file".

### Task 3: The dialog's first page and its entries

**Files:**
- Create: `src/ui/settings/commands.svelte.ts`, `src/ui/settings/SettingsDialog.svelte`, `src/ui/settings/dialog.svelte.ts`, `src/ui/half-days/half-times.svelte.ts`, `e2e/settings-dialog.spec.ts`, `tests/ui-dom/settings/dialog.test.ts`, `tests/ui-dom/half-days/half-times.test.ts`, `docs/dev/en/reference/settings.md`
- Move: `src/ui/plan/sources/half-times.ts` and `src/ui/plan/sources/HalfDayTimes.svelte` to `src/ui/half-days/`
- Modify: `src/ui/state/settings.svelte.ts` and `src/ui/settings/file.ts` (the moved import), `src/ui/plan/sources/ics-page.svelte.ts`, `src/ui/plan/sources/IcsPage.svelte`, `src/ui/controls/Dialog.svelte`, `src/ui/screens/StartScreen.svelte`, `src/ui/screens/Toolbar.svelte`, `src/ui/App.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/start.spec.ts`, `e2e/toolbar.spec.ts`, `e2e/a11y.spec.ts`
- Docs: `docs/dev/en/reference/` `controls.md`, `start-screen.md`, `calendar-sources.md`, `files.md`, `multilingual-support.md`, `keyboard-shortcuts.md`, `glossary.md`, `accessibility.md`; `issues/0085-manual-checks-of-the-kalenderquellen-dialog.md`

**Interfaces:**
- **Consumes:** Task 1.
- **Produces:**
  - `half-times.svelte.ts`: `class HalfTimesState` with `constructor(deps: { halves: () => IcsHalves; setHalves: (halves: IcsHalves) => void })`, `fields`, `errors`, `defaultsShown`, `reset()` (the fields show the times that apply), `set(field, value): boolean` (true when all four are valid and were kept) and `defaults(): void`. `IcsPageState` uses it and keeps its own `times`, `timeErrors`, `setTime`, `defaultTimes` and `defaultsShown`.
  - `HalfDayTimes.svelte` takes `fields`, `errors`, `line`, `hint`, `defaultsShown`, `onset`, `ondefaults`, `onleave?` (the focus left the fieldset), `heading?` (the legend holds an `h3`) and the bindable `element`; it no longer knows `IcsPageState`.
  - `commands.svelte.ts`: `settingsCommands` with `open` (state), `opener`, `show(opener: HTMLElement)` and `close()`.
  - `dialog.svelte.ts`: `class SettingsDialogState`, which Task 4 extends: the live line as a message (`{ kind: "halvesKept" } | { kind: "noStorage" }`) with a count for repeats, its half-day times (`HalfTimesState`), `opened()`, `change(name, value)`, which empties the live line and sets the field, and `leaveTimes()`.
  - `Dialog.svelte`: `restoreFocus` ends with `document.querySelector<HTMLElement>("h1[tabindex='-1']")` after the opener and the previous element.

**What it does** (texts, order, roles and descriptions exactly as in the UX check, "Elements in DOM order", "Focus and announcements" and "Texts", without its part "Einstellungen sichern", the alert and the import page):
- **Entries:** the start screen's button after the language switch; last in "Datei" and last in "Mehr", each set apart (`apart`), with "Datei" or "Mehr" as the opener. `toolbar.fileLabel` changes.
- **Page 1** with the dialog id `settings`: the intro, the storage paragraph only while `settings.storage` is `"none"`, the fieldsets "Anzeige", "Tastatur" and "Halbtagszeiten", "Schließen". The mode and view switches have no icons, each with a visible label; the segmented groups may wrap in this dialog only. "Nach Wochentag ausrichten" always shows, with its hint.
- **Description:** `intro`, and `intro storage` while there is no storage.
- **Changes** apply at once through `settings` (the language through `i18n.choose`). The focus stays.
- **Half-day times:** as the UX check's Q3 says. The line is `sources.ics.fullDay`, or `settings.halvesKept` while a field has an error.
- **Live line** in the `footer`, always mounted, `div aria-live="polite" aria-atomic="true"`, filled through `announced` so a repeat is said again, emptied by every change and opening; the text lies in the footer's own space above the actions and takes none while empty.
- **Storage lost while open:** the paragraph appears, the description follows, and the live line says it once.

- [x] **Step 1: Write the failing tests.**
  - **`half-times.test.ts`:** what the existing `ics-page.test.ts` pins about the fields, on the class alone; `reset()` after an invalid entry.
  - **`dialog.test.ts`:** `change` empties the live line; `leaveTimes()` with an error gives `halvesKept` each time, without one nothing; the storage's loss gives `noStorage` once, and not when it was missing at the opening; an opening resets everything.
  - **`settings-dialog.spec.ts`** (Chromium, Firefox, WebKit):
    - each of the three entries opens the dialog with the title focused, by pointer and by keyboard, and Escape and "Schließen" give the focus back to the entry's opener;
    - the toolbar flips: opened from "Datei" at 1280 px, narrowed to 375 px, closed: the screen's `h1` has the focus; the same from "Mehr" to wide;
    - each control changes the app behind at once and is stored; the language switch keeps its focus and changes the dialog's texts, and the title isn't focused again;
    - "Nach Wochentag ausrichten" shows in the tiles with its description;
    - the shortcuts switch off: after the close V changes nothing, Ctrl+Z still works, and it survives a reload; a second page of the context follows at once (not in WebKit, which delivers no message on `file:`);
    - an invalid time: the error, the line, the live line once after leaving the fieldset, nothing stored; a close and a new opening show the times that apply; "Standardzeiten" sets and stores the defaults and focuses the first field (set the fields with `fill`, never with typed digits);
    - the iCal import page uses the same stored times;
    - without storage (missing, newer, and lost while open): the paragraph, the description, the live line only for the loss;
    - at 375 px and at 320 px in German and English, the content's `scrollWidth` is its `clientWidth`, and at 375 px the start screen doesn't scroll sideways;
    - axe finds nothing on the start screen and in the dialog, light and dark.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs.** `settings.md` describes the dialog (entries, page, changes, half-day times, live line, storage); `controls.md`: the entries, the File menu's name, `Dialog`'s last focus target, the dialogs' table; `accessibility.md`: the live line; `start-screen.md`: the button; `calendar-sources.md`, `keyboard-shortcuts.md`, `multilingual-support.md` ("The main screen's toolbar switches the language …"), `files.md` and the glossary ("Einstellungen" as the dialog's short name) point to it. Issue 0085 (manual checks of the Kalenderquellen dialog) gets the typed times in the settings dialog, with why it matters more there.
- [x] **Step 5: Run the tests, `npm run check`, and `settings-dialog.spec.ts`, `settings.spec.ts`, `start.spec.ts`, `toolbar.spec.ts`, `save.spec.ts`, `calendar-sources.spec.ts`, `a11y.spec.ts` and `gallery.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Add the settings dialog".

### Task 4: Export and import

**Files:**
- Create: `src/ui/settings/ImportPage.svelte`, `src/ui/settings/labels.ts` (names and values in words), `tests/ui/settings/labels.test.ts`
- Modify: `src/ui/controls/Dialog.svelte`, `src/ui/settings/dialog.svelte.ts`, `src/ui/settings/SettingsDialog.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `src/engine/file/report.ts`, `src/engine/file/read.ts`, `src/ui/files/entries.ts`, `tests/ui-dom/settings/dialog.test.ts`, `tests/engine/file/read-envelope.test.ts`, `tests/ui/files/entries.test.ts`, `e2e/settings-dialog.spec.ts`, `e2e/open.spec.ts`
- Docs: `docs/dev/en/reference/` `settings.md`, `files.md`, `file-format.md`, `file-operations.md`, `start-screen.md`, `controls.md` (primary buttons, `Dialog`'s `page`), `security.md`, `docs/dev/en/explanation/file-kinds.md`; the spec's "Delivery format", "Files: plan file, rule set and settings", "What is stored where" and "Format" parts that this builds, with their status lines; `issues/0024-ux-proposals-for-the-ui-branch.md` (proposal 7 adopted), `issues/0039-off-switch-for-single-letter-shortcuts.md`

**Interfaces:**
- **Consumes:** Tasks 1 to 3.
- **Produces:**
  - `Dialog.svelte`: a prop `page?: unknown`; when it changes, the content is scrolled to its top before the focus moves.
  - `labels.ts`: `settingName(field, t): string`, `settingValue(field, values: Settings, language: "de" | "en", t, locale): string`, with the names and values of the UX check's "Texts".
  - `dialog.svelte.ts`: `page: "settings" | "import"`; `live` also `{ kind: "exported"; kept: boolean } | { kind: "imported" }`; `refusal: SettingsRefusal | undefined`, with a count so the same refusal is inserted again; `picking`; `pick(file: PickedFile): Promise<void>`; `imported: { file: string; content: SettingsFile; canApply: boolean } | undefined`; `apply()`, `back()`, `export()`; a focus target as `SourcesPage` has.

**What it does** (exactly as in the UX check):
- **"Einstellungen sichern"** is the last part of page 1: the hint before the buttons, "Exportieren", "Importieren…", a hidden file input only while the dialog is open.
- **Export** downloads `writeSettings(…)` with `download` from `src/ui/files/writing.ts`; `app.downloads` doesn't count it.
- **Pick:** a size over `SETTINGS_FILE_BYTES` plus a byte-order mark refuses before reading; a read that fails is `unreadable`; a ticket lets a pick that answers after a close, a new opening or another pick change nothing; "Importieren…" is `ariaDisabled` meanwhile.
- **Refusal:** in the footer, `role="alert"`, `tabindex="-1"`, focused; it goes at the next press of "Importieren…" or "Exportieren", a page change and an opening. It and the live line empty each other.
- **Import page:** rows only for changed fields, keyed by field and following the values while it shows; whether "Übernehmen" shows is fixed when the page opens; what isn't taken over in the notice style; "Übernehmen" is described by the rows and the notice.
- **"Übernehmen"** runs `settings.setAll` with every valid field and drops the language override; page 1; the content at its top; the title focused; one frame later the live line `imported`, in the new language; the time fields follow.
- **"Zurück" and Escape** go back with the focus on "Importieren…" and the typed times kept.
- **Opening a settings file** as a plan (Open, a drop, "Aus Regelwerk…") gives the code `settingsFile` and the new text of `open.refused.settingsFile`.

- [x] **Step 1: Write the failing tests.**
  - **`labels.test.ts`:** the name and the value of each field in German and English, with the example rows of the UX check.
  - **`dialog.test.ts`:** each refusal; a too-large file isn't read; a pick that answers after a close and a new opening, and after a second pick; `canApply`; `apply` sends every valid field in one `setAll`, also those without a row; the typed times survive `back()` and follow `apply()`; `export()` with an invalid time says `kept`.
  - **`settings-dialog.spec.ts`** (Chromium, Firefox, WebKit):
    - export from the start screen: the download's name and text, after changes and with none; from inside the modal dialog in each engine; with an invalid time, the text holds the times that apply and the live line names them;
    - export, change everything, import the export: every field is back, stored in the database, and the title has the focus with the live line filled after it;
    - a round trip to a page of another context that never chose a language: it shows the exporter's language;
    - the import page's rows, intro, unknown and invalid lines, in German and English; no change; Escape and "Zurück"; the content starts at its top at 375 px with a long list of names;
    - hostile names (bidirectional controls, 10,000 characters, two equal after the cut) show cut and in the right order; nothing scrolls sideways at 375 px;
    - each refusal's text on both screens, focused; the same refusal twice; picker cancelled; a file picked right after a refusal;
    - another tab's language change while the import page shows (not in WebKit): texts follow, focus stays, "Übernehmen" stays;
    - no storage: the hint, export and import work, values last until a reload;
    - axe on both pages.
  - **`open.spec.ts`:** the new sentence of `settingsFile`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs.** Move the spec parts; the start screen's "Import device settings" of the spec becomes "Einstellungen…", which is a deviation the design makes, so the reference says what is built. In issue 0039 (off switch for single-letter shortcuts) tick what is done and say that the help's overview and `?` are left until the help exists.
- [x] **Step 5: Run the tests, `npm run check`, and `settings-dialog.spec.ts`, `settings.spec.ts`, `open.spec.ts`, `new-rule-set.spec.ts` and `a11y.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Export and import the device settings".
