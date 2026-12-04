<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Built-in help: design of the work package `wp-help`

**Base:** `wp-exports` at `5b9741b` ("Hand off the exports work package"). It waits for the maintainer's merge, as do its bases `wp-settings-recovery` at `89a6c6e` and `wp-calendar-sources` at `9182bf0`. After those merges, `wp-help` is rebased with `git rebase --rebase-merges --update-refs --onto main 5b9741b wp-help`.

**Issues:**

- Issue 0055 (move the spec into the docs), phase 5, "help foundation": help content in `docs/user/<language>/`, and the spec's "Built-in help" section moves into reference.
- Issue 0039 (off switch for single-letter shortcuts), its two open criteria: `?` obeys the switch, and the help's shortcut overview mentions it.
- Help text that built features owe:
  - the part-time counting methods and § 5 BUrlG (spec, "Work week with validity");
  - the notice that holiday data can become outdated (issue 0055, "Maintaining holiday data");
  - the calendar workflows of issue 0010 (iCal import and export of calendar sources), decision 6;
  - privacy, with what the browser stores;
  - the Firefox download setting (spec, "Delivery format"); the pointers for Safari and iPhone users point to the GitHub Pages version, so they wait for it;
  - how calendar apps treat a re-imported export (spec, ".ics export");
  - own Typst templates, with the overlay on an employer's PDF form as the alternative (exports design, Plan 7 result), and the data reference for template authors, generated from the schema (spec, "Own templates: workflow and help", item 3).

## Intent

A person who opens restlos for the first time should find out how to plan their leave without leaving the file. A person in a dialog should get the answer for that dialog in one press. The help works offline, in German and English, and it is written by the project as ordinary Markdown pages that also feed the documentation website later.

### Goals

- One help, reached from the start screen, the main screen, every modal dialog and the day detail, and by the key `?`.
- Topic pages for every built screen and dialog. Add to them the tutorial, the how-tos and the explanations that the built features owe.
- Every label in the help is the app's own text, taken from the catalogs at build time, so it can't drift from the UI.
- The keyboard overview is generated from the one shortcut table that the key handling reads.
- A translation that falls behind its English source fails `npm run check`.

### Non-goals

- The documentation website (mdBook, GitHub Pages): it comes after version 1, as the maintainer decided on 2026-11-21. The help's sources and order are written so that the website can build on them.
- Search in the help: about 20 topics fit one contents page. A new issue tracks search for when the help passes about 40 topics.
- Printing a topic, "Was ist neu", F1.
- The About / Licenses page. It belongs with the licence notices of issue 0076 (licence notices of svelte and intl-messageformat in the built HTML) and the logo of issue 0060 (logo and icon).
- Topics for features that aren't built: rule set commands, colour schemes and the editor, the web app. Their pages come with them.

### Anti-goals

- HTML from the Markdown in the page, or any `{@html}`: the help is data, rendered by Svelte from a closed tree.
- A second copy of a UI label or a key in the help text that can go stale.
- A help that changes what the app does while it is open: Ctrl+P still prints the view's sheet, and nothing is stored.

## Constraints

- AGENTS.md hard rules:
  - no `{@html}` with data, no `eval`, no network at runtime;
  - ICU catalogs in de and en, with no sentences built by concatenation;
  - rem sizes;
  - Firefox ESR features only;
  - REUSE headers: CC-BY-4.0 for the help pages, EUPL-1.2 for the code;
  - packages only from `dependencies.md`.
- markdown-it 15.0.3 is approved (2026-11-14, "with the help"): build-only, not in the HTML. `@types/markdown-it` is not on the list, so the build gets a small local declaration of the API it uses.
- The documentation style rules (`documentation-style.md`) apply to `docs/user/`, and `npm run check` enforces their mechanical part:
  - the pages are in Diátaxis quadrants;
  - they are free of the cut words and of time-relative words;
  - each sentence holds one idea;
  - one page has one mode;
  - reference pages, which most dialog topics are, are indicative and impersonal, with no second person;
  - tutorials and how-tos address the reader, as du in German.
- The size budget: the HTML under 2.5 MB (it is about 1.02 MB). The help is estimated at 90–150 KB for both languages.

## Approaches

**Where the help shows:**

1. **A second modal dialog over the app (chosen).** `showModal()` makes everything outside the top dialog inert. So only another top-layer modal can sit over an open Plan settings dialog. It works from phone to desktop width.
2. **A non-modal side panel (rejected).** It would be inert behind any open dialog, and there is no room for it at 20–32rem width.
3. **A help screen that replaces the app (rejected).** Opening it would close the dialog it explains.

**How the sources become the page:**

1. **markdown-it at build time into a closed, typed tree that Svelte renders (chosen, as the spec decides).** Raw HTML fails the build, and the page gets data, not markup.
2. **A hand-written Markdown parser (rejected).** The maintainer chose a parser package on 2026-11-14.
3. **HTML at build time, shown with `{@html}` (rejected).** It breaks the security rule.

## User flows

The flows were drawn first, and a UX review with web research checked them. Its changes are part of the flows below. The sources it cited are:

- the WAI-ARIA APG dialog pattern;
- the HTML spec on `showModal()` and close watchers;
- the W3C on character-key shortcuts (WCAG 2.1.4);
- NN/g, GOV.UK and Cloudscape on contextual help and links to help;
- WebKit bugs on VoiceOver and nested modals.

### Entry points

```text
Start screen ─── "Hilfe" button, after "Einstellungen…" ──────────────┐
Start screen ─── muted link "Neu hier? Erste Schritte" ───────────────────► the tutorial
Main screen, wide toolbar ─── "Hilfe" button with icon, its own last group ┤
Main screen, compact ─── More menu ─── "Hilfe", before "Einstellungen…" ───┼──► the Contents page
Key `?` on the start screen and the main screen ──────────────────────────┘
Modal dialog ─── "?" in its title row, named "Hilfe zu „{title}“" ───────────► that dialog's topic, at
Day detail, popover and sheet ─── "?" ───────────────────────────────────────► the anchor of its page
Key `?` while a modal dialog or the day detail has the focus ───────────────► the same as its "?"
"Mehr dazu" in a note or a refusal ─────────────────────────────────────────► the topic at its anchor
```

### The help dialog

```text
┌──────────────────────────────────────────────┐
│ Hilfe                                        │  ← the dialog's name, a label, scrolls with the text
│                                              │
│ Urlaub in deinen Kalender bringen            │  ← topic title, h2, takes the focus
│ Text … a topic link … „Exportieren“ …        │  ← {ui:…} labels in the UI's language
│ Section heading                              │  ← h3, with its anchor
│ ┌ table or code: scrolls sideways in a box ┐ │
│                                              │
├──────────────────────────────────────────────┤
│ [Zurück]  [Inhalt]              [Schließen]  │  ← one fixed bar; Zurück and Inhalt keep their space
└──────────────────────────────────────────────┘
```

- **Name:** the dialog is always named "Hilfe" ("Help"). It shows the name as a label, not a heading, so help over Plan settings is "Hilfe" over "Planeinstellungen". The topic title is the dialog's level-2 heading, and its sections are level 3.
- **Focus on open:** the topic heading (`tabindex="-1"`), or the heading of the anchor's section.
- **A topic link** replaces the content in place, pushes the topic and its scroll position onto a Back stack, and focuses the new heading.
- **"Zurück" ("Back")** pops one topic, restores its scroll and focuses the link that was followed (`focus({ preventScroll: true })`). While the stack is empty it is hidden with `visibility: hidden`, so nothing moves when it appears.
- **"Inhalt" ("Contents")** opens the Contents page and pushes like a link. On the Contents page it is hidden the same way.
- **The Contents page:**
  - the four groups "Erste Schritte", "Anleitungen", "Nachschlagen" and "Hintergrund" (tutorials, how-to, reference, explanation), each a heading with a list of topic links in the order of `docs/user/help.json`;
  - above them, "Weiterlesen: {Titel}" ("Continue: {title}") for the last topic read in this page session; it is not stored.
- **External links:**
  - `https:` URLs from an allowlist in the build only;
  - `target="_blank"` and `rel="noopener noreferrer"`;
  - their visible text ends with "(Webseite, öffnet einen neuen Tab)" ("(web page, opens a new tab)").
- **Closing:** Escape and "Schließen" close only the help. The focus goes back to its opener:
  - the dialog's "?";
  - the "Hilfe" button;
  - the "Mehr dazu" button;
  - the element that had the focus at `?`;
  - after the day detail's popover, the focused day, because `showModal()` closes the popover;
  - when the opener is gone, for example after the toolbar changed its form, the screen's level-1 heading, as `Dialog.svelte` already does.
- **No state between openings:** each opening starts fresh, with an empty Back stack.
- **While the help is open:**
  - the `?` key and the "Hilfe" buttons do nothing (they are inert or behind the help);
  - the language stays fixed, because the switch is inert;
  - Ctrl+P prints the view's sheet, or the print dialog's sheet when the help is over it.
- **Phones:**
  - The dialog takes the window's width minus 1rem on each side, at most 85 % of its height.
  - Only the bottom bar is fixed.
  - Wide tables and code blocks scroll sideways in a focusable region named by their caption or by "Tabelle" or "Code".
  - Android's back gesture closes the whole help, since Chromium sends it to the top dialog as a close request. This is accepted for version 1.
- **Opening only from a user's press:** the help opens only inside a click or a key press. Chromium groups dialogs that open without user activation with the one below, so one Escape could close both.

### Flow A: first start

```text
Start screen → "Neu hier? Erste Schritte" → tutorial "Dein erster Plan" (step 1 ends:
  "Schließe die Hilfe und wähle „Neuer Plan“.") → Escape → focus back on the link
  → "Neuer Plan" → New dialog → "?" → topic "Neuer Plan" → Escape → focus on the New dialog's "?"
Later: "Hilfe" → Contents → "Weiterlesen: Dein erster Plan"
```

### Flow B: a field in Plan settings

```text
Plan → Planeinstellungen… → "?" → topic "Planeinstellungen" → link "Teilzeit zählen" (explanation)
  → "Zurück" → "Planeinstellungen" at the same scroll, focus on that link → Escape → focus on "?"
```

### Flow C: an own Typst template

```text
Drucken… → "?" → topic "Drucken" (its Typst section) → link "Eigene PDF-Vorlage erstellen" (how-to)
On the Vorlagen page, "?" opens the how-to directly.
```

### Flow D: keyboard and screen reader

```text
Focus on a day → `?` → Contents → "Tastenkürzel" → the generated tables, with a line naming the
  switch "Tastenkürzel mit einer Taste" in the settings → Escape → focus back on the same day
```

- With the switch off, `?` does nothing, and the "Hilfe" button still works.
- A screen reader in browse mode doesn't pass `?` to the page. The calendar grid's focus mode does.
- The visible "Hilfe" button is the main entry for screen reader users.

### Flow E: the calendar file in another calendar

```text
Datei → Als Kalenderdatei exportieren… → "?" → topic "Kalenderdatei" → link "Urlaub in deinen
  Kalender bringen" (how-to: Google, Outlook, Thunderbird, Nextcloud; delete the restlos calendar and
  create it again before importing a new export; a Nextcloud share link is public)
```

## The key `?`

- **Matching:** `event.key === "?"`, with Shift allowed: `?` needs Shift on the German, US and most other layouts. With Ctrl, Cmd or Alt it does nothing, but AltGr is allowed (`getModifierState("AltGraph")`). There is no `event.code` fallback, because `?` has no fixed physical key.
- **Where it works:**
  - on the start screen and the main screen, where V, W and K work: not in text fields, selects or editable content, and not while a menu sheet is open;
  - in a modal dialog with a help topic, where it does what the dialog's "?" does;
  - in the day detail;
  - only on the topmost layer.
- **A held key** acts once.
- **The switch:** the device setting `shortcuts` turns `?` off with V, W and K. Its label becomes "Tastenkürzel mit einer Taste" ("Single-key shortcuts"), and its hint names V, W, K and `?`. The stored key stays `shortcuts`, so no settings file changes.
- **`aria-keyshortcuts="?"`** is on the "Hilfe" buttons while the switch is on.

## The shortcut table

One module, `src/ui/state/shortcut-table.ts`, lists every key of the app. Each entry has:

- an action id;
- its group (calendar, views, file or help);
- its keys;
- whether the single-key switch covers it;
- the catalog key of its short description.

What reads it:

- `shortcut()` in `src/ui/state/keys.ts` derives its letter and Ctrl-letter matching from the table, and the matching rules of `keyboard-shortcuts.md` ("Matching keys") stay as they are.
- The calendar's movement and action keys stay in `grid-nav.ts` and `keyboard.svelte.ts`. A unit test checks that their keys and the table's calendar rows agree.
- The help's `{shortcut:action}` and the overview tables read the table at runtime, so the key names follow the language ("Strg" or "Ctrl") and macOS shows "Cmd".
- The `aria-keyshortcuts` of the controls that have a key come from it too: the "Hilfe" buttons (`?`), "Rückgängig", "Wiederholen", "Speichern", the view switch, "Kalenderwochen" and "Nach Wochentag ausrichten".
- **Titles:** a tooltip names the key, such as "Strg+Z", only where a control's title is separate from its accessible name. An `IconButton` uses one text for both, and its name stays the bare label. These titles and attributes are the spec's "in menus next to the entries".
- **"Öffnen" and Ctrl+O:** "Öffnen" doesn't name Ctrl+O, because Ctrl+O opens the Open dialog, not the picker.

## Sources

- **Pages:** `docs/user/<language>/<quadrant>/<topic>.md`, English first, German at the same path, changed in the same commit. The topic ID is the file name, unique across the quadrants.
- **`docs/user/help.json`:**
  - `order`, the topic IDs in the order of the Contents page and of the website's summary later; every topic appears exactly once;
  - `aliases`, old topic IDs mapped to current ones, empty at first; an alias never names a current topic and never chains.
- **`docs/user/sync.json`:** per further language and page, the SHA-256 of the English file it matches, with line endings normalised to LF.
  - A German page whose recorded hash differs from the current English page's fails the check.
  - A German-only fix passes.
  - `npm run help:sync -- de <path>` records the hash after someone has checked the German.
  - A language other than English and German only warns.

### The Markdown

<!-- REUSE-IgnoreStart -->

markdown-it parses each page with `html: true`, so raw HTML becomes `html_block` and `html_inline` tokens, which the converter refuses. There is one exception: the page's first block may be its SPDX comment, holding only the lines `SPDX-FileCopyrightText: …` and `SPDX-License-Identifier: CC-BY-4.0`, as every docs page starts. The converter drops it. The converter also refuses every token kind outside the list below, with the file and line from the token's block range.

<!-- REUSE-IgnoreEnd -->

| Node | From |
| --- | --- |
| `heading` (level 1, 2 or 3; one level 1, first) | `#`, `##`, `###`, with an optional `{#id}` at the end |
| `paragraph` | text |
| `list` (bullets or numbers, with its start) | `-`, `1.` |
| `item` | a list item, holding blocks |
| `table` (head row and body rows of inline cells) | GFM table |
| `code` (text and an optional language) | fenced block |
| `shortcuts` (a group) | a paragraph that is only `{shortcuts:<group>}` |
| `text`, `strong`, `em`, `codeSpan` | inline text, `**`, `*`, `` ` `` |
| `link` (topic and optional anchor, or an allowlisted `https:` URL) | `[text](topic)`, `[text](topic#anchor)`, `[text](https://…)` |
| `ui` (the label's text, resolved per language) | `{ui:catalog.key}` |
| `key` (an action id) | `{shortcut:action}` |

- **The topic title** is the level-1 heading. Inside the dialog it renders as the level-2 heading, and the sections go one level down.
- **Anchors:** only explicit `{#id}`, lower case with hyphens. The same id in both languages, since the headings' texts differ.
- **`{ui:key}`:** a key that the catalog of that language doesn't have fails, and so does one whose message takes arguments. It renders in the language's quotation marks („…“ or "…").
- **`{shortcut:action}`:** an action that isn't in the table fails.
- **`{typst:fields}`:** a paragraph that is only this becomes, at build time, an ordinary `table` node: the fields of the Typst data, generated from the schema in `src/ui/print/typst/schema.ts`, the source of `typst-data.md`. It has a column each for the field's path, its type and its description in the page's language. The schema gains a German description beside each English one, and a field without one in a language fails.
- **`?` in a text field** types the character, also inside a dialog.
- **Anything left in braces** that looks like a placeholder fails.
- **No images.**

### The checks

They run in the Vite plugin, which fails the build, and in `npm run check`, through a new `scripts/check-help.js` in its chain. Both use the same converter:

- every token kind and node as above;
- topic links and anchors that resolve, in the same language;
- external links on the allowlist (`scripts/build/help/links.ts`);
- `help.json`: the order lists every topic exactly once, and the aliases are valid;
- **the twin check:** the German page has the English page's headings with their levels and anchors, its topic links, and its placeholders, each in the same order;
- the sync hashes;
- `src/ui/help/topics.ts` is not stale (see below).

The existing style check keeps covering `docs/user/` (path, cut words, the German rules). The relative-link check of `npm run check` skips the topic links of user pages, because the help check resolves them.

### Topic IDs

`npm run help:topics` writes `src/ui/help/topics.ts`:

- the `HelpTopicId` union;
- the quadrant of each topic;
- the anchors of each topic as a typed map.

Code names topics and anchors through it, so typecheck catches a link to a missing one. The check catches a stale file. Together they check both directions.

### Build and data

- A plugin in `scripts/build/help/` follows `exampleData()` in `scripts/build/vite-restlos.ts`: in the build and on the dev server it inserts one data block per language (`help-en`, `help-de`) with `insertDataBlock`. The dev server reloads when a page changes.
- **The block holds:**
  - the topics with their title, quadrant and tree;
  - the order;
  - the aliases.
- **The page** parses a language's block on the help's first opening in that language and keeps it.
- **No compression:** the budget has room, and `DecompressionStream` would add an async step to the first opening. The build reports the help's size.
- The gallery's plugins include the help data, so a gallery section can show a sample topic with every node.

### Rendering

`src/ui/help/HelpTopic.svelte` renders the tree with two recursive snippets, one for blocks and one for inline nodes, and no `{@html}`.

- **A topic link** is an `<a href="#topic">` whose click and Enter are taken over (`preventDefault`), so the page's address never changes.
- **A key** is `<kbd>` elements joined by "+".
- **A table** is a real `<table>` with header cells.

## Topics

The `?` targets and the topic list. Titles are given in German; the English pages have their own.

| Topic ID | Quadrant | Title | Opened by |
| --- | --- | --- | --- |
| `first-plan` | tutorials | Dein erster Plan | "Neu hier? Erste Schritte" |
| `part-time` | howto | Teilzeit einrichten | links |
| `calendar-apps` | howto | Urlaub in deinen Kalender bringen | links |
| `typst-templates` | howto | Eigene PDF-Vorlage erstellen | the Vorlagen page's "?" |
| `firefox-saving` | howto | In Firefox die Datei überschreiben | links from `files` and from "Mehr dazu" in the download note |
| `typst-data` | reference | Daten für Typst-Vorlagen | links from `typst-templates` and `print`; holds `{typst:fields}` |
| `calendar` | reference | Der Kalender | links (views, marking, selection, allowance bar, problems) |
| `day-detail` | reference | Tagesdetail | the day detail's "?" |
| `new-plan` | reference | Neuer Plan | New dialog |
| `plan-settings` | reference | Planeinstellungen | Plan settings dialog |
| `calendar-sources` | reference | Kalenderquellen | Kalenderquellen dialog; its iCal import, other plan and export pages at their anchors |
| `calendar-file` | reference | Kalenderdatei | dialog of the calendar file |
| `print` | reference | Drucken | print dialog |
| `files` | reference | Öffnen und Speichern | the open dialog, the Open dialog of Ctrl+O, the unsaved-changes prompt (anchors); "Mehr dazu" in the first-save, revision and other-tab notes and the refusals `newerSchema` and `settingsFile` |
| `settings` | reference | Einstellungen | settings dialog; its import and confirmation pages at their anchors |
| `recovery` | reference | Wiederherstellungskopien | the recovery Discard and Off dialogs |
| `day-rules` | reference | Feiertage und Tagesregeln | links; holds the notice that holiday data can become outdated |
| `keyboard-shortcuts` | reference | Tastenkürzel | links |
| `privacy` | reference | Datenschutz | links (what the browser stores; that in Chrome and Edge other local HTML files can read it) |
| `counting` | explanation | Wie restlos Urlaub zählt | links |
| `part-time-counting` | explanation | Teilzeit zählen | links (the two methods, § 5 BUrlG) |

- **"Mehr dazu"** ("More about this", `help.more`) in a note or refusal is a button named after its subject. The iCal import's errors on the Kalenderquellen import page get one to `calendar-sources` at its anchor.
- **The `files` topic** describes Open, Save, Save as, Close, the notes and the unsaved-changes prompt. It is impersonal, as reference is. It links the how-to `firefox-saving`, which walks through the Firefox setting "Always ask you where to save files", so that Save overwrites the file instead of collecting copies such as "(1)". The pointers for Safari and iPhone users wait for the GitHub Pages version they point to.
- **The dialog topics** are reference pages: they say what each part of the dialog is and does, in the indicative and without "du". Steps and advice go into a how-to that the page links.
- **Tutorial steps** each end with what to do after closing the help, with the UI label: "Schließe die Hilfe und wähle {ui:start.newPlan}."
- **Facts** come from the reference pages in `docs/dev/en/reference/`, which describe what is built. A help page that would contradict one is a defect of the one that is wrong.

## Docs and tracking

- **New dev reference page `docs/dev/en/reference/help.md`:**
  - the sources, the Markdown subset and its placeholders;
  - the checks, the commands, the build and the data blocks;
  - the dialog and its entry points;
  - the rules of `?`.
- **New explanation page `docs/dev/en/explanation/help-choices.md`:** the approaches above with their reasons.
- **Updated pages:**
  - `keyboard-shortcuts.md` gets `?`, its matching and the table module;
  - `settings.md` gets the switch's new label and hint;
  - `controls.md` gets the "Hilfe" button group, the More menu entry, the "?" of `Dialog.svelte` and the help dialog's form;
  - `start-screen.md` gets the "Hilfe" button and the tutorial link;
  - `day-detail.md` gets its "?";
  - `architecture.md` gets the build plugin and the data blocks;
  - `build-and-ci.md` gets the commands;
  - `dependencies.md` gets markdown-it as installed;
  - `glossary.md` gets "Hilfe" if it needs a term.
- **The spec:**
  - "Built-in help" moves to `help.md`. The chapters "Colors" and installing the web app stay as tracking, until the colour schemes and the GitHub Pages version are built.
  - The help parts of these sections move into the user pages, and their status lines follow:
    - "Work week with validity";
    - "Maintaining holiday data";
    - "Privacy";
    - ".ics export", how calendar apps treat a re-imported file;
    - "Own templates: workflow and help", the help page and item 3's data reference;
    - "Multilingual support", the bilingual help;
    - "Delivery format", the Firefox note.
  - "Delivery format" keeps the Safari and iPhone pointers with the GitHub Pages version.
- **`README.md`** gets a short privacy section that links `docs/user/en/reference/privacy.md`, as issue 0055's Privacy row names it.
- **Issues:**
  - issue 0055's rows follow;
  - issue 0039 closes with the plan that builds `?`;
  - a new issue "Search in the help" (open);
  - a new issue "Manual checks of the help" (waiting): Orca on the help dialog over another dialog, VoiceOver and Safari with nested modals, the Firefox ESR's Escape on two stacked dialogs, the Android back gesture.

## Tests

- **Vitest, the converter and the checks:** every node kind, each refusal with file and line, the twin check, the sync hashes, the order and the aliases, the staleness of `topics.ts`.
- **Vitest, the shortcut table:** its agreement with the calendar's keys, and `shortcut()` unchanged for the existing keys.
- **ui-dom tests of `HelpTopic.svelte`:** every node, topic links, external links, keys on macOS and elsewhere.
- **e2e in Chromium, Firefox and WebKit:**
  - every entry point and its topic;
  - Back with focus and scroll;
  - Contents and "Weiterlesen";
  - Escape over a dialog: one Escape closes only the help, a second the dialog below, including the forced close, as `forceClose` sends it;
  - the focus return for each opener, the day detail's popover included;
  - `?` with Shift and AltGr, in text fields, with the switch off, while the help is open;
  - Ctrl+P while the help is open;
  - phone width and 200 % text;
  - axe on the help dialog.
- **The gallery:** a section with the help dialog and a sample topic in the three schemes.
- **The build:** the size report, and a broken page that fails the build.
- **No perf scenario:** the converter runs at build time and is not engine code. The renderer is UI.

## Plans

1. **`help-sources`:** markdown-it and its local types, the converter, the checks, `help.json`, `sync.json`, `npm run help:sync`, `npm run help:topics`, `scripts/check-help.js`, the data blocks in the build, the dev server and the gallery, and the seed topic `privacy` in both languages. Docs: `help.md` (sources part) and `help-choices.md`.
2. **`help-dialog`:**
   - the shortcut table, with `keys.ts` reading it;
   - `HelpTopic.svelte` and the help dialog with Back, Contents and "Weiterlesen";
   - the "Hilfe" buttons on the start screen and the toolbar, and the More menu entry;
   - `?` with the switch's new texts, and the topic `keyboard-shortcuts`;
   - the gallery section, the e2e tests, and the UX click-through.

   It closes issue 0039.
3. **`help-dialogs`:**
   - the "?" of `Dialog.svelte` and of the day detail;
   - for each dialog, its reference topic in both languages and its "?" with its anchors;
   - the "Mehr dazu" buttons.

   One task per dialog or pair of small dialogs.
4. **`help-guides`:** the tutorial with the start screen's link, the how-tos, the explanations, `calendar`, `day-rules` and `typst-data` with `{typst:fields}` and the schema's German descriptions, the README privacy section, the spec moves and issue 0055's rows.

## Calls

- **The help dialog's name is "Hilfe" and the topic title is its heading:** two dialogs with the same name can't be told apart.
- **`?` allows Shift and AltGr:** `?` needs them on the common layouts, while V, W and K keep their rule.
- **The switch is renamed "Tastenkürzel mit einer Taste" with the key `shortcuts` unchanged:** WCAG 2.1.4 covers punctuation keys, so `?` must be switchable, and `?` is not a letter.
- **Contents is the landing page, plus "Weiterlesen":** the main screen is the whole app, so its topic would be most of the help.
- **No search, no printing, no website link in version 1:** the website comes after version 1, and 20 topics fit one page.
- **Uncompressed data blocks:** the size budget has room.
- **A local declaration for markdown-it:** `@types/markdown-it` would be a new package.
- **Topic links are `<a>` elements whose navigation is taken over:** they are links to people and screen readers, and the address stays.
- **The `{ui:}` labels render with quotation marks:** the docs quote labels the same way.
- **The calendar keys stay in their modules, checked against the table by a test:** moving the grid's key handling into the table would rewrite working code for no gain to a person.
- **Toolbar titles carry the key:** the app's menus have no entries with keys, so this is where "next to the entries" applies.
- **The order of the Contents page is a list in `docs/user/help.json`:** the writers edit it beside the pages, and the website's summary can use it.
- **The dialog topics are impersonal reference pages, and advice goes into how-tos:** the style rules forbid the second person in reference and one page with two modes. The Firefox setting therefore gets its own how-to.
- **The Typst field reference is a help topic generated from the schema, with German descriptions in the schema:** template authors are users of the app. The spec asks for the reference in the help, and a copy written by hand would drift from the data.
- **Safari and iPhone pointers wait for the GitHub Pages version:** they point to it, and it comes after version 1.
- **The SPDX comment is the one HTML block allowed, and the converter drops it:** every docs page carries its licence that way, and REUSE stays uniform.
- **Plan 4 moves every help part of the spec and adds the README privacy section:** issue 0058 (version 1) needs those sections out of "planned for version 1". The "Colors" chapter and the web app's installation stay tracked with what they describe.

### Calls made while building Plan 1 (help sources)

- **A further language uses the English catalog, only warns and gets no data:** this design says such a language only warns, and the app has no catalog for it. A misplaced file under its folder still fails, because that is a path mistake, not a translation fault.
- **The converter's SPDX pattern is `[A-Za-z-]+`:** `[A-Za-z]+` can't match `SPDX-License-Identifier`.
- **The help checks' own tests join `CHECK_TESTS` in `scripts/reference-rules.ts`:** `help-convert`, `help-build`, `help-sync` and `help-topics` name sample page paths that don't exist, as the other checks' tests do.
- **A placeholder in the wrong shape, such as `{UI:x}` or `{ ui:x }`, is an error, not text:** a silent typo would show the raw braces to a person.
- **One page reader for every help consumer, listing `docs/user/` on disk, not through git:** the build, the dev server, both commands, the check and the staleness test must agree, and the app build must not depend on git. Dot files (editor lock files) and anything that isn't a regular file are skipped. A `.md` outside `docs/user/<language>/<quadrant>/<topic>.md` is an error.
- **A same-page anchor link on a user page is checked by the help check only:** the citation check resolves anchors as GitHub slugs, which `{#id}` anchors aren't.
- **An anchor used twice on one page is an error:** the renderer would emit two elements with the same id.
- **The perf gate skips when nothing it measures changed since its last pass in this checkout, and `npm run check:fast` runs the chain without it:** the full check took 18 minutes, 14 of them in the perf gate, and most commits change only docs. CI always runs the gate.
- **The dev server's error overlay is described but not seen running:** starting the dev server was refused in the agent's sandbox. It goes into the package's issue for manual checks of the help.

### Calls made while building Plan 2 (help dialog)

- **The calendar's keys are held to the table by a test in both directions; Shift doesn't count for the action keys:** the calendar ignores Shift there, since it is often still held from growing the selection. Shift with a movement key is the row `extend`.
- **The Contents page keeps the "Weiterlesen" topic it showed:** "Zurück" brings the page back exactly as it was left, with the same links and scroll position. A live "Weiterlesen" would shift the links and the scroll by one paragraph.
- **"Zurück" to a page that "Inhalt" left focuses "Inhalt":** the page's title can sit above the restored scroll position, out of view, while the bar stays in view. "Inhalt" is the control that left the page, the counterpart of the followed link.
- **The missing help data focuses "Schließen", also after a page change:** the focus never falls to the page's body.
- **The help dialog mounts each page afresh:** a reused box could keep a stale Tab stop, and the followed link is focused by its index on fresh elements.
- **The browse-mode sentence says "may":** NVDA keeps `?` from the page in browse mode by default. Orca is untested, and issue 0112 (manual checks of the help) holds the check that decides the wording.
- **The gallery images that show the new "Hilfe" button are not replaced by an agent:** issue 0110 (approve the gallery images with the help button) lists them for the maintainer.
- **The perf gate counts only what it loads:** its inputs are the import closure of its entry files, plus the lockfiles, `package.json`, `flake.lock` and the baseline. A task runs `npm run check:fast` between its commits and `npm run check` before its last, and a plan runs `npm run check` before its merge. The maintainer approved the intent on 2026-11-28: every file under `src/` counted for perf, so UI-only tasks paid 14 minutes each, and a list of folders turned out incomplete.

### Calls made while building Plan 3 (help in the dialogs)

- **A "Mehr dazu" sits on its own row below its alert or note, not inside its sentence:** inside `role="alert"` or a note's live region it would become part of the announced text. The alert or note still announces only its sentence, and the button follows it in the Tab order.
- **Each "Mehr dazu" subject is a catalog message without arguments that equals the heading it opens** ("Abgelehnte Dateien", "Erstes Speichern", "Revisionen", "Ein Plan in zwei Tabs"), so the button's name and the section it opens agree.
- **Every sentence of a help topic has a reference source:** where the code showed a fact that no dev page stated, the dev page now states it, in the same commit. Examples: the starter template's language, the print dialog's count line and signature hint, the discard text, the Off dialog's close, the settings another tab's change shows in the open dialog, and the cost bullet of the counting model.
- **The help topics state what the app does, without advice or steps:** the workflows of calendar apps, own Typst templates and Firefox's download setting wait for the how-tos of Plan 4. Until then the Vorlagen page's "?" goes to `print#templates`, and the download note has no "Mehr dazu".
- **Long topics stay whole:** `print` and `files` follow their detailed dev pages. A section per anchor and bold labels keep them scannable; splitting them would split the dialogs' "?" across topics.
- **A layer can carry an opener, read at the press:** `showModal()` closes the day detail's popover, so its "?" and the key `?` both hand the day cell to the help, and Escape gives the focus back to the day. Dialogs and the sheet carry none and keep the element that had the focus.
- **The day detail's "?" is skipped by the popover's first focus and by the leave bar's focus fallback:** the first focus stays on the leave, where the detail's work is. The "?" is one Shift+Tab away, in the DOM order.
- **"Bottom sheet" and "Leiste" in the user pages:** the glossary keeps "Sheet" and "Blatt" for the print sheet, and the German pages say "Meldung" for an alert, as the earlier pages do.
- **The restore test's overflow check at 32 px text leaves out `.title` with the `h2`:** the title row's wrapper now carries the long name's known overflow, issue 0088 (dialogs at 200 % text on a phone's width).
- **Tests that look for a topic's section pin the heading's level** where a topic's title and another topic's section share a name, as "Wiederherstellungskopien" does.
- **The "Mehr dazu" of "Kalenderquellen" sits in the list page's refusal alert only:** that alert shows the refused files. A refused add on an import page is a refusal of the add, not of a file, and its sentence names the reason itself.
- **The gallery's dialog section gains a text field and a menu:** they let the tests show that the key `?` does nothing in a field that takes text or with a menu open.
- **A forced close of "Kalenderquellen" closes it for the app too:** after the help, a second Escape finds the page's activation used up, and the browser closes the dialog without asking. The dialog then closes through its owner, as Settings and the recovery Off dialog already do, so "Kalenderquellen…" opens it again.
- **Help targets are typed per topic:** `HelpTarget` pairs each topic with its own anchors, so a misspelt anchor or another topic's anchor fails the type check instead of opening the topic at its title.
- **The user pages name the browsers people use:** "Chrome, Edge and other Chromium browsers" wherever the fact holds for Chromium, with each fact as its dev page states it.
- **The gallery images that show the "?" are not replaced by an agent:** issue 0110 (approve the gallery images with the help button) lists them for the maintainer.

### Calls made while building Plan 4 (help guides)

- **The field table's type column is language-neutral:** `list[object]`, `map[amount]`, `… | null`, as code. The schema's descriptions carry English and German side by side. The connecting words ("Werte", "Nur bei") come from the catalogs, and every value is a code span. A missing or empty description, a message that doesn't hold each argument once, and `{typst:fields}` inside a list item fail the build.
- **Facts about other programs and laws are named in text, never linked:** the help's external link allowlist stays empty. Each fact keeps its source's certainty, such as "according to Google's help". The dated sources stand in the dev pages: `calendar-file.md`, "Calendar apps", for the calendar apps, and the reports of the research for § 3 and § 5 BUrlG and BAG 9 AZR 33/19.
- **Firefox's setting has its current name:** Firefox ESR 153.5.1 and release 161 call it "Ask where to save files before downloading" ("Jedes Mal nachfragen, wo eine Datei gespeichert werden soll"), under Settings → Downloads. The download note, the dev pages and the help use that name. The older "(1)" copies are left out, since no dev page states them.
- **The calendar apps' how-to keeps the safe workflow:** delete the restlos calendar and create it again before each import. Nextcloud Calendar 6.7.0's "Overwrite existing events" switch is stated as a fact, but it changes no recommendation, since emptying a calendar may still leave its ids blocked.
- **restlos keeps an allowance to the nearest 1/480 day and never rounds it to whole days:** `part-time-counting` names the rounding of § 5 BUrlG as the reader's to apply.
- **`day-rules` states only the day rules the app makes:** these are New's 24 and 31 December box, a rule set's or plan file's rules, and calendar sources acting as rules. Where a reader could look for a control that doesn't exist, the dev pages and the topic say that no control writes one; the planned parts stay tracked in the spec.
- **The tutorial follows one path, an empty plan of the reader's own,** and names each control where the reader finds it at their width. Its link on the start screen sits below the three ways, so it follows "Neuer Plan" in the Tab order without splitting the group. It is a `Button` with the link look, which wraps at 200 % text.
- **The Vorlagen page's "?" opens `typst-templates`, and the download note's "Mehr dazu" opens `firefox-saving`,** as the design asked once the how-tos existed.
- **Tests that pick "the last Contents link" pick it by position,** so a new topic needs no edit there.
- **A popover is placed by script while its CSS placement leaves the window:** the day detail's "?" made the popover 12 px taller, and WebKit, which measures the room against the page when the page scrolls, kept it below its cell, so the leave bar's centre lay outside an 800 px window and a drag started on `<html>`. `Popover.svelte` now checks the box CSS placed, in every browser, and places it below its anchor, above it when only that side has room, and always inside the window, until it closes. A popover taller than the window keeps its top at the gap, as issue 0088 (dialogs at 200 % text on a phone's width) records for the More menu.
- **An e2e test waits out the double press before it clicks a button that appears under the last click:** the tutorial link moved the start screen's "Wiederherstellen" 22 px up, so the test's next click on "Mehr dazu" landed within 500 ms and a few pixels of it, and the app ignored it as the second press of a double press, as it should.
- **WebKit's four failures from Plan 3 stay open as issues:** issue 0117 (a dialog's opening leaves the day detail's help layer in WebKit) and issue 0118 (a rule set's first step heading misses the focus in WebKit). They are not marked `fixme`, so the package's last review takes them up.

## Left to the builder

- The names of the internal modules and functions, as long as the files above are where the reference says.
- The exact wording of the help pages, within the style rules and the facts of the reference pages.
- The icon for "Hilfe": `circle-help.svg` from lucide-static 1.60.0, as the other icons are copied, with its row in `controls.md` and its licence entry.

## Hand-off

**Base:** `wp-exports` at `5b9741b`, which still waits for the maintainer's merge, as do the packages below it that its hand-off names. After those merges, `wp-help` is rebased with `git rebase --rebase-merges --update-refs --onto main 5b9741b wp-help`.

**Head:** the commit that adds this section. The four plans were merged with `--no-ff` (`43fe4c4`, `397f8a8`, `216b3d7`, `fb3bdab`), each after its own final review. The package was then reviewed as a whole against its base, once for the code and once for the docs and their facts, and the findings were fixed in `978a418` to `4e91f4d`, each fix with a scoped re-review. `npm run check` passed with 4923 tests in 180 files; its perf gate skipped, since nothing it measures changed since its last pass. `npm run test:e2e` at `85a5b0a`, before the two issue commits, passed 2334 tests in Chromium and Firefox and failed 70: the 62 gallery images of issue 0110 (approve the gallery images with the help button), 31 per browser, and eight Firefox tests that hit the 30 s test timeout under the full run's load and passed when run alone (12 tests). WebKit then ran on its own with `--workers=1`: 882 passed, none failed, 351 skipped by their own conditions, such as the gallery's.

### What the package changes

- **One help in the file.** "Hilfe" ("Help") on the start screen, at the end of the wide toolbar as a group of its own, and as the More menu's second-last entry opens the help dialog on its Contents page. The dialog follows the WAI-ARIA dialog pattern, with "Zurück" ("Back"), "Inhalt" ("Contents") and "Weiterlesen" ("Continue"); topic links are `<a>` elements whose navigation the dialog takes over. Reference: `help.md`; reasons: `help-choices.md`.
- **The key `?`** opens the Contents page, or on a dialog or the day detail that one's topic at the anchor of the page that shows. It obeys the single-letter switch, now named "Tastenkürzel mit einer Taste" ("Single-key shortcuts"), since `?` is no letter; this closes issue 0039 (off switch for single-letter shortcuts). The topic `keyboard-shortcuts` is generated from the one shortcut table that `keys.ts` reads.
- **A "?" in every dialog and in the day detail,** at the end of the title row, named "Hilfe zu „{title}“", with a typed target per topic (`HelpTarget`); the Vorlagen page's "?" opens the how-to `typst-templates`. "Mehr dazu" ("More about this") buttons sit where a note needs more than its sentence, such as the download note's, which opens the how-to `firefox-saving`.
- **21 topics in German and English:** the tutorial `first-plan`, linked from the start screen as "Neu hier? Erste Schritte" below the three ways; the how-tos `part-time`, `calendar-apps` (the safe workflow for calendar apps, after issue 0010's decision 6), `typst-templates` (own PDF templates, with the overlay on an employer's PDF form as the alternative) and `firefox-saving`; the explanations `counting` and `part-time-counting` (§ 3 and § 5 BUrlG, without legal advice); and the reference topics `calendar`, `day-detail`, `new-plan`, `plan-settings`, `calendar-sources`, `calendar-file`, `print`, `files`, `settings`, `recovery`, `day-rules` (with the notice that holiday data can become outdated), `typst-data`, `keyboard-shortcuts` and `privacy`. The order of the Contents page is `docs/user/help.json`.
- **The sources and their checks.** The pages are Markdown in `docs/user/en/` with German twins at the same paths. A build-only Vite plugin with markdown-it 15.0.3 converts them into a closed typed tree, which `HelpTopic.svelte` renders without `{@html}`; the tree goes into the HTML as one JSON data block per language. `{ui:key}` takes a label from the catalogs, `{shortcut:action}` a key from the shortcut table, `{#id}` sets an anchor, and `{typst:fields}` writes the Typst data's field table from its schema, which now has German descriptions. `docs/user/sync.json` records which English text each translation matches (`npm run help:sync`), `npm run help:topics` writes the topic IDs, and `npm run check` fails on a translation that fell behind, a broken page or a `sync.json` in another form. ESLint keeps markdown-it and `scripts/` out of `src/`.
- **Dialogs and popovers.** A popover whose CSS anchor placement leaves the window, as WebKit's does on a page that scrolls, is placed by script until it closes. A modal dialog hides the open popovers before it opens and gives its first focus through `autofocus`; this closes issues 0117 (a dialog's opening leaves the day detail's help layer in WebKit) and 0118 (a rule set's first step heading misses the focus in WebKit).
- **Docs:** the reference pages `help.md` and `keyboard-shortcuts.md`, the explanation `help-choices.md`, the dated sources of the help's outside facts (`counting-model.md`, "Leave law"; `typst-export.md`, "Overlay on a PDF form"; `file-operations.md`, "Download note"; `calendar-file.md`, "Calendar apps"), rows in `controls.md`, `start-screen.md`, `screen-sizes.md` and the glossary, the README's privacy section, and the help parts of the spec moved out of it, with issue 0055's rows.

### The calls

The design's "Calls" and the calls made while building Plans 1 to 4 above stand. The package fix made these:

- **"Hilfe" keeps its label in the wide toolbar,** although its group takes a second row at 1280 px and the browser's default text size, where the bar fitted one row before: a labelled button is found without knowing the icon. Issue 0110 (approve the gallery images with the help button) names the second row and the option of an icon button without its label, so the maintainer decides with the images.
- **A popover stays placed by script after a scroll, in every browser:** once the CSS placement left the window, the script keeps it inside the window until it closes, as `controls.md` states. Taking over only in WebKit would need browser detection.
- **The More menu's "Hilfe" names no key:** `?` does nothing while a menu is open, so the entry doesn't advertise it; the start screen and the wide toolbar still do.
- **The help's outside facts have their dated sources in the dev pages,** as the calendar apps' facts already had: the law and the Federal Labour Court in `counting-model.md`, Typst's documentation in `typst-export.md`, Firefox's settings in `file-operations.md`. Firefox 153 ESR and 161 have the redesigned settings with the category "Downloads"; the how-to follows them.
- **Terms:** "bottom sheet" in English for the sheet at the bottom of the window; "kompakte Werkzeugleiste" for the compact toolbar, since the glossary keeps "Kompakte Leiste" for the allowance panel; "Kennung" in German for a plan's and an event's identifier and "ID" for a rule's or source's, as the UI's texts say, with a glossary row.
- **The calendar apps' fact list stays in the how-to,** as the context its steps need.
- **Issue 0115 (one Escape in a popover closes the dialog below in WebKit) stays open:** Safari is not supported (`browsers-and-file-urls.md`), and no test of the suite meets it.
- **The help's size:** the two data blocks take about 721 KB of the 2560 KB budget with the 21 topics, against the estimate of 90–150 KB before the topics were written. They stay uncompressed for now; issue 0119 (the help takes over a quarter of the size budget) names when to decide and how.
- **The spec's "Architecture, technology and tests" status line** names the help in the size budget as built; the font stays planned.

### Issues

- **Waiting for the maintainer:**
  - 0110 (approve the gallery images with the help button): 31 images in Chromium and the same 31 in Firefox show the "Hilfe" button and icon, the dialogs' "?", the link-style button and the download note's "Mehr dazu"; recommendation: replace the baselines with `npm run test:e2e:update` once looked at, keeping the labelled button.
  - 0112 (manual checks of the help): the Orca checks, VoiceOver with Safari, the Android back gesture and the dev server's error overlay; recommendation: do the Orca checks in one sitting with issue 0087 (manual checks of the settings dialog).
- **Opened:** 0109 ("Checksum" in the texts and "Fingerprint" in the glossary), 0111 (search in the help), 0113 (the help's key tables are cramped on a phone in German), 0114 (the help dialog changes height between its pages), 0115 (one Escape in a popover closes the dialog below in WebKit), 0119 (the help takes over a quarter of the size budget).
- **Closed:** 0039 (off switch for single-letter shortcuts), 0116 ("Mehr dazu" on a refused recovery copy opens no help), 0117 (a dialog's opening leaves the day detail's help layer in WebKit), 0118 (a rule set's first step heading misses the focus in WebKit).
- **Updated:** 0010 (iCal import and export of calendar sources: the calendar research of 29 November 2026), 0055 (move the spec into the docs: phase 5, the help foundation, with its rows), 0067 (manual checks of opening and saving files: check (d) with Firefox's new setting name and the how-to), 0087 (manual checks of the settings dialog: the switch's new name, and the check of the keys on text buttons moved to issue 0112).

### Next

The next package is the rule sets: "Save as rule set" from a plan, opening a rule set for editing with its own Save and Save as, and "Update rules from rule set" with a preview of the differences by `origin` (the spec's "File operations (editor behavior)", "Files: plan file, rule set and settings" and "Format"). The notes list and the bundled rule sets of "First start" come after it. The colour schemes with their editor, and the About / Licenses page with the embedded font, follow.
