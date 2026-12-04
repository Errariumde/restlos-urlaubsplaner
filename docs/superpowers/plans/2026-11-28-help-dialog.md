<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One help dialog, reached from the start screen, the toolbar and the key `?`, that renders the help tree of Plan 1 with Back, Contents and "Weiterlesen", plus the shortcut table it and the key handling read, and the topic `keyboard-shortcuts`.

**Architecture:** One table module lists every key; `shortcut()` and the help's key labels read it, and a test holds the calendar's own key modules to it. `HelpTopic.svelte` renders the closed tree with two recursive snippets. The help dialog is the app's `Dialog` with the name shown as a label, over whatever is open, with an immutable Back history in a plain module and the open state in a Svelte state module.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vitest (pure tests in `tests/ui/`, Svelte state and `svelte/server` rendering in `tests/ui-dom/`), Playwright (Chromium, Firefox, WebKit), ICU catalogs `src/ui/i18n/{de,en}.json`.

**Spec:** `docs/superpowers/specs/2026-11-28-help-design.md`: "User flows" (Entry points, The help dialog, Flow D), "The key `?`", "The shortcut table", "Rendering", "Docs and tracking", "Tests", "Plans" item 2. Plan 1 is built: `src/ui/help/tree.ts`, `helpData(language)` in `src/ui/help/data.ts`, the generated `src/ui/help/topics.ts`, `docs/dev/en/reference/help.md`.

## Global Constraints

- **Security:** no `{@html}`, no `eval`/`new Function`, no network at runtime. The help renders only from the tree.
- **Texts:** every user-visible string in both catalogs, through the `ui-texts` how-to (`docs/dev/en/howto/ui-texts.md`); ICU messages, no sentences built by concatenation. Labels in English use “…”, in German „…“, as the catalogs do.
- **Help pages:** reference pages are indicative and impersonal; German without gender characters; the style rules of `docs/dev/en/reference/documentation-style.md`. Facts only from `docs/dev/en/reference/`. The English page first, the German twin in the same commit, then `npm run help:sync -- de <page>` and `npm run help:topics`.
- **Sizes:** rem for text, spacing and breakpoints; px only for borders, outlines, shadows and marks up to 16 px.
- **Browsers:** features of the current Firefox ESR only (`:popover-open`, `showModal()` and `getModifierState("AltGraph")` are there).
- **Packages:** no new package. Svelte components: run the Svelte MCP autofixer on new or changed components when the tool is available.
- **Licences:** EUPL-1.2 for code, CC-BY-4.0 for docs and help pages, Lucide's licence for the icon, through `REUSE.toml`; `reuse lint` passes.
- **Repository text** stands on its own; an issue number carries a short description; docs and code never cite `docs/SPEC.md`; a task that builds a part of the spec moves that part with the move steps of `docs/dev/en/howto/docs.md` (the move unchanged first, then the rewrite) and keeps the section's status line true.
- **Commands:** npm scripts only (`npm run …`, `npm test -- <files>`); never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand. e2e only as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=<browser>`.
- **Checks:** `npm run check:fast` before each commit of a task but the last, `npm run check` before its last. One check, suite, build or e2e run at a time on the computer.
- **Screenshots:** never `--update-snapshots`. New images of a new gallery section are written by their first run and committed. An existing image that changes is not replaced: list it, with what changed, in the issue of Task 4 (status `waiting`) for the maintainer.
- **Git:** on `help-dialog` in `/home/ai/Projekte/restlos-urlaubsplaner`; `git add` in a call of its own, then a plain `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`. Never sign, push or tag; never `git stash`, `git reset`, `git checkout --`, `git restore`. Never touch `tests/perf/baseline.json` or `.claude/`; never `npm run perf -- --update`.

## Review Focus

1. **Windows AltGr:** `?` typed with AltGr on Windows arrives with `ctrlKey` and `altKey` both true. With `getModifierState("AltGraph")` true it opens the help; Ctrl+? and Alt+? without AltGr do nothing. Task 1.
2. **A menu or popover over the screen:** with the File menu, the More menu or the day detail's popover open, `?` does nothing and types nothing into the page; it opens nothing behind the layer. Task 4.
3. **No help data:** a page without the blocks (`helpData` undefined) shows one line saying the help couldn't load, with Close, and never throws. Task 3.
4. **Back after a re-render:** Back restores the scroll and focuses the followed link although the topic was rendered again; the focus never lands on `body`. Task 6.
5. **Narrow and large text:** at 375 px wide and at 200 % text, the dialog keeps its bar in view, the page itself never scrolls sideways, and a wide table scrolls inside its group, which is a Tab stop while it overflows. Task 6.

---

### Task 1: The shortcut table

**Files:**
- Create: `src/ui/state/shortcut-table.ts`, `src/ui/state/key-labels.ts`, `src/ui/state/platform.ts`, `src/ui/calendar/action-keys.ts`
- Modify: `src/ui/state/keys.ts`; `src/ui/calendar/keyboard.svelte.ts` (uses `calendarKeyOf`); `src/ui/calendar/gestures.svelte.ts` (imports `isMac`); `scripts/build/help/sources.ts` (actions and groups from the table); `scripts/help-sync.js`; `src/ui/i18n/{de,en}.json`; `docs/dev/en/reference/keyboard-shortcuts.md` ("Matching keys", the table module); `docs/dev/en/reference/help.md`
- Test: `tests/ui/state/shortcut-table.test.ts`, `tests/ui/state/key-labels.test.ts`, `tests/ui/state/keys.test.ts`

**Interfaces:**
- Consumes: `navKeyOf` (`src/ui/calendar/grid-nav.ts`); `readHelpInput` (`scripts/build/help/sources.ts`).
- Produces:

```ts
// src/ui/state/shortcut-table.ts (pure: no Svelte, no DOM; the build imports it)
export type ShortcutGroup = "calendar" | "views" | "file" | "help";
export const SHORTCUT_GROUPS: readonly ShortcutGroup[]; // ["calendar", "views", "file", "help"], the overview's order
export type KeyToken = "Ctrl" | "Shift" | "Move" | "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End"
  | "PageUp" | "PageDown" | "Space" | "Delete" | "Backspace" | "Enter" | "ContextMenu" | "Escape" | "?"
  | "H" | "K" | "O" | "P" | "S" | "V" | "W" | "Y" | "Z";
export type ShortcutAction = "move" | "weekEdge" | "monthEdge" | "month" | "extend" | "toggle" | "half" | "remove" | "detail"
  | "endSelection" | "undo" | "redo" | "view" | "align" | "weeks" | "open" | "save" | "print" | "help";
export interface ShortcutEntry {
  readonly action: ShortcutAction;
  readonly group: ShortcutGroup;
  readonly keys: readonly (readonly KeyToken[])[]; // alternatives, each a combination, the first one is the main one
  readonly single: boolean;                         // the single-key switch (device setting `shortcuts`) turns it off
  readonly by: "shortcut" | "calendar" | "browser"; // keys.ts matches it, the calendar's modules do, or the browser (not taken over)
  readonly describe: `shortcut.${ShortcutAction}`;  // catalog key of the short description
}
export const SHORTCUTS: readonly ShortcutEntry[];
export function shortcutEntry(action: ShortcutAction): ShortcutEntry;
export function ariaKeyshortcuts(action: ShortcutAction): string; // "Control+Z Meta+Z"
// src/ui/state/keys.ts
export type Shortcut = "undo" | "redo" | "open" | "save" | "view" | "align" | "weeks" | "help"; // the entries `by: "shortcut"`
export function shortcut(event: KeyEvent, single: boolean): Shortcut | undefined; // KeyEvent gains `getModifierState?(key: string): boolean`
// src/ui/state/key-labels.ts (pure: the caller passes the catalog lookup)
export function keyLabel(token: KeyToken, t: (key: string) => string, mac: boolean): string;
export function comboLabel(combo: readonly KeyToken[], t: (key: string) => string, mac: boolean): string; // joined by "+"
// src/ui/state/platform.ts
export function isMac(): boolean; // moved unchanged from gestures.svelte.ts
// src/ui/calendar/action-keys.ts (pure)
export type CalendarKey = "toggle" | "half" | "remove" | "detail" | "endSelection";
export function calendarKeyOf(event: { readonly key: string; readonly code: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): CalendarKey | undefined;
```

- **The rows,** in this order, each `[action, group, keys, single, by]`:
  - calendar, `by: "calendar"`, `single: false`: `move` `[[ArrowLeft], [ArrowRight], [ArrowUp], [ArrowDown]]`; `weekEdge` `[[Home], [End]]`; `monthEdge` `[[Ctrl, Home], [Ctrl, End]]`; `month` `[[PageUp], [PageDown]]`; `extend` `[[Shift, Move]]`; `toggle` `[[Space]]`; `half` `[[H]]`; `remove` `[[Delete], [Backspace]]`; `detail` `[[Enter], [ContextMenu]]`; `endSelection` `[[Escape]]`;
  - calendar, `by: "shortcut"`, `single: false`: `undo` `[[Ctrl, Z]]`; `redo` `[[Ctrl, Y], [Ctrl, Shift, Z]]`;
  - views, `by: "shortcut"`, `single: true`: `view` `[[V]]`; `align` `[[W]]`; `weeks` `[[K]]`;
  - file, `single: false`: `open` `[[Ctrl, O]]` and `save` `[[Ctrl, S]]`, `by: "shortcut"`; `print` `[[Ctrl, P]]`, `by: "browser"`;
  - help: `help` `[["?"]]`, `single: true`, `by: "shortcut"`.
- **`shortcut()`** walks the `by: "shortcut"` rows. Letters keep the rules of `keyboard-shortcuts.md` ("Matching keys"): typed letter first, then `event.code`; Ctrl stands for Ctrl or Cmd; Shift must match the combination exactly; Alt matches nothing; a single letter needs `single`. **`?`:** `event.key === "?"`, Shift ignored, needs `single`; with Ctrl, Cmd or Alt nothing, unless `getModifierState?.("AltGraph")` is true, which allows Ctrl and Alt (Windows sends AltGr as both), but never Cmd. No `event.code` fallback for `?`.
- **Key names** (`key.<name>` in the catalogs; letters and `?` show as they are; Ctrl shows "Cmd" on a Mac in both languages):

| Token | de | en |
| --- | --- | --- |
| Ctrl | Strg | Ctrl |
| Shift | Umschalt | Shift |
| Move | Bewegungstaste | movement key |
| ArrowLeft, ArrowRight, ArrowUp, ArrowDown | Pfeil nach links, Pfeil nach rechts, Pfeil nach oben, Pfeil nach unten | Left arrow, Right arrow, Up arrow, Down arrow |
| Home, End | Pos1, Ende | Home, End |
| PageUp, PageDown | Bild auf, Bild ab | Page Up, Page Down |
| Space | Leertaste | Space |
| Delete, Backspace | Entf, Rücktaste | Delete, Backspace |
| Enter | Eingabetaste | Enter |
| ContextMenu | Kontextmenütaste | Menu key |
| Escape | Esc | Esc |

- **The descriptions** `shortcut.<action>`: short, indicative, from the "Action" column of `keyboard-shortcuts.md`, with the glossary's German terms; `help` is "öffnet die Hilfe" / "opens the help".

- [x] **Step 1: Write the failing tests.**
  - `shortcut-table.test.ts`:
    - `"agrees with the calendar's keys"`: every combination of every `by: "calendar"` row, as an event (`Move` stands for each of `move`'s keys; `Ctrl` sets `ctrlKey`; a letter sets `key` in lower case and `code` `Key<L>`; `Space` is `" "`), is recognised by `navKeyOf` or `calendarKeyOf` as that row's action; and every key that `navKeyOf` or `calendarKeyOf` recognises, out of every named token with and without Ctrl and Shift and every letter A–Z, is in a calendar row.
    - `"shortcut() matches the shortcut rows and nothing else"`: each combination of each `by: "shortcut"` row gives its action with `single` true; the single rows give undefined with `single` false; Ctrl+P gives undefined.
    - `"has a description and key names in both catalogs"`: every `describe` key and every `key.*` name is in `de.json` and `en.json`.
    - `"names the keys for aria-keyshortcuts"`: `ariaKeyshortcuts("undo") === "Control+Z Meta+Z"`, `ariaKeyshortcuts("redo") === "Control+Y Meta+Y Control+Shift+Z Meta+Shift+Z"`, `ariaKeyshortcuts("help") === "?"`, `ariaKeyshortcuts("view") === "V"`.
  - `keys.test.ts` keeps every existing case and adds: `"?"` with and without Shift gives `"help"`; with `single` false undefined; Ctrl+`?` and Alt+`?` undefined; `ctrlKey` and `altKey` with `getModifierState("AltGraph")` true gives `"help"`; `metaKey` with AltGraph undefined.
  - `key-labels.test.ts`: `comboLabel(["Ctrl", "Shift", "Z"], de, false) === "Strg+Umschalt+Z"`, the same with `mac` true `"Cmd+Umschalt+Z"`, `comboLabel(["Shift", "Move"], en, false) === "Shift+movement key"`, `keyLabel("?", en, false) === "?"`.
- [x] **Step 2: Run them and see them fail:** `npm test -- tests/ui/state/shortcut-table.test.ts tests/ui/state/key-labels.test.ts tests/ui/state/keys.test.ts`.
- [x] **Step 3: Implement** the four modules; `keyboard.svelte.ts` calls `calendarKeyOf` for Space, H, Delete, Backspace, Enter, the context-menu key and Escape with the behaviour it has; `sources.ts` passes `new Set(SHORTCUTS.map((entry) => entry.action))` and `new Set(SHORTCUT_GROUPS)`, so `{shortcut:…}` and `{shortcuts:…}` resolve and the "is current" test runs with them.
- [x] **Step 4: Carry the two wording points of Plan 1:** `help.md` "A further language" says a misplaced file under a further language's folder fails, like one under an app language's; `npm run help:sync` with a missing `docs/user/sync.json` says again that it can be written as `{}`, in the one-line form.
- [x] **Step 5: Run the tests and see them pass,** then the calendar and keyboard e2e: `… npm run test:e2e:file -- e2e/keyboard.spec.ts --project=chromium`.
- [x] **Step 6: Docs:** `keyboard-shortcuts.md` names the table module, the `?` matching, and that the calendar's modules are held to the table by the test; `help.md` says `{shortcut:action}` and `{shortcuts:group}` name rows and groups of the table.
- [x] **Step 7: Check and commit.**

### Task 2: The renderer

**Files:**
- Create: `src/ui/help/HelpTopic.svelte`, `src/ui/help/HelpShortcuts.svelte`, `src/ui/controls/side-scroll.ts`
- Modify: `src/ui/i18n/{de,en}.json`; `docs/dev/en/reference/help.md` ("Rendering"); `docs/SPEC.md` "Built-in help" (the "Build" sentence on `HelpTopic.svelte` and "Help syntax" move)
- Test: `tests/ui-dom/help/help-topic.test.ts`

**Interfaces:**
- Consumes: `HelpTopic`, `Block`, `Inline` (`src/ui/help/tree.ts`); `HelpTopicId` (`src/ui/help/topics.ts`); `SHORTCUTS`, `shortcutEntry`, `comboLabel` (Task 1); `i18n.t(key, args, locale)`.
- Produces:

```ts
// HelpTopic.svelte props
interface Props {
  topic: HelpTopic;
  locale: Locale;
  mac: boolean;
  /** A topic link was followed: its target, and its index among the links of the page in document order. */
  onfollow: (target: { topic: HelpTopicId; anchor?: string | undefined }, linkIndex: number) => void;
}
// HelpShortcuts.svelte props: { group: ShortcutGroup; locale: Locale; mac: boolean }
// side-scroll.ts: a Svelte action; while the box is wider inside than outside it is a Tab stop (tabindex 0)
export function sideScroll(node: HTMLElement): { destroy(): void };
```

- **The markup:**
  - the title `<h2 tabindex="-1" data-help-title>`; a level-2 heading `<h3>`, level 3 `<h4>`; a heading with an anchor gets `data-anchor` and `tabindex="-1"`;
  - `<p>`; `<ul>` or `<ol>` with `start` when it isn't 1; in a tight list an item's paragraphs render their inline nodes without `<p>`;
  - a table, a code block and a shortcuts table sit in `<div role="group" aria-label=…>` with `sideScroll`, named `help.table` "Tabelle" / "Table" or `help.code` "Code" / "Code"; the table has `<thead>` with `<th scope="col">`; code is `<pre><code>`;
  - a shortcuts table has the columns `help.keyColumn` "Taste" / "Key" and `help.actionColumn` "Aktion" / "Action", one row per entry of the group, the alternatives separated by ", ";
  - `strong`, `em`, `codeSpan` → `<strong>`, `<em>`, `<code>`;
  - a topic link `<a href="#<topic>" data-help-link="<index>">`; its click is `preventDefault`ed and calls `onfollow`, also with a modifier key, and `auxclick` is `preventDefault`ed;
  - an external link `<a href target="_blank" rel="noopener noreferrer">`, its children, a space and `<span>` with `help.externalNote` "(Webseite, öffnet einen neuen Tab)" / "(web page, opens a new tab)";
  - `ui` → `help.label` „{label}“ / “{label}”;
  - a key → the action's first combination as `<kbd>` holding one `<kbd>` per token, joined by "+".

- [x] **Step 1: Write the failing test** `help-topic.test.ts`: render with `render` from `svelte/server` after `registerCatalog` of both catalogs, from a hand-built topic holding every node kind:
  - `"renders every node kind"`: the title as `h2`, levels 2 and 3 as `h3` and `h4`, the anchor's `data-anchor`, `ol start="3"`, a tight and a loose list, the table's `th scope="col"`, `pre code`, `strong`, `em`, `code`;
  - `"renders links"`: the topic link's `href="#privacy"` and `data-help-link` 0 and 1 in order; the external link's `target`, `rel` and note in both languages;
  - `"renders labels and keys per language and platform"`: `{ui}` as „Neuer Plan“ in de and “New plan” in en; `{shortcut:undo}` as `Strg` + `Z` in de, `Ctrl` + `Z` in en, `Cmd` + `Z` with `mac`;
  - `"renders a group's shortcuts"`: the views group gives three rows, V, W and K, with their descriptions;
  - `"escapes text"`: a text node `<script>` comes out as `&lt;script&gt;`.
- [x] **Step 2: Run it and see it fail:** `npm test -- tests/ui-dom/help/help-topic.test.ts`.
- [x] **Step 3: Implement** the components and the action, with two recursive snippets (blocks, inlines) and no `{@html}`.
- [x] **Step 4: Run it and see it pass.**
- [x] **Step 5: Docs and spec:** `help.md` "Rendering", the markup above in prose; move the spec's sentence on `HelpTopic.svelte` and "Help syntax".
- [x] **Step 6: Check and commit** (the move unchanged first, then the rewrite).

### Task 3: The help dialog

**Files:**
- Create: `src/ui/help/history.ts`, `src/ui/help/view.ts`, `src/ui/help/help.svelte.ts`, `src/ui/help/HelpDialog.svelte`, `src/ui/help/HelpContents.svelte`, `src/ui/help/HelpBar.svelte`
- Modify: `src/ui/controls/Dialog.svelte`; `src/ui/App.svelte` (mounts `<HelpDialog />` after the settings dialog); `src/ui/i18n/{de,en}.json`; `docs/dev/en/reference/help.md` ("The dialog"); `docs/dev/en/reference/controls.md` (the `Dialog` props); `docs/SPEC.md` "Built-in help" ("Help dialog", apart from the "?" that Plan 3 adds)
- Test: `tests/ui/help/history.test.ts`, `tests/ui/help/view.test.ts`, `tests/ui-dom/help/help-contents.test.ts`

**Interfaces:**
- Consumes: `HelpTopic.svelte` (Task 2); `helpData`, `HelpData`; `textLanguage` (`src/ui/i18n/locale.ts`).
- Produces:

```ts
// src/ui/help/history.ts (pure, immutable)
export type HelpPage = { readonly kind: "contents" } | { readonly kind: "topic"; readonly topic: HelpTopicId; readonly anchor?: string | undefined };
export interface HelpEntry { readonly page: HelpPage; readonly scrollTop: number; readonly linkIndex: number | undefined }
export class HelpHistory {
  static start(page: HelpPage): HelpHistory;
  readonly page: HelpPage;
  readonly canBack: boolean;
  follow(to: HelpPage, from: { scrollTop: number; linkIndex: number | undefined }): HelpHistory;
  back(): { history: HelpHistory; entry: HelpEntry } | undefined; // entry: where to scroll and which link to focus
}
// src/ui/help/view.ts (pure)
export type HelpView = { readonly kind: "missing" } | { readonly kind: "contents"; readonly data: HelpData } | { readonly kind: "topic"; readonly topic: HelpTopic };
export function viewOf(data: HelpData | undefined, page: HelpPage): HelpView; // "missing" without data or without the topic
// src/ui/help/help.svelte.ts
export interface HelpRequest { readonly topic?: HelpTopicId | undefined; readonly anchor?: string | undefined } // no topic: Contents
class Help {
  open: boolean;                       // $state
  history: HelpHistory;                // $state.raw
  lastRead: HelpTopicId | undefined;   // $state; the last topic shown in this page session, never stored
  opener: HTMLElement | undefined;
  show(request: HelpRequest, opener: HTMLElement | undefined): void; // a fresh history every time
  go(history: HelpHistory): void;      // sets the history; a topic page becomes lastRead
  close(): void;
}
export const help: Help;
// Dialog.svelte, two new props; every other dialog keeps its look and behaviour
nameAs?: "heading" | "label";          // "label": the title is a <p> at the top of the scrolling content, still the dialog's name
scroller?: HTMLDivElement | undefined; // $bindable: the scrolling content box
// HelpContents.svelte props: { data: HelpData; lastRead: HelpTopicId | undefined; onfollow: HelpTopic.svelte's onfollow }
// HelpBar.svelte props: { canBack: boolean; atContents: boolean; onback(): void; oncontents(): void; onclose(): void }
```

- **The dialog:** named `help.name` "Hilfe" / "Help" with `nameAs: "label"`; Escape and `dialog.close` "Schließen" close it; the focus goes back as `Dialog` does it.
- **Focus:** on opening and after a link or "Inhalt", the page's title heading, or the heading at the anchor, scrolled into view. After "Zurück", the saved scroll position and the followed link (by its index, `focus({ preventScroll: true })`), or the title heading when the page was left by "Inhalt".
- **The bar:** "Zurück" (`help.back` "Zurück" / "Back") and "Inhalt" (`help.contents` "Inhalt" / "Contents") at the start, Close at the end. "Zurück" is `visibility: hidden` while the history can't go back, "Inhalt" on the Contents page.
- **Contents:** the heading `help.contents`; with `lastRead` a link `help.continue` "Weiterlesen: {title}" / "Continue: {title}"; then the quadrants tutorials, howto, reference and explanation, each with at least one topic, as an `h3` (`help.quadrant.<q>`: "Erste Schritte" / "Getting started", "Anleitungen" / "How-to guides", "Nachschlagen" / "Reference", "Hintergrund" / "Background") and a list of links in the order of `data.order`.
- **Missing data:** one paragraph `help.missing` "Die Hilfe konnte nicht laden. Lade die Seite neu." / "The help couldn't load. Reload the page.", no "Zurück" or "Inhalt", the focus on Close.

- [x] **Step 1: Write the failing tests.**
  - `history.test.ts`: `"starts without Back"`; `"follows and goes back with the scroll and the link"` (two follows, two backs, the entries' `scrollTop` and `linkIndex` in reverse order); `"leaves the old history unchanged"`.
  - `view.test.ts`: `"is missing without data"`; `"is missing for a topic the data lacks"`; `"gives the topic or the contents"`.
  - `help-contents.test.ts` (`svelte/server`): `"lists the quadrants in order and leaves empty ones out"`; `"shows Weiterlesen only after a topic"`.
- [x] **Step 2: Run them and see them fail.**
- [x] **Step 3: Implement** the modules and components and the two `Dialog` props.
- [x] **Step 4: Run them and see them pass,** then the gallery's dialog images in Chromium unchanged: `… npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium -g dialog`.
- [x] **Step 5: Docs and spec:** `help.md` "The dialog" (name, focus, links, Back, Contents, "Weiterlesen", external links, closing, no state between openings, phones), `controls.md` the two `Dialog` props; move the spec's "Help dialog" sentence but its "?" part.
- [x] **Step 6: Check and commit.**

### Task 4: The entry points and the key `?`

**Files:**
- Create: `src/ui/icons/circle-help.svg` (the controller puts it there, copied from lucide-static 1.60.0), `src/ui/state/text-input.ts`, `src/ui/help/help-key.ts`, `e2e/help.spec.ts`, an issue `issues/<next>-approve-the-gallery-images-with-the-help-button.md`
- Modify: `src/ui/icons/names.ts` (`help: "circle-help"`); `REUSE.toml` (the Feather-derived list: Feather's `help-circle` is Lucide's `circle-help`); `src/ui/screens/StartScreen.svelte`; `src/ui/screens/Toolbar.svelte`; `src/ui/screens/MainScreen.svelte` (imports `takesText`); `src/ui/controls/{Button,IconButton,Checkbox,Segmented}.svelte` (a `keyshortcuts` prop, and `title` on `Button` and `Checkbox`); `src/ui/help/HelpDialog.svelte` (the key); `src/ui/i18n/{de,en}.json`; `docs/dev/en/reference/{controls,start-screen,settings,keyboard-shortcuts,help}.md`; `docs/SPEC.md` "Built-in help" (the keyboard table's `?` row and "in menus next to the entries")
- Test: `tests/ui/help/help-key.test.ts`, `tests/ui/state/shortcut-table.test.ts` (the hint), `tests/ui/icons/parse.test.ts` (the file list), `e2e/help.spec.ts`

**Interfaces:**
- Consumes: `help.show` (Task 3); `shortcut`, `ariaKeyshortcuts`, `shortcutEntry`, `comboLabel`, `isMac` (Task 1).
- Produces:

```ts
// src/ui/state/text-input.ts: moved unchanged from MainScreen.svelte
export function takesText(target: EventTarget | null): boolean;
// src/ui/help/help-key.ts (pure)
export function opensHelp(
  event: { readonly repeat: boolean; readonly defaultPrevented: boolean } & Parameters<typeof shortcut>[0],
  context: { readonly single: boolean; readonly takesText: boolean; readonly layerOpen: boolean },
): boolean;
```

- **Buttons:**
  - the start screen: "Hilfe" (`help.name`) right after "Einstellungen…", no icon;
  - the wide toolbar: a last group with "Hilfe", icon `help`;
  - the More menu: "Hilfe" in the block of "Einstellungen…", before it; the More button is the opener, as `fromMenu` does it. The File menu stays as it is.
  - Each opens Contents: `help.show({}, opener)`.
- **The key:** `HelpDialog.svelte`'s window `keydown` opens Contents, `preventDefault`, when `opensHelp` holds: `shortcut()` gives `"help"` with `single` = `settings.values.shortcuts`, not `repeat`, not `defaultPrevented`, not in a field that takes text, and no `dialog[open]` or `:popover-open` on the page (Plan 3 adds the dialogs with a topic). The opener is left unset, so the focus goes back to the element that had it.
- **Keys on controls:** `aria-keyshortcuts` from `ariaKeyshortcuts` on both "Hilfe" buttons, "Rückgängig", "Wiederholen", "Speichern" (both forms), the view switch, "Kalenderwochen" and "Nach Wochentag ausrichten"; those of a single-key row only while the switch is on. A `title` naming the key (`comboLabel`, "Strg+S") only on text buttons and checkboxes, whose title is separate from the name; an `IconButton` keeps its bare label.
- **The switch's texts:** `settings.shortcuts` "Tastenkürzel mit einer Taste" / "Single-key shortcuts"; `settings.shortcutsHint` names V, W, K and `?`, the rest of its text as it is.
- **The gallery images:** the wide toolbar's new group changes existing images. Run `… npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox`, keep the failing images as they are, and write the issue (`status: waiting`, area ui) that lists each changed image with what changed, the question whether to replace them, and the recommendation to replace them with `npm run test:e2e:update` once looked at.

- [x] **Step 1: Write the failing tests.**
  - `help-key.test.ts`: `"opens on ? outside fields and layers"`; `"does nothing with the switch off, in a field, with a layer open, held, or prevented"`, one case each.
  - `shortcut-table.test.ts`: `"the switch's hint names every single key"`: each `single` row's first key is in `settings.shortcutsHint` of both catalogs.
  - `parse.test.ts`: the folder list with `circle-help.svg`.
  - `e2e/help.spec.ts`:
    - `"Hilfe on the start screen opens the contents"`: the dialog named "Hilfe", the focus on the heading "Inhalt"; Escape gives the focus back to the button;
    - `"Hilfe in the wide toolbar and in More"`: at 1280 px the toolbar's button, at 375 px the More menu's entry, each back to its opener;
    - `"? opens the contents and gives the focus back"`: on the start screen, and on the main screen with a day focused, back on that day;
    - `"? does nothing where it must not"`: with the switch off (the "Hilfe" button still opens), in the name field of Plan settings (the field gets "?"), with the File menu open, and while the help is open (one open dialog);
    - `"? with AltGr"`: a dispatched `keydown` with `key: "?"`, `ctrlKey`, `altKey` and `modifierAltGraph: true` opens it, in the browsers whose `getModifierState` reads the init;
    - `"aria-keyshortcuts follows the switch"`: "?" on "Hilfe" while on, none while off.
- [x] **Step 2: Run them and see them fail.**
- [x] **Step 3: Implement** the buttons, the key, the props and the texts.
- [x] **Step 4: Run the tests and see them pass,** `e2e/help.spec.ts` in all three browsers, and the gallery run above for the issue.
- [x] **Step 5: Docs and spec:** `controls.md` (the "Hilfe" group, the More entry, the icon table with 16 icons and `help`), `start-screen.md` (the button), `settings.md` (the switch's texts), `keyboard-shortcuts.md` (a "Help" group with `?`, where it works, the switch, `aria-keyshortcuts` and the titles), `help.md` ("Entry points", "The key `?`"); move the spec's `?` row and "in menus next to the entries".
- [x] **Step 6: Check and commit.**

### Task 5: The topic `keyboard-shortcuts`

**Files:**
- Create: `docs/user/en/reference/keyboard-shortcuts.md`, `docs/user/de/reference/keyboard-shortcuts.md`
- Modify: `docs/user/help.json` (`order`: `["keyboard-shortcuts", "privacy"]`); `docs/user/sync.json` (by the command); `src/ui/help/topics.ts` (by the command); issue 0039 (off switch for single-letter shortcuts); `docs/SPEC.md` "Built-in help" (the overview)
- Test: `tests/scripts/help-shortcuts-topic.test.ts`

**Interfaces:**
- Consumes: `readHelpInput`, `buildHelp` (Plan 1); `SHORTCUTS`, `SHORTCUT_GROUPS` (Task 1).
- Produces: the topic `keyboard-shortcuts` with the anchors `calendar`, `views`, `file`, `help`, `single-key`.

- **The page,** a reference page, title "Keyboard shortcuts" / "Tastenkürzel":
  - one section per group in `SHORTCUT_GROUPS` order with its anchor, a sentence on where its keys work (from the dev page `keyboard-shortcuts.md`) and the paragraph `{shortcuts:<group>}`;
  - the section `single-key`: the switch `{ui:settings.shortcuts}` in `{ui:settings.title}` turns off `{shortcut:view}`, `{shortcut:align}`, `{shortcut:weeks}` and `{shortcut:help}`, while the shortcuts with Ctrl and the calendar's keys stay; a screen reader in browse mode doesn't pass `?` to the page, and the "Hilfe" button always opens the help.

- [x] **Step 1: Write the failing test** `help-shortcuts-topic.test.ts`: `"names exactly the single-key shortcuts in the switch's section"`: in both languages, the `key` nodes between the heading `single-key` and the next heading are the `single` rows' actions, in table order; `"shows every group"`: one `shortcuts` block per group.
- [x] **Step 2: Run it and see it fail.**
- [x] **Step 3: Write both pages,** then `npm run help:sync -- de reference/keyboard-shortcuts.md` and `npm run help:topics`.
- [x] **Step 4: Run it and see it pass.**
- [x] **Step 5: Issue and spec:** issue 0039 gets its two criteria ticked, `status: done`, `closed:` and its notes; move the spec's "in the help as an overview".
- [x] **Step 6: Check and commit.**

### Task 6: The gallery section and the dialog's e2e

**Files:**
- Create: `src/gallery/sections/HelpSection.svelte`, `src/gallery/sections/help-sample.ts`
- Modify: `src/gallery/params.ts` (`"help"` in `SECTIONS`), `src/gallery/Gallery.svelte`, `src/gallery/i18n/{de,en}.json`, `e2e/help.spec.ts`, `e2e/a11y.spec.ts`, the new images under `e2e/__screenshots__/gallery.spec.ts/`
- Test: `e2e/help.spec.ts`, `e2e/a11y.spec.ts`, `e2e/gallery.spec.ts`

**Interfaces:**
- Consumes: `Dialog` with `nameAs`, `HelpTopic.svelte`, `HelpBar.svelte` (Tasks 2–3).
- Produces: `export function helpSample(t: (key: string) => string): HelpTopic;` a topic with every block and inline kind, its texts from the gallery catalogs (`gallery.help.*`).

- **The section** shows the open dialog as the app shows it: `Dialog` named "Hilfe" as a label, `HelpTopic` with the sample, `HelpBar` with "Zurück" shown.
- [x] **Step 1: Write the failing tests** in `e2e/help.spec.ts`:
  - `"Back restores the scroll and the followed link"`: Contents → scroll → a topic → "Zurück": the same `scrollTop` and the focus on that link;
  - `"Inhalt and Weiterlesen"`: a topic → "Inhalt": no "Inhalt" button, "Zurück" shown; close, open again: "Weiterlesen: Tastenkürzel"; after a reload, none;
  - `"Ctrl+P prints the view's sheet while the help is open"`, as `e2e/print.spec.ts` checks the mounted sheet;
  - `"fits a phone and 200 % text"`: at 375 × 700 px and with the root font size at 200 %, the bar in view, `document.documentElement.scrollWidth` not over the window's, and the shortcuts table's group a Tab stop that scrolls sideways;
  - in `a11y.spec.ts`: `"the help dialog passes axe"` on Contents and on `keyboard-shortcuts`.
- [x] **Step 2: Run them and see them fail** where the behaviour is missing; fix it in the Task 3 modules.
- [x] **Step 3: Add the gallery section;** its first run writes its images (Chromium and Firefox, every mode, width and right-to-left the spec takes); look at each, then run again and see them pass.
- [x] **Step 4: Run** `e2e/help.spec.ts` and `e2e/a11y.spec.ts` in the three browsers.
- [x] **Step 5: Check and commit,** with the new images.

### Task 7: The click-through and the issues

**Files:**
- Create: `issues/<next>-search-in-the-help.md` (`status: open`), `issues/<next>-manual-checks-of-the-help.md` (`status: waiting`)
- Modify: what the click-through finds, inside this plan's files; `docs/SPEC.md` "Built-in help" status line
- Test: the specs a fix touches

- [x] **Step 1: Click through headless** (Chromium, as `e2e/` starts the built file), in German and English, light and dark, at 1280 px and 375 px: the start screen's "Hilfe", Contents, `keyboard-shortcuts`, Back, "Inhalt", "Weiterlesen", Escape; the toolbar's "Hilfe" and More; Flow D (a focused day, `?`, the tables, Escape back to the day). Save the screenshots under `$TMPDIR` and write each finding with the element, the state, what shows and what should, as the design's "The help dialog" and "Flow D" describe it.
- [x] **Step 2: Fix** each finding inside the design, with a test where one fits; a finding outside it becomes an issue.
- [x] **Step 3: The issues:** "Search in the help" (open): for when the help passes about 40 topics. "Manual checks of the help" (waiting): Orca on the help dialog, VoiceOver and Safari with nested modals, the Firefox ESR's Escape on two stacked dialogs, the Android back gesture closing the whole help, and the dev server's error overlay for a broken help page; each with the steps and what should happen.
- [x] **Step 4: Spec status line** of "Built-in help": what remains for Plans 3 and 4.
- [x] **Step 5: Check and commit.**
