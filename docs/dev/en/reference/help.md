<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help

The in-app help is written as Markdown pages, which the build turns into a closed, typed help tree. This page holds the sources, the Markdown subset, the checks across the pages, the translations, the topic IDs, the commands, the data in the page, its rendering, the dialog, its entry points, the key `?` and the topics by subject. The reasons are in [Help choices](../explanation/help-choices.md).

## Sources

- **Pages:** one Markdown page per topic, at `docs/user/<language>/<quadrant>/<topic>.md`. The language is two lower-case letters. The quadrant is `tutorials`, `howto`, `reference` or `explanation`. `scripts/build/help/paths.ts` holds the folder and this pattern for every part of the help.
- **Files read:** every `.md` file under `docs/user/`, from the disk, not from git. A name that starts with `.`, such as an editor's lock or backup file, is skipped, with what is below it, and so is anything that is neither a regular file nor a folder, such as a symbolic link. A `.md` file anywhere else under `docs/user/` fails at line 1, and the error names the pattern: for example a page directly in `docs/user/` or in `docs/user/en/`, or one in `docs/user/EN/`.
- **Topic ID:** the file name without `.md`, in lower case with hyphens, and unique across the quadrants.
- **Languages:** English (`en`) is the source. The German page (`de`) has the same path and changes in the same commit ([Translations](#translations)).
- **Order and aliases:** `help.json` in `docs/user/` ([Topic IDs](#topic-ids)).
- **Licence:** every page is CC-BY-4.0 and starts with its SPDX comment ([SPDX comment](#spdx-comment)).
- **Style:** the pages follow the [documentation style](documentation-style.md), with the voice of their quadrant.

## The Markdown

The converter, `scripts/build/help/convert.ts`, turns one page into one topic of the help tree in `src/ui/help/tree.ts`. It reads no file: it gets the page's path and text, the catalog of the page's language, the shortcut actions and groups, the allowed URLs and the schema of the Typst data.

- **Parser:** markdown-it, imported from the package root, with the preset `default` and the options `html: true`, `linkify: false` and `typographer: false`.
- **Line endings:** CRLF and CR become LF, and a leading U+FEFF is dropped, before parsing.
- **Raw HTML:** with `html: true`, raw HTML becomes `html_block` and `html_inline` tokens, which the converter refuses. So raw HTML fails, apart from the SPDX comment.
- **Topic:** the quadrant and the topic ID come from the path. A path outside the pattern of [Sources](#sources), or in another language than the converted one, is one error at line 1.

### Subset

| Node | From |
| --- | --- |
| `heading` (level 2 or 3, with an optional anchor) | `##`, `###`, with an optional `{#id}` at the end |
| `paragraph` | text |
| `list` (bullets or numbers, with its start, tight or loose) | `-`, `1.` |
| item of a `list`, holding blocks | a list item |
| `table` (head row and body rows of inline cells) | GFM table |
| `code` (text and an optional language) | fenced block |
| `shortcuts` (a group) | a paragraph that is only `{shortcuts:<group>}` |
| `text`, `strong`, `em`, `codeSpan` | inline text, `**`, `*`, `` ` `` |
| `link` (a topic and an optional anchor) | `[text](topic)`, `[text](topic#anchor)`, a target of only `#` and an anchor |
| `external` (an allowed `https:` URL) | `[text](https://…)` |
| `ui` (the label's text in the page's language) | `{ui:<key>}` |
| `key` (an action) | `{shortcut:<action>}` |

- **Title:** the page has exactly one level-1 heading, as its first block after the SPDX comment. It is plain text, without markup, placeholders or an anchor. It becomes the topic's title and is not part of the body.
- **Lists:** a list is tight when markdown-it hides its paragraphs, that is, when no blank line separates its items or their blocks. A bulleted list has the start 1.
- **Code:** the fenced block's text without its last line break. The language is the first word of the info string; without one, the node has none.
- **Text:** a soft line break becomes one space, and neighbouring text joins into one `text` node.
- **Tables:** the column alignment is dropped.
- **Refused:** raw HTML, images, block quotes, horizontal rules, strikethrough, hard line breaks, indented code blocks, headings of level 4 to 6, headings inside a list and every other token.

### SPDX comment

<!-- REUSE-IgnoreStart -->
The page's first block may be its SPDX comment, which the converter drops. It is an HTML comment whose lines between `<!--` and `-->` are all `SPDX-<tag>: <value>`, with the licence line `SPDX-License-Identifier: CC-BY-4.0` among them, as every docs page starts.
<!-- REUSE-IgnoreEnd -->

Any other HTML comment, and an SPDX comment after the first block, is raw HTML. A refused comment as the first block is that one error, not also a block before the title.

### Links

- **Topic links:** `[text](topic)` and `[text](topic#anchor)`, with the topic ID and the anchor in lower case with hyphens. A target of only `#` and an anchor links to an anchor of the same page, and the link's topic is the page's own. The repository's citation check skips both forms on user pages, since `{#anchor}` isn't a GitHub heading anchor: the help check resolves them.
- **External links:** `[text](https://…)`, only with a URL on the help's allowlist. The URL matches exactly after markdown-it's normalisation.
- **Refused:** every other target, such as a file path (`files.md`, `../reference/files.md`), another URL or `mailto:`. The error says to link by topic ID or to add the URL to the allowlist.
- **Facts:** the converter lists each topic link with its line. Whether the topic and the anchor exist is a check across the pages, not the converter's.

### Placeholders

Placeholders are found in text only, never in code spans or fenced blocks. So prose can't show a literal placeholder; a code span shows one.

- **`{ui:<key>}`:** the label of the key in the catalog of the page's language, `src/ui/i18n/<language>.json`. A key that the catalog doesn't have as its own fails, also a name such as `constructor`. So does a message with anything other than literal text, such as an argument, a plural or a tag. The node holds the formatted message, so `''` in the catalog is one `'`.
- **`{shortcut:<action>}`:** the key of a shortcut action, an action of a row of the [shortcut table](keyboard-shortcuts.md#the-shortcut-table). An action that the table doesn't have fails.
- **`{shortcuts:<group>}`:** the overview of a group of the shortcut table, as a paragraph of its own. Inside other text, or with a group that the table doesn't have, it fails.
- **`{#<id>}`:** the anchor of a level-2 or level-3 heading, at the heading's end. The id matches `^[a-z0-9]+(-[a-z0-9]+)*$`, and it is the same in both languages, since the headings' texts differ. A page uses each id once: a second heading with it fails at that heading's line, and the error names the line of the first. Anywhere else it fails.
- **`{typst:fields}`:** the table of the Typst data's fields, as a paragraph of its own outside a list. It becomes a `table` with one row per field of `TYPST_SCHEMA` in `src/ui/print/typst/schema.ts`, in the order of the field table of [Typst data](typst-data.md#fields), without the data's top. `fieldsTable` in `scripts/build/help/typst-fields.ts` makes it.
  - **Head:** the messages `help.typst.path`, `help.typst.type` and `help.typst.description` of the page language's catalog.
  - **Path:** the field's path as a code span.
  - **Type:** a code span, the same in every language: the type, then `[`, the item's type and `]` for a list or a map, then ` | null` for a field that may be null, as in `list[object]` or `object | null`.
  - **Description:** the field's description in the page's language, with each `` `…` `` of it a code span. A field with fixed values adds `help.typst.values`, with the values joined by `Intl.ListFormat` of the page's language as a conjunction. A field that depends on a sibling adds `help.typst.only`, with the sibling's name and its values joined as a disjunction. Each value and the sibling's name are code spans, and the list's words are text. Each addition follows after a space.
  - **Faults:** a field without a description in the page's language fails, and the error names the field's path and the language. So does a message of the head or of the additions that the catalog doesn't have, and an addition's message that doesn't hold each of its arguments exactly once; that error names the message and the language. Inside other text, in a list item, or with another value after `typst:`, the placeholder fails.
- **Anything else** that matches `\{(#|[a-z]+:)[^}]*\}` fails.
- **The wrong shape:** a `{`, optional spaces and `ui:` or `shortcut:` in any case that is no placeholder fails, such as `{UI:x}`, `{ ui:x }` or `{Shortcut:help.open}`. The error names the shape it found and the right one.
- **Other braces,** such as `{ und }`, stay text.

### Errors

Each error is one line, `<path>:<line>: <what it is>; <what to do instead>.`, with the path from the repository root. The line is the start of the construct's block in markdown-it's block ranges, counted from 1. Inside a paragraph, each line break moves it on by one, also a line break inside a code span. A link's error and its line in the facts are where the link starts. A page with an error gives no topic. The converter still lists the page's headings, topic links and placeholders, in order.

## The checks

`buildHelp` in `scripts/build/help/build.ts` converts every page of every language and checks the set. It reads no file: it gets the pages under `docs/user/`, the texts of `help.json` and `sync.json`, the catalogs of the app languages, English and German, the shortcut actions and groups, and the schema of the Typst data. The allowed URLs are the list in `scripts/build/help/links.ts`, which is empty.

- **Errors:**
  - a `.md` file outside the pattern of a page ([Sources](#sources));
  - every error of the converter on an English or German page;
  - a topic ID twice in one language, across the quadrants;
  - an English page without its German twin at the same path, and a German page without its English source;
  - a topic link to a topic that the same language doesn't have, or to an anchor that the linked page's headings don't have;
  - the twin check: the English and the German page differ in their headings with their levels and anchors, in their topic links with topic and anchor, or in their placeholders, each compared as an ordered list. The headings leave out the title. The error names the first difference by its number in its list, counted from 1, as in `headings that differ from the English page's at heading 3: ## here, ### in docs/user/en/reference/privacy.md`;
  - a fault of `help.json` ([Topic IDs](#topic-ids));
  - a German page whose recorded hash isn't current ([Translations](#translations)).
- **Line:** an error of a page names the line of its construct, as in [Errors](#errors). The twin check names the line of the German page's first difference. Where the German list ends before it, the line is that of the German page's last item of the list, or line 1 when the list is empty. A file outside the pattern, a missing twin, a topic ID twice and a hash fault are at line 1. An error of `help.json` or `sync.json` names the file without a line.
- **Data:** one help tree per app language, `HelpData` in `src/ui/help/tree.ts`: the topics of the pages without an error, the order and the aliases.

## Translations

German is a translation that the checks hold to the English page. A further language, a folder under `docs/user/` other than `en` and `de`, is optional.

- **Sync file:** `docs/user/sync.json` holds, per translated language and page, the SHA-256 in hex of the English page's text that the translation matches. The page is its path below the language folder:

  ```json
  { "de": { "reference/privacy.md": "<hex>" } }
  ```

- **Hash:** of the English file's text, with CRLF and CR as LF and without a leading U+FEFF.
- **Form:** two-space indent, keys sorted, and a final line break, as `npm run help:sync` writes it; CRLF line ends count as LF. A file in another form is one error, which names the command. A file that isn't an object of languages, each an object of hashes, is one error, and the form isn't checked then.
- **German:** a German page without a recorded hash, or with one that isn't the current English page's, fails. The error names the page and the command that records the hash, `npm run help:sync -- de <path>`. A German-only change, such as a typo fix, keeps the hash and passes.
- **Recording:** a hash is recorded only after someone has checked the translation against the current English page.
- **A further language:** it is converted with the English catalog, and it gets no help data. Each of its faults warns instead of failing: its page errors, a missing page, a page without its English source, a twin difference, a broken link and a missing or stale hash. A `.md` file under its folder outside the pattern of a page fails, as one under an app language's folder does ([Sources](#sources)).

## Topic IDs

- **`docs/user/help.json`:** the order of the topics and the aliases, as in `{ "order": ["privacy"], "aliases": {} }`.
  - `order` lists the English topic IDs in the order of the contents, each exactly once. A missing topic, an ID that no English page has, and an ID listed twice fail.
  - `aliases` maps an old topic ID to a current one. An alias that is a current topic, that points to another alias, or that points to an ID no English page has fails.
  - A file that isn't an object of `order`, a list of strings, and `aliases`, an object of strings, is one error.
- **Generated module:** `topicsModule` in `scripts/build/help/topics.ts` writes `src/ui/help/topics.ts` from the English help data:
  - the SPDX header, EUPL-1.2, and the line that the file is generated and isn't edited;
  - `HelpTopicId`, the union of the topic IDs in the order of `order`;
  - `HELP_TOPICS`, each topic's quadrant and anchors in page order, `as const`;
  - `HelpAnchor<T>`, the anchors of topic `T`.
- **Both directions:** code names topics and anchors through the module, so the type check fails on a missing one. A help target (`HelpTarget` in `src/ui/help/layers.svelte.ts`) takes only an anchor of its own topic. A test fails when the module isn't the one the current pages give.

## Commands

- **Sources:** `readHelpInput` in `scripts/build/help/sources.ts` reads the files of [Sources](#sources), `help.json`, `sync.json` and the catalogs of the app languages. The shortcut actions and groups are those of the [shortcut table](keyboard-shortcuts.md#the-shortcut-table) ([Placeholders](#placeholders)).
- **`npm run help:topics`** (`scripts/help-topics.js`): runs `buildHelp` on the sources and writes `src/ui/help/topics.ts` when it differs. It says whether the file was rewritten or is current. While the help has an error, it prints the errors and writes nothing.
- **`npm run help:sync -- <language> <page>…`** (`scripts/help-sync.js`): records in `docs/user/sync.json`, for the translated language, the hash of each page's English text ([Translations](#translations)). A page is its path below the language folder, such as `reference/privacy.md`. English, a language that isn't two lower-case letters, and a page that either language doesn't have are refused, and then nothing is recorded. It reads the pages, the sync file and the catalogs through `readHelpInput`.
- **The check:** `scripts/check-help.js`, in `npm run check` after the docs style check. It runs `buildHelp` on the sources from `readHelpInput`, the same pages that the build, the dev server and `npm run help:topics` read, and prints each error and each warning. It fails on an error. Without one, it fails when `src/ui/help/topics.ts` isn't the module the English pages give, and the error says to run `npm run help:topics`.
- **Inputs that can't be read:** a source file that can't be read, a catalog that isn't JSON, and a sync file that `npm run help:sync` can't record into are each one line, `<path>: <what is wrong>; <what to do>.` For a `sync.json` that can't be read, `npm run help:sync` says to restore it from git or write it as `{}`. The command then exits with 1, without a stack trace.

## Build and data

`helpBlocks()` in `scripts/build/help/plugin.ts` is the Vite plugin `restlos:help-data`. The app's build, its dev server and the gallery list it after the plugin of the example plan.

- **Blocks:** one JSON data block per app language before `</body>`, `<script type="application/json">` with the id `help-de` or `help-en` (`HELP_BLOCK_PREFIX` and the language). Each holds that language's `HelpData` from `buildHelp` ([The checks](#the-checks)) as compact JSON.
- **Script text:** `insertDataBlock` writes every `<` as `\u003c`, so no text ends the element. The blocks don't execute, so the Content Security Policy has no hash for them.
- **Uncompressed:** the blocks hold plain JSON, and the [size budget](architecture.md#single-file-build) counts them in full.
- **Errors:** the plugin runs `readHelpInput` and `buildHelp` on each transform of the page. An error in the help fails the build with one message that lists every error line. On the dev server, the same message shows in the error overlay. Warnings go to Vite's log.
- **Size report:** the build logs both blocks' sizes in KB, as in `Help data blocks: help-de 2.7 KB, help-en 2.5 KB`.
- **Dev server:** it watches `docs/user/` and reloads the page in full when a file under it changes.
- **Build only:** markdown-it and the converter in `scripts/build/help/` run only in the build, and the app reads their result from the blocks. ESLint's `no-restricted-imports` forbids `markdown-it` and every path into `scripts/` in `src/` (`eslint.config.js`).
- **Reading:** `helpData` in `src/ui/help/data.ts` parses a language's block on its first call and keeps the result. A missing block, or one that isn't a JSON object, gives `undefined` and logs one error, whose text names the block.

## Rendering

`src/ui/help/HelpTopic.svelte` renders one topic of the help tree, in the language and for the platform it is given. Two recursive snippets render the blocks and the inline nodes. No `{@html}` is used, so every text of the tree is escaped.

- **Title:** `<h2 tabindex="-1" data-help-title>`.
- **Headings:** a level-2 heading is `<h3>`, a level-3 heading `<h4>`. A heading with an anchor has `data-anchor` with the anchor and `tabindex="-1"`.
- **Paragraphs:** `<p>`.
- **Lists:** `<ul>`, or `<ol>` with `start` when the start isn't 1. In a tight list, an item's paragraphs render their inline nodes without `<p>`.
- **Tables:** `<table>` with a `<thead>` of `<th scope="col">` cells and a `<tbody>`.
- **Code:** `<pre><code>`.
- **Shortcuts:** `src/ui/help/HelpShortcuts.svelte` renders the group of the [shortcut table](keyboard-shortcuts.md#the-shortcut-table) as a table. Its columns are `help.keyColumn` ("Taste", "Key") and `help.actionColumn` ("Aktion", "Action"). It has one row per entry of the group, in the table's order. The key cell holds the entry's combinations, separated by ", ", and the action cell its description.
- **Boxes:** a table, a code block and a shortcuts table each sit in a `<div role="group">`. Its `aria-label` is `help.table` ("Tabelle", "Table") or `help.code` ("Code"). The box scrolls sideways. The action `sideScroll` in `src/ui/controls/side-scroll.ts` makes it a Tab stop (`tabindex="0"`) while its content is wider than the box.
- **Inline markup:** `strong`, `em` and `codeSpan` are `<strong>`, `<em>` and `<code>`.
- **Topic links:** `<a href="#<topic>" data-help-link="<index>">`. The index counts the page's topic links in document order, from 0. A click calls the component's `onfollow` with the topic, the anchor and the index, also with a modifier key. The click and `auxclick` are `preventDefault`ed, so a click doesn't change the page's address. The browser's context menu can still open `#<topic>` in a new tab.
- **External links:** `<a href target="_blank" rel="noopener noreferrer">`, holding the link's text, a space and a `<span>` with `help.externalNote` ("(Webseite, öffnet einen neuen Tab)", "(web page, opens a new tab)").
- **UI labels:** `help.label` with the label, „{label}“ in German and “{label}” in English.
- **Keys:** the first combination of the action's row, as a `<kbd>` holding one `<kbd>` per key, joined by "+". The keys are named by `keyLabel` ([The shortcut table](keyboard-shortcuts.md#the-shortcut-table)), so on a Mac Ctrl shows as Cmd.

## The dialog

`src/ui/help/HelpDialog.svelte`, mounted in `src/ui/App.svelte`, shows the help as a modal dialog on top of the [Dialog](controls.md#dialogs-and-popovers) control, over any dialog that is open. It follows the WAI-ARIA dialog pattern. `help` in `src/ui/help/help.svelte.ts` holds whether it shows, its history and the last topic read. `help.show` opens it on a topic, with an optional anchor, or on the Contents page.

- **Name:** `help.name` ("Hilfe", "Help"), shown as a label at the top of the scrolling content (`nameAs: "label"`). The page's title is the dialog's level-2 heading.
- **Pages:** the Contents page (`HelpContents.svelte`), a topic (`HelpTopic.svelte`, [Rendering](#rendering)) or the About page (`AboutPage.svelte`, [About](about.md#the-page)). Each page is mounted afresh, so nothing of the page before is reused. `viewOf` in `src/ui/help/view.ts` gives what a page shows.
- **Focus on a new page:** on opening, and after a topic link or "Inhalt", the heading at the page's anchor, scrolled to the top of the box, or else the page's title. `landingOf` in `src/ui/help/view.ts` gives where the focus lands.
- **Topic links:** a link replaces the page in place. `HelpHistory` in `src/ui/help/history.ts` keeps the page left, with its scroll position and the index of the link followed.
- **"Zurück"** (`help.back`, "Back") goes back one page. It restores the page's scroll position and focuses the link that was followed, with `focus({ preventScroll: true })`, or "Inhalt" when "Inhalt" left the page. While there is no page to go back to, it is hidden with `visibility: hidden` and disabled, so nothing moves when it shows.
- **"Inhalt"** (`help.contents`, "Contents") opens the Contents page and keeps the page left, as a link does. It shows on a topic and on the About page. On the Contents page it is hidden the same way.
- **The bar:** "Zurück" and "Inhalt" at the start, "Schließen" (`dialog.close`) at the end, in the dialog's actions. The bar stays in view while the content scrolls.
- **The Contents page:** `src/ui/help/HelpContents.svelte`.
  - The title `help.contents`.
  - After a topic was shown, a link to it, `help.continue` ("Weiterlesen: {title}", "Continue: {title}"). The last topic shown counts, for this page session only: it is never stored. The page keeps the topic it showed when it was opened, so "Zurück" brings it back as it was left, with the same links.
  - Then each quadrant with at least one topic, in the order tutorials, howto, reference, explanation. Each is a level-3 heading, `help.quadrant.<quadrant>` ("Erste Schritte", "Anleitungen", "Nachschlagen", "Hintergrund"; "Getting started", "How-to guides", "Reference", "Background"), with a list of links to its topics in the order of `help.json`.
  - Last, the level-3 heading "Über restlos" (`about.title`, "About restlos") with one link to the About page ([About](about.md#the-page)).
  - Its links are numbered for "Zurück" as a topic's are.
- **External links** open in a new tab ([Rendering](#rendering)). The help stays open.
- **Missing data:** without the help data of the UI's language, or without the page's topic in it, the dialog shows one paragraph, `help.missing` ("Die Hilfe konnte nicht geladen werden. Lade die Seite neu.", "The help couldn't load. Reload the page."). "Zurück" and "Inhalt" are hidden, and the focus is on "Schließen", also when a page change leads there. The About page needs only the About data ([About](about.md#the-page)).
- **Language:** the help data of the UI's language when the dialog opens. While it is open, the language switch is inert behind it.
- **Closing:** Escape and "Schließen" close only the help. The focus goes back as the Dialog control gives it back: to the opener that `help.show` names, else to the element that had the focus when the help opened, or, when that is gone too, to the screen's level-1 heading.
- **Close request:** a close request closes the whole help, not one page. Android's back gesture is one: Chromium sends it to the top dialog as a close request, like Escape.
- **No state between openings:** each opening starts with a fresh history, so "Zurück" has nothing to go back to.
- **Phones:** the dialog is the Dialog control's size, the window's width minus 1rem on each side and at most 85 % of its height. Only the bar stays fixed; the name and the page scroll. Wide tables and code blocks scroll sideways in their own box ([Rendering](#rendering)).

## Entry points

Each of these opens the help on its Contents page, with `help.show` and the pressed control as the opener, so the focus goes back to it when the help closes:

- **Start screen:** the button "Hilfe" ("Help", `help.name`) at the top, after "Einstellungen…" ("Settings…"), without an icon ([Start screen](start-screen.md#start-screen)).
- **Wide toolbar:** the button "Hilfe" with the icon `help`, the toolbar's last group ([Wide toolbar](controls.md#wide-toolbar)).
- **Compact toolbar:** "Hilfe" in the More menu, before "Einstellungen…". Its click closes the menu, and "Mehr" ("More") is the opener ([More menu](controls.md#more-menu)).

The File menu has no "Hilfe". While the help is open, the buttons are inert behind it.

These open the help at a topic, with the pressed control as the opener unless a bullet names another:

- **The "?" of a dialog:** a [Dialog](controls.md#dialogs-and-popovers) with `help` has an icon button with the icon `help` at the end of its title row, named `help.about` ("Hilfe zu „{title}“", "Help on “{title}”"). It opens the help at the dialog's topic, at the anchor of the page that shows. When the help closes, the focus is on the "?" again, and the dialog stays open below it. The help dialog itself has no "?".
- **The "?" of the day detail:** at the end of the detail's heading row, named `help.about` with the detail's name. It opens the topic `day-detail`. From the popover, the day's cell is the opener; from the sheet and inline, the "?" ([Day detail, Help](day-detail.md#help)).
- **"Neu hier? Erste Schritte":** the start screen's link-styled button ("New here? Getting started", `start.firstSteps`) under its three ways. It opens the tutorial `first-plan` ([Start screen](start-screen.md#start-screen)).
- **"Mehr dazu":** `src/ui/help/MoreButton.svelte` in a note or a refusal, or below the settings dialog's colour scheme group ([Settings, Controls](settings.md#controls)), a text button `help.more` ("Mehr dazu", "More about this"). Its accessible name is `help.moreAbout` ("Mehr dazu: {subject}", "More about this: {subject}"), which contains the visible text. It opens the help at its topic and anchor ([More about this button](controls.md#more-about-this-button)).

## The key `?`

`?` opens the help (`helpKeyAction` in `src/ui/help/help-key.ts`, called by the window's `keydown` handler of `HelpDialog.svelte`). The key is matched as [Matching keys](keyboard-shortcuts.md#matching-keys) says, with Shift and AltGr allowed. The press is `preventDefault`ed.

- **The layers:** `src/ui/help/layers.svelte.ts` keeps the open layers in the order they opened. The Dialog, Sheet and Popover controls each add theirs on opening and take it off on closing, with their `help` target, or none ([Dialogs and popovers](controls.md#dialogs-and-popovers)). A layer may also have an opener for the help, which the Popover sets to its anchor. The help dialog adds one without a target. The key reads only the top layer, and its target at the press, so it follows the page that shows.
- **Where:** without a layer, on the start screen and the main screen, it opens the Contents page, also while a day or a toolbar control has the focus. On a layer with a target it opens that topic at its anchor, as the dialog's "?" does.
- **Not:** in a field that takes text (a text field, a select element or editable content, `takesText` in `src/ui/state/text-input.ts`), where it types the character, and on a layer without a target, such as a menu, a sheet or a popover without `help`, or the help itself.
- **Once:** a held key acts once, and a press another handler took (`defaultPrevented`) does nothing.
- **Switch:** with the device setting `shortcuts` off, `?` does nothing ([Keyboard shortcuts, Help](keyboard-shortcuts.md#help)). The "Hilfe" buttons still work.
- **Focus:** the help's opener is the top layer's. A layer without one, as every Dialog and Sheet, leaves the help without an opener, so the focus goes back to the element that had it when `?` was pressed. On a popover, whose closing takes that element away, the opener is the popover's anchor, as the day's cell for the day detail.
- **Screen readers:** a screen reader in browse mode may not pass `?` to the page; in focus mode, as in the calendar grid, it passes keys to the page. The "Hilfe" buttons open the help in either mode. Issue 0112 (manual checks of the help) holds the Orca check of `?` in both modes.

## Topics

The help's topics by subject, in the order of `help.json` within each row:

| Subject | Topics |
| --- | --- |
| Getting started | `first-plan` |
| Work week and part-time | `part-time`, `part-time-counting` |
| Holidays and day rules | `day-rules` |
| Calendar sources, with the leave another plan already counts, such as the plan of the year before | `calendar-sources` |
| The plan and its allowance | `calendar`, `day-detail`, `notes-and-changes`, `new-plan`, `plan-settings`, `counting` |
| Plan files and saving, with the Firefox setting for overwriting the old file | `firefox-saving`, `files`, `recovery` |
| Rule sets: passing an employer's rules on, editing a rule set for a new version, and updating a plan from a later rule set | `share-rules`, `rule-sets` |
| The calendar file and calendar apps | `calendar-apps`, `calendar-file` |
| Printing and own PDF templates | `typst-templates`, `typst-data`, `print` |
| Device settings, with the mode and the colour schemes | `settings`, `colors` |
| Keyboard shortcuts | `keyboard-shortcuts` |
| Privacy, with what the browser keeps and what other local HTML files can read in Chromium browsers | `privacy` |

## Planned

- **Topics still to write:** installing the web app with its file association, with the feature it describes.
- **The website:** it marks an outdated page of a further language and falls back to English for a missing one. The aliases feed its redirects.
