<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX check: the settings dialog (plan 2 of the settings and recovery package)

Checked: the draft in the appendix (Q1–Q10), on paper, against the design (calls 2, 4, 5, 6, 11, 13), the package's UX review (P6, P7, P10, P12, P13, P14), the code and reference pages on branch `settings-dialog` at `769026a`, and the sources under "Sources". Only the widths under Q10 were measured. "P12" and so on always mean the problems of the package's UX review.

## Faults in what was already decided or drafted

Said plainly, each small. Everything else of the decided points holds.

1. **P12, the spoken form of a change.** "Kalenderwochen: von an zu aus" isn't understandable German when heard. The arrow also needs a second, hidden text, for which the app has no class, and "→" doesn't turn round in right-to-left text (en-XB). Fix: one visible and spoken text, "jetzt …, danach …" (`settings.import.change`). No arrow.
2. **P12, wrong file.** The text says "„Öffnen“". On the start screen the button is "„Datei öffnen“". Fix: `screen` select, as `open.notRuleSet` has.
3. **P12, the path in `settingsNotSupported`.** The label is "Einstellungen…", not "Einstellungen". Other texts cite the exact label ("„Plan“ → „Kalenderquellen…“"). Fix in the table.
4. **P12, the back-up hint.** "oder die Datei verschiebst" reads as the plan file, which nobody has to back up settings for. The English "its file" is right. Fix in the table.
5. **P14, German.** "Aus, wenn sie versehentlich auslösen" is half a sentence; the English says "Turn this off if". Fix in the table.
6. **Draft, the mode's third segment** is "Automatisch" in German (`toolbar.mode.auto`), not "Auto". This matters for Q10.
7. **Draft, the content width** at 375 px is 309 px, not 311: the dialog has a 1px border on each side.
8. **Draft, Q9:** "`Dialog` falls back to the element focused before" doesn't help. `fromMenu` focuses the opener first, so both are the same element, and both are gone.

## Decisions on Q1 to Q10

### Q1 – A third language choice? **No. The export writes the language that shows.**

- Going back to the browser's language changes nothing on screen unless the browser's language changes after the choice. With two languages and a switch on the start screen, in the toolbar and in New, that costs one click.
- A third choice in the dialog only makes it differ from the toolbar's and the start screen's switch, against P6 ("The same labels are used in both places").
- `"language": "auto"` in the file would do harm. Someone with a German browser never chose a language, exports, and imports on a computer with an English browser: with "auto", or with the field left out, the app stays English. With `"language": "de"` the new computer looks like the old one, which is what the export is for.
- So: the export writes `i18n.lang` as `"de"` or `"en"`, chosen or not. The import compares with the language that shows, and "Übernehmen" stores it as a choice. `"auto"` in a file is an invalid value and named as such.
- Against it, for the record: Android's guide calls it a drawback when users "can't easily reset their app language back to the system default". If someone asks, the stored state exists (`undefined` deletes the record), and the dialog can get "Automatisch" without a format change.

### Q2 – "Nach Wochentag ausrichten": **always shown, with a hint that describes the checkbox.**

- Text: `settings.alignHint`. Not shown only in the columns: the control would come and go right under the view switch, and on the start screen there is no calendar that would explain it. Microsoft's guidance asks to show the same settings whatever the app's context. It suggests disabling what isn't relevant; here the value is worth setting beforehand, so it stays enabled.

### Q3 – Collapsed half-day times? **No. And one line says which times apply while one is invalid.**

- A collapsed part hides errors, needs a control the app doesn't have, and is the last settings part before "Einstellungen sichern" anyway. (Microsoft suggests expanders for less used settings. The price is one scroll; the scroll cue shows it.)
- **Invalid entry:** nothing is blocked. While any of the four has an error, the line "Ganzer Tag: …" is replaced by "Noch nicht alle Zeiten stimmen. Bis dahin gelten {times}." (`settings.halvesKept`), inside the same element that describes the fieldset.
- **When the focus leaves the fieldset with an error,** the live line says the same text once. Not at each `change`: Mozilla's own test for date and time inputs expects `input` and `change` per typed character, so "13:00" passes through "01:00", and each step would be announced.
- **Exportieren:** exports the times that apply, and its status says so (`settings.exported`, `halves: kept`).
- **Importieren…, Zurück:** the typed values and their errors are kept for the opening. They live in the dialog's state, not in page 1's, since page 1 leaves the DOM.
- **Übernehmen:** the four fields show the times that apply; errors go.
- **Schließen, Escape:** the invalid entry is dropped (P13). The line has said so before. The next opening shows the times that apply.

### Q4 – Title change or h3? **The title stays "Einstellungen"; the import page starts with an h3 "Einstellungen importieren" that takes the focus.**

- New and Kalenderquellen keep their title on every page and focus an h3 (`tabindex="-1"`). A second rule for the third paged dialog would be worse than either.
- The h3 lies in the scrolling content, so focusing it brings the top of the page into view. The title lies outside it: with a focused title, a preview can stay scrolled (problem 5).
- The dialog's accessible name doesn't change while it is open.
- This reads P12's "a page … with the title" as the page's heading. "The title takes the focus" after "Übernehmen" stays: that is the dialog's h2.

### Q5 – Names and values: **as below.**

- Setting names are the controls' own labels, reused: `toolbar.language`, `toolbar.mode`, `toolbar.view`, `toolbar.weeks`, `toolbar.align`, `settings.shortcuts`, `sources.ics.halves`. The language is "Sprache" / "Language" here, without the two-language label.
- Values: "Deutsch" / "Englisch" ("German" / "English"), not DE/EN: in running text, read aloud, the words are clear. Mode and view: the toolbar's words. Switches: "an" / "aus" ("on" / "off"). Times: "08:00–12:00 und 12:30–16:30", with "und", because the row's text already uses a comma. Clock times through `formatClock`.

### Q6 – The live line after "Übernehmen": **one live line in the dialog's `footer`, always mounted, filled a frame after the focus moved.**

- The `footer` snippet of `Dialog` stays in view above the actions and outside the scrolling content. That solves two things at once: the region survives the page change, and its text is visible wherever the content is scrolled. "Exportieren" is at the bottom of a long page and the import ends at its top; no place inside the content is right for both.
- **Order after "Übernehmen":** set the values; page 1; `await tick()`; scroll the content to its top; focus the h2; in the next `requestAnimationFrame`, set the live line's text.
- **Element:** `<div aria-live="polite" aria-atomic="true">`, not `role="status"`. The reference asks for it (`accessibility.md`, "Live regions"), and the reason applies here most of all: an import with a language changes nearly every text in the same moment, and Orca drops event bursts except for text from a live region that is a section (issue 0046, Orca 50 drops some hint line results). The Kalenderquellen dialog's `<p role="status">` is no model for this; its Orca check is still open in issue 0085 (manual checks of the Kalenderquellen dialog).
- The line holds a message key with its arguments, not a text, so it is rendered in the new language. It is emptied by every setting change, page change, pick and opening. So a language switch doesn't repeat an old status in the new language.
- The same status twice in a row ends in a no-break space every second time (`announced` in `status.ts`), so a second export is announced.

### Q7 – View change behind the backdrop: **nothing needed.**

- Set `app.view` / `app.align`, not `switchView`. A detail popover can't be open then (opening "Datei" or "Mehr" closes it). The new view starts as at a fresh start in that view, the focus goes back to the toolbar, and the first key in the grid brings the focused day into view.
- The mode change is visible in the dialog itself. The view's pressed segment says the change; a live text would repeat it.

### Q8 – Language change on the import page: **only another tab can cause it. Texts follow, nothing else moves.**

- The import page has no language switch. A change in another tab re-renders every text, also the rows, since each row keeps its setting and values, not its text. The focus stays, nothing is announced.
- The rows' "jetzt" values follow the settings. A row goes when its value became the file's. Whether "Übernehmen" shows is fixed when the page opens, so the button never goes from under the focus; with no row left the intro becomes its `none` text, and "Übernehmen" works and reports as usual.
- "Übernehmen" writes every valid field of the file, not only the rows: view, weeks and half-day times may have been stored differently by another tab since this one started.

### Q9 – Opener gone on close: **`Dialog` gets a last fallback, the screen's h1.**

- In `restoreFocus`: `[opener, previous, document.querySelector("h1[tabindex='-1']")]`. Both screens have that h1, and it is where the focus goes after an open, a Create and a Close. One line, and it also repairs the Plan settings and the Kalenderquellen dialogs, which lose the focus in the same way. APG asks for "another element that provides logical work flow" when the invoking element no longer exists.
- It is not rare: a phone turned from 375 to 812 px crosses the 32.5rem limit, as does a narrowed or zoomed window.
- A test: open from "Datei", narrow the window, close: the h1 has the focus. And the other way round from "Mehr".

### Q10 – 375 px: **the mode switch without icons fits, with icons it doesn't.**

Measured in Chromium (headless shell, Noto Sans at 16px, a static copy of the `control` and `Dialog` sizes): the content is 309 px wide at 375 and 254 px at 320.

| Control | with icons | without |
| --- | --- | --- |
| Hell, Dunkel, Automatisch | 336.9 px | 252.9 px |
| Light, Dark, Auto | 269.4 px | 185.4 px |
| Kacheln, Spalten | 222.9 px | 166.9 px |

- With icons, the German mode switch is 28 px too wide: segments don't wrap, the content box is `overflow: auto`, and the dialog scrolls sideways. In the More sheet (341 px) it fits, just, so nothing shows this today.
- So: no icons in the dialog's mode and view switches (`options` without `icon`), each label above its switch. 252.9 px fits at 320 px too, by 1 px with this font. For larger text sizes the dialog's rows get `flex-wrap: wrap` on the segmented group, so it wraps instead of scrolling; this is for the dialog only.
- "Importieren…" (129 px) and "Exportieren" (114 px) fit side by side. A time field is 94 px, two per row have 150 px each. "Tastenkürzel mit einem Buchstaben" (268 px) and its box (26 px) need 294 of 309 px; at 320 px the label wraps, which `Checkbox` allows.
- "Automatisch" in the language switch would have fitted (212 px), so width isn't the reason for Q1.

## Further problems

### High

1. **The mode switch makes the dialog scroll sideways at 375 px in German.** "Anzeige", Darstellung. See Q10. Fix: no icons there. Test: at 375 px in German and in en-XA no element of the dialog scrolls sideways (`scrollWidth === clientWidth` of the content box).

### Medium

2. **An invalid time is dropped without a word when the error is on an earlier field.** Change "Nachmittag von" to 11:00: the error appears at "Vormittag bis", which a screen reader user has passed. They close; the dialog has said "Änderungen gelten sofort", and the change is gone. Fix: the line and the one announcement of Q3.
3. **The export leaves out what was never changed.** Stored are only changed fields, and a missing field "isn't changed" by the import. A new computer with changed settings of its own would keep them. Fix: the export always writes all seven fields with the values that apply, the language as in Q1.
4. **The focus is lost on close after the toolbar flipped.** See Q9.
5. **The content keeps its scroll position across the page swap.** "Importieren…" is at the end of page 1. The browser clamps the position to the new content, so a long preview on a phone can open in its middle. Fix: set the content's `scrollTop` to 0 on every page change, before the focus moves; on "Zurück" the focus on "Importieren…" scrolls back by itself.
6. **The status must be in the footer and a `div` with `aria-live`.** See Q6. A status line inside "Einstellungen sichern", as drafted, would be unmounted with page 1 and come back filled, which isn't announced reliably, and it would be out of view after the import.
7. **The refusal competes with the window coming back.** The native picker closes, the screen reader says the window and "Importieren…", and the alert a few milliseconds later can be lost. Fix: as in Kalenderquellen, the alert has `tabindex="-1"` and takes the focus. It sits in the footer, after the content, so Shift+Tab leads back to "Importieren…" and Tab to "Schließen". It goes at the next press of "Importieren…" (so the same refusal is inserted again), "Exportieren", a page change and an opening.
8. **The reason "newer" isn't known to the dialog.** `main.ts` drops it, and `settings.storage` is only "none". A `versionchange` while the page is open means "newer" too. Fix: `settings` keeps `"missing" | "newer"`; `onlost` by `versionchange` is "newer", any other loss "missing".
9. **Storage lost while the dialog is open shows a paragraph that may be out of view.** A failed write turns the storage off on the first change. Fix: the paragraph appears at the top, and the live line says its text once. A pre-filled paragraph at opening is not repeated: it is part of the dialog's description.
10. **Typed times in the Firefox ESR.** Issue 0085 (manual checks of the Kalenderquellen dialog) notes that typed digits changed what the field shows but not its value, at least for synthetic keys. In a setting that "applies at once" that is worse than on the import page: the field shows 07:00 and 08:00 applies, also after closing, until the next opening. Nothing on paper settles it. Fix now: "Ganzer Tag: …" always tells what applies; extend issue 0085 by the settings dialog. Don't drive the e2e test of the fields in Firefox with typed digits only.
11. **"Übernehmen" by keyboard skips the list.** The focus is on the h3; with Tab the next stop is "Zurück" (or the scrolling box), then "Übernehmen". Fix: "Übernehmen" has `aria-describedby` with the ids of the list and of the lines about what isn't taken over, as "Übernehmen" in the Plan settings has its warnings. The rows end with a full stop so the joined text has pauses. The dialog itself gets no description on this page: APG advises against one for lists.

### Low

12. **Names from the file:** cut by code points to 60 with "…"; control characters and the bidirectional controls (U+202A–U+202E, U+2066–U+2069, U+200E, U+200F, U+061C) removed, else a name can turn the rest of the sentence round. An empty name after that shows as "…". `overflow-wrap: anywhere` on both lines, on the h3's paragraph with the file name, and on the live line. At most five names, then the count; a sixth alone is named instead of "1 weitere", as the Plan settings do with dates. Names go into one string, never into a keyed `{#each}` by text: two names that are equal after the cut would throw.
13. **Which fields are named:** only the keys inside `settings`. Other keys at the top of the file and inside `halfDays` are ignored without a line.
14. **Order of the checks on a pick:** size first (64 KiB, before reading), then JSON, then `kind`, then `schema`. A plan file of a newer version must say "keine Datei mit Einstellungen", not "neuere Version". No `settings` object: "other".
15. **A large plan file by mistake** (over 64 KiB, with many calendar sources) only hears "zu groß". Fix: the text names the way for plan files too.
16. **No storage and the back-up hint:** "bevor du restlos aktualisierst" is too late there. Fix: `storage` select in the hint.
17. **A pick that answers late:** closing the dialog, a new opening and a second pick make it count for nothing (a ticket, as in `SourcesPage`). While it reads, "Importieren…" is `ariaDisabled`.
18. **The Escape of the browser's picker** bubbles a `cancel` from the input; `Dialog` ignores it already. Focus stays on "Importieren…", nothing is said.
19. **Double-click on "Übernehmen":** the second click lands on "Schließen", which takes the same place, and the dialog closes before the status is read. The import has worked; Kalenderquellen has the same. No fix in this plan.
20. **"Planeinstellungen…" and "Einstellungen…" in one More menu.** The description's first sentence tells them apart, and the group set apart helps. No change.
21. **The import is below the fold** for someone with a new computer (by a count of the rows, not measured). P6 fixes the order, and the scroll cue shows there is more. No change.
22. **A drop of a settings file on the open dialog is ignored,** as during every modal dialog. The same file dropped on the page names the way. No change.
23. **Export from inside a modal dialog:** `download` appends its link to the inert `body` and calls `click()`. That should work, but no download in the app runs while a modal dialog is open. Check it in the click-through in all browsers and in the Firefox ESR.
24. **Two tabs:** a change of language, mode or shortcuts in the other tab shows in the open dialog at once, unannounced; the controls read the settings. The other fields of the dialog are this tab's, and so is the export.
25. **The catalogs reuse labels** (Q5). If a toolbar label changes, the preview follows; that is wanted.
26. **`controls.md`** ("The start screen has only …", the list of primary buttons, the File menu's name) and the glossary's row "Geräte-Einstellungen" (the shortcuts switch, and "Einstellungen" as the short label of the dialog) become false and change in the same commit, beside the pages of call 13 of the design.

## Walks

| Walk | Result |
| --- | --- |
| First-time user, start screen | "Einstellungen…" after the language switch, one Tab stop before "Neuer Plan"; view and weeks have no visible effect yet, the first line says what they are for. Focus back to the button. Fine. |
| New computer, import | Start screen → "Einstellungen…" → scroll → "Importieren…" → preview → "Übernehmen" → h2, status in the footer. Without fixes 3 and Q1 the language and unchanged values would be missing. |
| Keyboard only | Everything reachable; the scrolling box is a Tab stop (exists). Escape on the import page goes back, the next one closes. Nothing traps. Problem 4. |
| Orca with Firefox | Opening: name, description, h2. Problems 2, 6, 7, 11. To be heard by a person. |
| 375 px, touch | Problem 1. Native time pickers, no on-screen keyboard covers a field. In landscape (375 px high) the dialog is at most 319 px, so the content has roughly 190 px without a footer text and 120 px with three lines (calculated). |
| No storage | Paragraph, all controls work, export works; problems 8, 9, 16. While the storage never answers ("loading"), no paragraph: nothing is known, as the half-day hint already handles it. |
| Two tabs | Q8, problem 24. |
| Invalid time, then Export, Import, Close | Q3. |
| Language change on the import page | Q8. |
| Wrong file | Problems 7, 14, 15. |
| Import that changes nothing | h3, intro with `none`, the lines about ignored fields, "Zurück" only. Focus on the h3. |
| Hundred unknown fields, long names | Problem 12: one line, five names and "95 weitere". |
| Toolbar flips | Q9. |
| Browser closes the dialog on a second Escape (Chromium) | On the import page there is always a click or key after the last prevented Escape, so the forced close can only hit page 1, where it is the close. No stuck state. |

## Corrected flow

```mermaid
flowchart TD
  ST["Start screen: Einstellungen…"] --> D["Page 1: h2 focused; description read"]
  M["Datei / Mehr → Einstellungen…"] --> D
  D -->|"change a valid value"| S["Applied, that field saved, live line emptied"] --> D
  D -->|"one of four times invalid"| IV["Error at the field; line: which times apply; said once when the focus leaves the group"] --> D
  D -->|"Exportieren"| E["Download with all seven values that apply; live line in the footer"] --> D
  D -->|"storage lost meanwhile"| L["Paragraph at the top; live line"] --> D
  D -->|"Importieren…"| P{"Picker"}
  P -->|"cancelled"| D
  P -->|"unreadable, too large, wrong file, newer"| R["Alert in the footer, focused"] --> D
  P -->|"nothing to change"| Z["h3 focused; nothing changes, ignored fields; Zurück"]
  P -->|"changes"| V["h3 focused; list, ignored fields; Zurück / Übernehmen"]
  Z -->|"Zurück, Escape"| B1["Page 1, focus on Importieren…"]
  V -->|"Zurück, Escape"| B1
  V -->|"Übernehmen"| T["All valid fields in one transaction; page 1 at its top, h2 focused, then live line"] --> D
  D -->|"Schließen, Escape"| B["Focus: opener, else the element before, else the screen's h1"]
```

## Elements in DOM order

Classes and layout are the builder's. Every part is one column at every width. All parts are fieldsets, as in the Plan settings: the legend holds an h3.

### Entries

- **Start screen:** in the block at the top, inline end: language switch, then `Button` "Einstellungen…" (secondary); the block is a row that wraps, end-aligned.
- **Wide toolbar, "Datei":** "Neuer Plan…", "Speichern unter", "Datei schließen", then apart "Einstellungen…". The menu's name is "Dateibefehle und Einstellungen".
- **Compact toolbar, "Mehr":** as today, then, after the language switch and apart, "Einstellungen…". The menu's name stays "Weitere Optionen".
- The menu's click closes the menu, focuses "Datei" or "Mehr", and opens the dialog with it as the opener.

### Page 1

1. `dialog` id `settings`, `aria-labelledby` the h2, `aria-describedby` "intro" or "intro storage" (the latter while there is no storage); `titleFocus`, `scrollCue`.
2. `h2` "Einstellungen", `tabindex="-1"`. Takes the focus on opening and after "Übernehmen".
3. Content (scrolls; while it does, a Tab stop and a `group` named by the h2):
   1. `p` intro.
   2. `p` storage, only without storage: icon `warning` and text, in the notice style, not red, no role.
   3. `fieldset`, `legend` > `h3` "Anzeige":
      - visible label with the icon `languages`, "Sprache / Language"; `div role="group"` named by it: "DE", "EN" (`aria-pressed`);
      - visible label "Darstellung"; group named by it: "Hell", "Dunkel", "Automatisch", no icons;
      - visible label "Ansicht"; group named by it: "Kacheln", "Spalten", no icons;
      - checkbox "Kalenderwochen";
      - checkbox "Nach Wochentag ausrichten", `aria-describedby` the hint below it.
   4. `fieldset`, `legend` > `h3` "Tastatur": checkbox "Tastenkürzel mit einem Buchstaben", `aria-describedby` the text below it.
   5. `fieldset`, `legend` > `h3` "Halbtagszeiten", `aria-describedby` the line and the hint:
      - four `input type="time"`, `step="300"`, each with its `label`, and with an error `aria-invalid` and `aria-describedby` the error;
      - `p` line: "Ganzer Tag: …", or with an error `settings.halvesKept`;
      - `p` hint;
      - `Button` "Standardzeiten", while a field differs from the defaults.
   6. `fieldset`, `legend` > `h3` "Einstellungen sichern", `aria-describedby` the hint:
      - `p` hint, before the buttons (it is why one presses them);
      - `Button` "Exportieren", `Button` "Importieren…";
      - hidden `input type="file"`, `accept=".json,application/json"`, only while the dialog is open.
4. Footer, always mounted on both pages:
   1. `div aria-live="polite" aria-atomic="true"`: the live line, empty on opening;
   2. `p role="alert" tabindex="-1"` with the icon `warning`: the refusal, only while there is one. A refusal empties the live line and the other way round.
5. Actions: `Button` "Schließen". No primary button on this page.

### Import page

1. `dialog`, the same name; `aria-describedby` not set.
2. `h2` "Einstellungen", not focused.
3. Content, scrolled to its top:
   1. `h3` "Einstellungen importieren", `tabindex="-1"`. Takes the focus.
   2. `p` intro with the file's name.
   3. `ul`, only with changes: one `li` per changed field, in the order language, mode, view, weeks, align, shortcuts, half-day times; keyed by field.
   4. `div` in the notice style with the icon `warning`, only with ignored fields: `p` for the unknown ones, `p` for the invalid ones.
4. Footer: the same live line, empty; no alert.
5. Actions: `Button` "Zurück"; with changes `Button` "Übernehmen", primary, `aria-describedby` the `ul` and the notice.

No live region says that the page opened: the h3's focus does.

### Focus and announcements

| Action | Focus | Announced |
| --- | --- | --- |
| Opening | h2 | name, description (with the storage text when there is none), h2 |
| A segment or checkbox | stays | its own state; the live line empties silently |
| Language segment | stays on it; the h2 isn't focused again | its own state |
| A time, valid | stays | nothing |
| A time, invalid | stays | the field's `aria-invalid` and error when it is read again |
| Focus leaves the half-day fieldset with an error | where it goes | live line: `settings.halvesKept`, once per leaving |
| "Standardzeiten" | "Vormittag von" | the field |
| "Exportieren" | stays | live line: `settings.exported` |
| "Importieren…", picker cancelled | "Importieren…" | nothing |
| File refused | the alert | the alert |
| File read | h3 of the import page | h3 |
| "Zurück", Escape on the import page | "Importieren…" | the button |
| "Übernehmen" | h2, a frame before the live line | h2, then live line: `settings.imported`, in the new language |
| Storage lost while open | stays | live line: `settings.noStorage` |
| Change in another tab | stays | nothing |
| "Schließen", Escape on page 1 | opener, else the element before, else the screen's h1 | that element |

Escape on the import page is "Zurück", on page 1 "Schließen".

## Texts

### New and changed keys

German first, then English. `…` is the ellipsis character. Keys not listed here are reused unchanged.

```text
settings.open            (start screen, File menu, More menu)
  Einstellungen…
  Settings…

toolbar.fileLabel        (changed)
  Dateibefehle und Einstellungen
  File commands and settings

settings.title           (h2)
  Einstellungen
  Settings

settings.intro           (P6, unchanged)
  Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort.
  Applies on this device, not in the plan file. Changes apply at once.

settings.noStorage       (P10 without the copies)
  {reason, select, newer {Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. Diese Version kann sie nicht lesen. Einstellungen gelten bis zum Neuladen.} other {Dieser Browser lässt restlos hier nichts speichern. Einstellungen gelten bis zum Neuladen.}}
  {reason, select, newer {A newer version of restlos created this browser's data. This version can't read it. Settings last until you reload.} other {This browser doesn't let restlos store anything here. Settings last until you reload.}}

settings.display         (h3)
  Anzeige
  Display

settings.alignHint
  Wirkt nur in der Ansicht „Spalten“.
  Only has an effect in the “Columns” view.

settings.keyboard        (h3)
  Tastatur
  Keyboard

settings.shortcuts       (checkbox, also the name in the preview)
  Tastenkürzel mit einem Buchstaben
  Single-letter shortcuts

settings.shortcutsHint   (P14, German corrected)
  V, W und K. Schalte sie aus, wenn sie versehentlich auslösen, zum Beispiel bei Spracheingabe. Strg-Kürzel und die Tasten im Kalender (Leertaste, H, Entf, Pfeile) bleiben.
  V, W and K. Turn them off if they trigger by accident, for example with speech input. Ctrl shortcuts and the keys in the calendar (Space, H, Delete, arrows) stay.

settings.halvesHint      (P13)
  Gelten für den nächsten iCal-Import. Schon importierte Tage ändern sich nicht.
  Used for the next iCal import. Days already imported don't change.

settings.halvesValue     (also in the preview)
  {morningFrom}–{morningTo} und {afternoonFrom}–{afternoonTo}
  {morningFrom}–{morningTo} and {afternoonFrom}–{afternoonTo}

settings.halvesKept      (line and live line; {times} is settings.halvesValue)
  Noch nicht alle Zeiten stimmen. Bis dahin gelten {times}.
  Not all times are valid yet. Until then, {times} apply.

settings.backup          (h3)
  Einstellungen sichern
  Back up settings

settings.backupHint
  {storage, select, none {Exportiere sie, um sie nach dem Neuladen wieder zu importieren.} other {Sichere sie, bevor du restlos aktualisierst oder die HTML-Datei von restlos verschiebst.}}
  {storage, select, none {Export them to import them again after reloading.} other {Back them up before you update restlos or move its HTML file.}}

settings.export
  Exportieren
  Export

settings.import
  Importieren…
  Import…

settings.exported        ({times} is settings.halvesValue)
  {halves, select, kept {Einstellungen als „{file}“ heruntergeladen, mit den Halbtagszeiten {times}.} other {Einstellungen als „{file}“ heruntergeladen.}}
  {halves, select, kept {Settings downloaded as “{file}”, with the half-day times {times}.} other {Settings downloaded as “{file}”.}}

settings.imported
  Einstellungen importiert.
  Settings imported.

settings.refused
  {reason, select, plan {{screen, select, start {Das ist keine Datei mit Einstellungen, sondern eine Plandatei oder ein Regelwerk. Öffne sie mit „Datei öffnen“.} other {Das ist keine Datei mit Einstellungen, sondern eine Plandatei oder ein Regelwerk. Öffne sie mit „Öffnen“.}}} tooLarge {{screen, select, start {Diese Datei ist zu groß für Einstellungen. Eine Plandatei oder ein Regelwerk öffnest du mit „Datei öffnen“.} other {Diese Datei ist zu groß für Einstellungen. Eine Plandatei oder ein Regelwerk öffnest du mit „Öffnen“.}}} newer {Diese Datei stammt von einer neueren Version von restlos. Aktualisiere restlos, um sie zu importieren.} unreadable {Diese Datei ließ sich nicht lesen.} other {Das ist keine restlos-Datei mit Einstellungen.}}
  {reason, select, plan {{screen, select, start {This isn't a settings file but a plan file or a rule set. Open it with “Open file”.} other {This isn't a settings file but a plan file or a rule set. Open it with “Open”.}}} tooLarge {{screen, select, start {This file is too large for settings. You open a plan file or a rule set with “Open file”.} other {This file is too large for settings. You open a plan file or a rule set with “Open”.}}} newer {This file comes from a newer version of restlos. Update restlos to import it.} unreadable {This file couldn't be read.} other {This isn't a restlos settings file.}}

settings.import.title    (h3)
  Einstellungen importieren
  Import settings

settings.import.intro
  {changes, select, none {Aus „{file}“. Diese Datei ändert nichts.} other {Aus „{file}“. Deine bisherigen Werte werden ersetzt; exportiere sie vorher, wenn du sie behalten willst.}}
  {changes, select, none {From “{file}”. This file changes nothing.} other {From “{file}”. Your current values are replaced; export them first if you want to keep them.}}

settings.import.change   (one row)
  {name}: jetzt {from}, danach {to}.
  {name}: now {from}, then {to}.

settings.import.language
  {language, select, de {Deutsch} other {Englisch}}
  {language, select, de {German} other {English}}

settings.import.switch
  {on, select, yes {an} other {aus}}
  {on, select, yes {on} other {off}}

settings.import.unknown
  Nicht übernommen, weil diese Version sie nicht kennt: {names}.
  {count, plural, one {Not taken over because this version doesn't know it: {names}.} other {Not taken over because this version doesn't know them: {names}.}}

settings.import.invalid
  {count, plural, one {Nicht übernommen, weil der Wert ungültig ist: {names}.} other {Nicht übernommen, weil die Werte ungültig sind: {names}.}}
  {count, plural, one {Not taken over because the value is invalid: {names}.} other {Not taken over because the values are invalid: {names}.}}

settings.import.unknownName   (a name from the file, one item of the list)
  „{name}“
  “{name}”

settings.import.moreNames     (last item of the list; always 2 or more)
  {number} weitere
  {number} more

settings.import.apply    (primary)
  Übernehmen
  Apply

dialog.back              (generic, beside dialog.close and dialog.cancel)
  Zurück
  Back

open.refused.settingsNotSupported   (changed)
  Diese Datei enthält Einstellungen. Importiere sie unter „Einstellungen…“ → „Importieren…“.
  This file contains settings. Import it under “Settings…” → “Import…”.
```

- `{names}` is `formatList` over the items: for unknown fields `settings.import.unknownName` each, then `settings.import.moreNames`; for invalid values the setting names, unquoted (at most seven, no count needed).
- `count` in `settings.import.unknown` is the number of all unknown fields; the German message doesn't use it, "sie" fits one and several.
- Every key is used through a literal `i18n.t("…")`, as the catalog check asks. `i18n.t` with `select` needs the arguments `file`, `times`, `halves`, `screen` as strings; `screen` is `app.screen`.
- The arrow in `settingsNotSupported` is the form the catalogs use for a menu path already (`sources.empty`).

### Reused, unchanged

| Where | Key | German | English |
| --- | --- | --- | --- |
| label of the language switch | `language.label` | Sprache / Language | Sprache / Language |
| its segments | `toolbar.language.de`, `.en` | DE, EN | DE, EN |
| label of the mode switch; name in the preview | `toolbar.mode` | Darstellung | Color mode |
| its segments; values in the preview | `toolbar.mode.light`, `.dark`, `.auto` | Hell, Dunkel, Automatisch | Light, Dark, Auto |
| label of the view switch; name in the preview | `toolbar.view` | Ansicht | View |
| its segments; values in the preview | `toolbar.view.tiles`, `.columns` | Kacheln, Spalten | Tiles, Columns |
| checkbox; name in the preview | `toolbar.weeks` | Kalenderwochen | Calendar weeks |
| checkbox; name in the preview | `toolbar.align` | Nach Wochentag ausrichten | Align by weekday |
| name in the preview | `toolbar.language` | Sprache | Language |
| h3; name in the preview | `sources.ics.halves` | Halbtagszeiten | Half-day times |
| the four labels | `sources.ics.halfField` | Vormittag von, Vormittag bis, Nachmittag von, Nachmittag bis | Morning from, Morning to, Afternoon from, Afternoon to |
| errors | `sources.ics.timeError` | Gib eine Uhrzeit ein. / Das Ende muss nach dem Beginn liegen. / Der Vormittag muss vor dem Nachmittag enden. | Enter a time. / The end must be after the start. / The morning must end before the afternoon. |
| line | `sources.ics.fullDay` | Ganzer Tag: {from}–{to} | Full day: {from}–{to} |
| button | `sources.ics.defaultTimes` | Standardzeiten | Default times |
| action | `dialog.close` | Schließen | Close |

No control has an accessible name other than its visible text. The groups are named by their visible labels (`aria-labelledby`), the fieldsets by their legends, the dialog by its h2.

### Example of the preview (German)

- Sprache: jetzt Englisch, danach Deutsch.
- Darstellung: jetzt Automatisch, danach Dunkel.
- Kalenderwochen: jetzt an, danach aus.
- Halbtagszeiten: jetzt 08:00–12:00 und 12:30–16:30, danach 07:00–11:00 und 11:30–15:30.

"Nicht übernommen, weil diese Version sie nicht kennt: „colorSchemes“ und „activeScheme“."

## Sources

Read in the part cited, unless marked "search result".

- **Apply at once:** Microsoft, [Guidelines for app settings](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings): the app reflects a change immediately, no confirmation button; the same settings whatever the context; expanders for less used settings; the entry as one of the last in the "More" menu. GNOME's older planning page suggests an own Apply only for the few controls that need it ([GNOME wiki](https://wiki.gnome.org/Design/HIG/Planning/Configuration), search result); the four times are such a group and apply together once valid.
- **System language:** [Android, per-app languages](https://developer.android.com/guide/topics/resources/app-languages), on resetting to the system default. Redmine's "auto" language ([Redmine issue 704](https://redmine.org/issues/704.pdf), search result). No source gave a common label.
- **Dialogs:** [APG, modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/): focus on a static element with `tabindex="-1"`, another logical element when the invoker is gone, no `aria-describedby` for lists and several paragraphs. Lightning's rule to focus the subtitle that changes in a multi-step modal ([Lightning](https://lightningdesignsystem.com/accessibility/guidelines/global-focus), search result; the page itself came back empty). Opinions on focusing a heading differ ([W3C WAI list, 2024](https://lists.w3.org/Archives/Public/w3c-wai-ig/2024AprJun/0054.html), search result); the app does it already.
- **Live regions in dialogs:** events of a region outside an `aria-modal` element are dropped ([WebKit bug 229815](https://bugs.webkit.org/show_bug.cgi?id=229815), [Polaris pull request 10406](https://github.com/Shopify/polaris-react/pull/10406), search results). No source tested it with `showModal()` across screen readers.
- **Import preview:** VS Code shows an imported profile in a form and can preview it before it takes effect ([VS Code profiles](https://code.visualstudio.com/docs/configure/profiles)). No source on how ignored fields are named.
- **Time fields:** Mozilla's [test of input and change events on date and time inputs](https://searchfox.org/mozilla-central/source/dom/html/test/forms/test_input_datetime_input_change_events.html) expects an event per typed character; leaving the field adds none. No source for Chromium's `change` timing was found.

## Not checked

- Nothing was built or clicked through; no screen reader was used. Orca has to confirm: the description at opening, the h3's focus, the alert after the picker, and the status after an import that changes the language.
- The widths were measured in Chromium only, with Noto Sans, on a static copy of the sizes. Not measured: Roboto, Segoe UI and San Francisco (expected to be narrower), Firefox's time field with its clear button, 200 % text size, en-XA.
- The download from inside a modal dialog (problem 23) and the file picker's focus return in each browser.
- How the Firefox ESR treats typed times (issue 0085, manual checks of the Kalenderquellen dialog).
- Whether browsers announce a live region that is mounted already filled; the design avoids the case.
- WebKit on `file:` and the other tabs (no BroadcastChannel there, as the plan 1 result says).
- The recovery part of the dialog, its confirmation and the import's warning: plan 4.

## Appendix: the draft that was checked

Built on: design `docs/superpowers/specs/2026-11-23-settings-recovery-design.md` (calls 2, 4, 5, 6, 13) and the package's UX review `docs/superpowers/specs/2026-11-23-settings-recovery-ux-review.md` (P6, P10, P12, P13, P14). Those decide the entries, the order of the parts, "changes at once, no Cancel", the import preview and its texts. This draft adds what they leave open. Recovery copies (the part "Wiederherstellung", the copies' texts and the import's warning) come with plan 4 and are NOT part of this plan.

### Dialog, page 1

- Opened by "Einstellungen…" on the start screen (top, inline end, after the language switch), last in "Datei" (wide toolbar, set apart), last in "Mehr" (compact toolbar).
- Title "Einstellungen" takes the focus; description "Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort."
- Without storage: a paragraph below the description with the reason (missing / newer database), from P10 without the copies' half sentence: "Dieser Browser lässt restlos hier nichts speichern. Einstellungen gelten bis zum Neuladen." / "Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. Diese Version kann sie nicht lesen. Einstellungen gelten bis zum Neuladen."
- "Anzeige" (h3 or fieldset legend): 
  - Sprache: segmented DE | EN (the toolbar's switch, labelled). Q1.
  - Darstellung: segmented Hell | Dunkel | Auto (toolbar's).
  - Ansicht: segmented Kacheln | Spalten.
  - checkbox Kalenderwochen.
  - checkbox "Nach Wochentag ausrichten": always shown here; the toolbar shows it only in the columns. Q2.
- "Tastatur": checkbox "Tastenkürzel mit einem Buchstaben" + description (P14).
- "Halbtagszeiten": four time fields, errors, "Ganzer Tag: 08:00–16:30", "Standardzeiten" when they differ, hint (P13). Q3.
- "Einstellungen sichern": hint, "Exportieren", "Importieren…", status line, alert.
- "Schließen".

### Import page

P12. Replaces page 1 inside the dialog. Title changes to "Einstellungen importieren". Buttons "Zurück", "Übernehmen". Escape = "Zurück".

### Flow

```mermaid
flowchart TD
  ST["Start screen: Einstellungen…"] --> D["Page 1, title focused"]
  M["Datei / Mehr → Einstellungen…"] --> D
  D -->|"change a valid value"| S["Applied at once, saved"] --> D
  D -->|"one of four times invalid"| IV["Error at the field, nothing saved"] --> D
  D -->|"Exportieren"| E["Download restlos.einstellungen.json; status line"] --> D
  D -->|"Importieren…"| P{"Picker"}
  P -->|"cancelled"| D
  P -->|"unreadable, too large, wrong file, newer"| R["Alert under the buttons"] --> D
  P -->|"nothing to change"| Z["Import page: 'Diese Datei ändert nichts.', ignored fields, Zurück"]
  P -->|"changes"| V["Import page: list of changes, ignored fields, Zurück / Übernehmen"]
  Z -->|"Zurück, Escape"| D
  V -->|"Zurück, Escape"| D
  V -->|"Übernehmen"| T["One transaction; page 1, status 'Einstellungen importiert.'"] --> D
  D -->|"Schließen, Escape"| B["Focus to the opener"]
```

### Settings file

`{"schema": "restlos/1", "kind": "settings", "settings": {"language": "de", "mode": "dark", "view": "columns", "weeks": true, "align": false, "shortcuts": true, "halfDays": {"morning": {"from": "08:00", "to": "12:00"}, "afternoon": {"from": "12:30", "to": "16:30"}}}}`. A field that is missing isn't changed. Unknown fields and invalid values are ignored and named. Limit 64 KiB.

### Open questions

- Q1: There is no way back to "the browser's language" once DE or EN was chosen (the language is stored only when chosen). Should the dialog offer a third choice ("Wie der Browser"), and should the export write it (`"language": "auto"`)? The toolbar's and the start screen's switch keep DE | EN.
- Q2: "Nach Wochentag ausrichten" has no visible effect in the tiles. Show it always, show it always with a hint "nur in den Spalten", or only while the columns are chosen?
- Q3: Should the half-day times be a collapsed part? They matter only for the iCal import. And what if a time is invalid when "Exportieren", "Importieren…" or "Schließen" is pressed?
- Q4: Title change of the dialog on the import page vs. an h3 heading inside (the Kalenderquellen dialog keeps its title and shows an h3 on its pages).
- Q5: The value names in the preview: language "Deutsch"/"Englisch" or DE/EN; on/off "an"/"aus"; half-day times as one line "08:00–12:00, 12:30–16:30".
- Q6: After "Übernehmen": P12 says the title takes the focus and the status shows "Einstellungen importiert.". Is a live region on the page that has just been swapped in announced? Better: the live line stays mounted on both pages.
- Q7: The view change in the dialog changes the calendar behind the backdrop. Anything needed?
- Q8: The language change in the dialog while the import page shows.
- Q9: Where does the focus go when the opener no longer exists on close (rotating a tablet turns the compact bar into the wide one)? `Dialog` falls back to the element focused before.
- Q10: 375 px width: do the three-part segmented controls fit (dialog content width 375 − 32 − 32 = 311 px)?
