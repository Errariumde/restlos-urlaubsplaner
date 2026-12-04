<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Print

What the printed sheets of a plan hold, and how the page prints them.

## The leave overview

A table of the plan's charged leave, one row per stretch of one kind, with the allowance left after each row.

### Interface

- **Rows:** `overviewRows(result)` in `src/engine/export/overview.ts` takes the computed plan (`PlanResult`). It gives `rows` (`OverviewRow`) and `totals`: the plan's `allowance`, `planned` and `remaining` ([Cost of a day](counting-model.md#cost-of-a-day)).
- **Lines:** `overviewLines(plan, ticked)` takes the result of `overviewRows` and a set of row ids. It gives the printable `lines` and their `sum` per kind, see [Lines](#lines).
- **Input:** both change nothing of their input.
- **In the app:** the worker answers `printOverview` with both results ([Worker](architecture.md#worker)).

### Rows

- **Days:** only the days of the plan period count. A row that would run over the period's edge is cut there.
- **Kinds:** a row is of one kind, `"leave"` or `"mandatory"`, as the day's charged spans are ([Leave](calendar-file.md#leave)). Another plan's leave is in no row. A day with charged spans of both kinds is in one row of each.
- **Runs:** a row takes every day in a run of the period's days with charged units of its kind. The run bridges days whose required work is 0. Any other day of the period ends it.
- **Edges:** `first` is the run's first day with charged units of the kind, and `last` its last one. The bridged days around them are not part of the row.
- **Id:** `id` is the kind and the first day's number, `{kind}:{first}`.
- **Units:** `units` is the sum of the lengths of the kind's charged spans on the row's days.
- **Order:** by last day, then by first day, then a `"leave"` row before a `"mandatory"` row.

### Partial days

- **Partial:** a day of a row whose charged spans of the row's kind add up to less than the day's required work.
- **Notes:** `partial` has one note for each run without a gap of those spans on a partial day, by day and then by position. A span of the other kind between two spans makes two runs.
- **Note:** `day`, the run's length as `share`, and its `place`, as `placeOf` in `src/engine/export/ics-events.ts` gives it for a partial event of the calendar file ([Leave](calendar-file.md#leave)).

### Left

- **`left`:** the allowance less the cost (`evaluation.cost`) of every day of the period up to the row's last day, own and mandatory leave together. It may be negative.
- **From row to row:** a row's `left` is never greater than the `left` of the row before it.
- **Rows not printed:** `left` counts the leave of every row, ticked or not.
- **Last row:** the last row ends on the period's last charged day and has the plan's `remaining` as its `left`.
- **Rows apart in time:** `left` counts every period day up to the row's last day. So from one row to the next row that is apart from it in time, `left` goes down by the next row's days.
- **Rows that share a day:** where an own-leave row and a mandatory-leave row share a day with both kinds, each row's `left` already counts the other row's days up to its own last day. Across such rows, the row before's `left` less a row's days isn't its `left`.

### Lines

- **Ticked rows:** `overviewLines` prints each row whose id is in `ticked`, in the rows' order. Ids that name no row are ignored.
- **Gap lines:** the rows that are not ticked before the first printed row, and between two printed rows, make one gap line each: `kind` `"gap"`, the sum of their `units`, and the `left` of the last of them.
- **End:** no gap line follows the last printed row.
- **Sum:** `sum` holds the units of the printed rows per kind, `leave` and `mandatory`.
- **None ticked:** `lines` is empty, and both sums are 0.

## Printing

The page prints one sheet at a time through the browser's print: the [leave overview](#the-leave-overview-sheet), the [year band](#the-year-band) or the [month tiles](#the-month-tiles).

- **Browser print:** the page's `@media print` rules print the sheet. It needs no program besides the browser, and the browser's "Als PDF speichern" ("Save as PDF") makes a PDF of it.
- **Typst data:** the data a Typst template reads for the same sheet, with the same numbers and marks, is described in [Typst data](typst-data.md).

### The print root

- **Element:** `<section class="print-root" aria-hidden="true">`, a direct child of `body` (`src/ui/print/PrintRoot.svelte`, mounted by `src/ui/App.svelte`). Screen media never shows it.
- **Content:** at most one sheet, the mounted one, with its options (`PrintSheet` in `src/ui/print/sheet.ts`). The wall sheets render from the plan's result on the page (`app.state`), as the calendar views do. The leave overview renders the worker's lines that its options carry.
- **While a sheet is mounted:**
  - `<html>` has the class `printing`.
  - A `<style id="print-page">` in `head` holds the sheet's `@page` rule: the size of its paper in mm and a margin of 10 mm (`pageRule`).
  - Print media shows only the print root. Every other child of `body`, every `dialog` and every popover has `display: none`, in the top layer too.
  - The window's title is the sheet's heading before the [window title](file-operations.md#unsaved-state): `print.windowTitle`, "{heading} – {title}".
- **Without a mounted sheet:** none of this holds, and print media shows the page as screen media does.

### Mount rules

The print controller is `print` in `src/ui/print/print.svelte.ts`.

- **`mounted`:** the mounted sheet's options, or `undefined`. **`owner`:** who mounted it, `"dialog"` or `"view"`.
- **`mount(sheet, owner)`:** mounts `sheet`, or replaces the options of the mounted sheet. The owner is `"dialog"` unless it is given.
- **`unmount()`:** removes the sheet, whoever mounted it.
- **`beforeprint`:** unless the owner is `"dialog"`, the [sheet of the view](#the-sheet-of-the-view) is mounted anew with the owner `"view"`, and it is rendered before the event's handler returns (`flushSync`). Without a plan on the main screen, no sheet is mounted, and a sheet of the view that is still mounted is removed.
- **`afterprint`, and the next `keydown` or `pointerdown`:** they remove a sheet whose owner is `"view"`. A sheet whose owner is `"dialog"` stays.
- **Ctrl+P:** the app takes over no key for printing. Ctrl+P and the browser's print menu print through `beforeprint` ([Keyboard shortcuts](keyboard-shortcuts.md#file)).

### The sheet of the view

What `beforeprint` mounts (`viewSheet` in `src/ui/print/sheet.ts`):

- **Sheet:** the month tiles in the month tiles view, the year band in the month columns view ([Calendar views](calendar-views.md)).
- **Heading:** for a plan `print.wall.headingDefault`, "Urlaub {years}" or "Leave {years}". `{years}` is the period's calendar year, such as "2027"; two years, such as "2027/28"; or the first and the last of more years, such as "2027–2029" (`yearsOf`). For a rule set on screen `print.wall.headingRuleSet`, "Regelwerk „{name}“ – {year}" or "Rule set “{name}” – {year}", with the contract name in the UI language, else the file's name, and the preview year ([Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)); without either name "Regelwerk – {year}" or "Rule set – {year}".
- **Calendar weeks and alignment:** the app's settings ([Calendar weeks](calendar-views.md#calendar-weeks), [Align by weekday](calendar-views.md#align-by-weekday)).
- **Calendar sources:** printed, as the calendar shows them.
- **Allowance line:** off.

### Paper

- **Scheme:** the print root has `color-scheme: light`, `forced-color-adjust: none` and `print-color-adjust: exact`. Every colour role takes its light value ([Mode](colors.md#mode)), whatever the mode and forced colours. While a sheet is mounted, print media gives `<html>` and `body` the light scheme, `forced-color-adjust: none` and the paper colour too.
- **Colour schemes:** the print root inherits `data-scheme` from `<html>`, so it takes the light values of the chosen [colour scheme](colors.md#colour-schemes). Three kinds of roles reach the paper, and they are all a scheme changes there:
  - the fill of a share of own leave, `--r-leave-half` at 45 % opacity;
  - the fill of a share of mandatory leave, `--r-mandatory` at 35 % opacity;
  - the lines of the calendar sources, in the cells and in the legend, in the accent slot that draws the source on screen (`--r-accent-1` to `--r-accent-8`, [Layers](day-cell.md#layers)).
- **Nothing else of a scheme:** the day types print as letters, and digits and letters print in `--r-print-ink` or `--r-print-muted` on the paper ([Marks without colour](#marks-without-colour)). So no day-type fill, no pattern and no text halo of the screen's day cells, and none of a scheme's non-colour properties, reaches the paper: "High contrast"'s opaque pattern and its halos, and "Colorblind-friendly"'s white digits on leave with their halo, are the screen's only.
- **The `.typ` export:** independent of the scheme. Its data names no colours, and the library's blocks draw the same colours in every scheme ([Typst export](typst-export.md#the-days-of-a-wall-sheet)).
- **Print tokens:** `src/ui/styles/tokens.css` has four colours that are the same in both modes and in every scheme:

| Token | Value | Use |
| --- | --- | --- |
| `--r-print-paper` | white | the paper |
| `--r-print-ink` | black | text, frames |
| `--r-print-line` | grey, 40 % black | the lines of the grid, 0.25 mm |
| `--r-print-muted` | grey, 60 % black | the text of days without required work, row heads, week numbers |

- **Sizes:** the sheets give text sizes in pt and boxes in mm, inside `@media print`. Text is at least 7 pt, apart from a share with a slash in a month tile ([Marks without colour](#marks-without-colour)).
- **Backgrounds:** no mark needs a background colour. Text, borders and SVG fills print with the browser's background graphics off.

## The print dialog

"Drucken…" ("Print…", `toolbar.print`) in the File and More menus opens the dialog "Drucken" ("Print", `print.title`): `src/ui/print/PrintDialog.svelte`, with its state in `src/ui/print/print-dialog.svelte.ts`. It is a [dialog](controls.md#dialogs-and-popovers) with the id `print-dialog`, opened on the plan on screen ([File menu](controls.md#file-menu), [More menu](controls.md#more-menu)).

### Parts

In this order:

1. **"Blatt" ("Sheet", `print.sheet`):** a radio group of the three sheets, `print.sheetName`: "Urlaubsübersicht (A4 hoch)", "Jahresband (A4 quer)" and "Monatskacheln (A4 hoch)". Each option has its one-line description (`print.sheetHint`). The group's description, `print.sheetControls`, says that the settings below change with the sheet.
2. **The chosen sheet's controls,** after the choice:
   - **Leave overview:**
     - "Überschrift" (`print.overview.heading`), preset `print.overview.headingDefault`, "Urlaubsübersicht {years}", with the hint `print.overview.headingHint`, "Zum Beispiel „Urlaubsantrag {years}“, wenn du das Blatt einreichst."
     - "Dein Name (wird nicht gespeichert)" (`print.name`), empty at first.
     - "Zeiträume auf dem Blatt" (`print.overview.rows`), a fieldset: "Alle" and "Keine" (`print.overview.all`, `print.overview.none`), then one checkbox per [row](#rows), all ticked at first. Its label is one sentence, `print.overview.rowLabel`: "10.05.–14.05.2027: 4½ Tage, Urlaub, 14.05.: ½ vormittags", with the [partial days](#partial-days) as in the sheet's Hinweis. Its description is the count, `print.overview.rowCount`, a line below the checkboxes: "12 von 15 Zeiträumen". A plan without rows has the line `print.overview.empty` in their place.
     - "Zeilen für Unterschriften" (`print.overview.signatures`), off, with the hint `print.overview.signaturesHint`, which names the lines: the person's name, the substitute, the signature and the manager's.
   - **Year band and month tiles:**
     - "Überschrift" (`print.heading`), preset `print.wall.headingDefault`, "Urlaub {years}".
     - "Kalenderwochen" (`toolbar.weeks`) and, for the year band only, "Nach Wochentag ausrichten" (`toolbar.align`): preset from the app's settings, and changing them here leaves the app's settings alone.
     - "Kalenderquellen mitdrucken" (`print.sources`), on.
     - "Kontingent mitdrucken" (`print.allowance`), off.
3. **The print hint** (`print.hint`): "Als PDF speichern" in the browser's print dialog makes a PDF, and its headers and footers are best turned off. The English text adds that the A4 sheets need "scale to fit" on Letter paper. It describes "Drucken…".
4. **The Typst part,** closed at first ([The Typst part](#the-typst-part)).
5. **Actions:** "Schließen" ("Close", `dialog.close`) and "Drucken…" ("Print…", `print.submit`), the primary button.

`{years}` is the period's calendar years as `yearsOf` gives them ([The sheet of the view](#the-sheet-of-the-view)).

### Choices

- **The sheet's preset:** the sheet last printed or downloaded with Typst from the dialog for the plan on screen, else the [sheet of the view](#the-sheet-of-the-view). A sheet chosen but not printed lasts for the opening.
- **Kept for the plan on screen:** the headings as typed, one for the leave overview and one for both wall sheets, the name, the rows taken off the sheet, the signature lines, the wall sheets' switches, and whether the Typst part is open and its output. They start afresh when another plan shows (`app.shows`). A heading not typed follows the UI language.
- **Rows:** a row is ticked unless it was taken off, so a row that an edit brings is ticked.
- **Nothing is stored:** the choices live in the page only, the name too.

### The dialog's sheet

- **Mounted while open:** the dialog mounts its sheet ([Mount rules](#mount-rules)) as it opens and on every change of its controls, and removes it as it closes. So Ctrl+P with the dialog open prints the dialog's sheet as it stands, also while an answer is on its way: the leave overview then has the lines of the answer before, or before the first answer only its head.
- **The overview's lines:** each opening and each change of the ticks or of the plan asks the worker (`app.printOverview`) for the lines of the ticked rows, all rows while every row is ticked. Only the answer to the newest request counts. A row that the answer brings and the request didn't name is ticked, and the worker is asked again.

### Drucken…

- **In the press:** "Drucken…" mounts the chosen sheet with the current options, renders it (`flushSync`) and calls `window.print()` inside the click. WebKit fires no `beforeprint`, so the sheet is in the page before the call.
- **Only inside the press:** `window.print()` is never called after the click. While the leave overview is chosen, the answer for the ticks that show is on its way and at least one row is ticked, "Drucken…" is [unavailable for a moment](controls.md#buttons) (`ariaDisabled`): it keeps the focus, a press prints nothing, and nothing prints when the answer comes. The wall sheets never wait.
- **Once per press:** the second click of a double click and the repeats of a held Enter or Space print nothing. A key that went down while "Drucken…" was unavailable prints nothing until it is released, also on the repeats that come after the answer.
- **After the print:** the dialog stays open, the focus stays on "Drucken…", and nothing is announced. In Firefox `window.print()` returns once the preview closes.
- **No row ticked:** with the leave overview chosen and rows in the plan but none ticked, "Drucken…" prints nothing, at once, also while an answer is on its way. An alert, `print.noRows`, "Wähle mindestens einen Zeitraum.", stands at the start of the rows' fieldset, after its legend and before "Alle", and describes the fieldset. The fieldset takes the focus, and the dialog scrolls the rows' legend and the alert into view, also when it was scrolled down. It goes when a row is ticked or another sheet is chosen.
- **A plan without rows:** the overview prints with its head, an empty table and the allowance block.
- **The worker failed:** an alert above the actions: `print.failed` while the leave overview is chosen, or for a worker that died the main screen's engine error, whichever sheet is chosen. A press asks again and prints nothing. A worker that dies while the dialog is open is said at once; with a worker that died, a press of "Drucken…" or "Herunterladen" prints and downloads nothing and shows the alert again, whichever sheet is chosen.
- **No rows yet:** before the first answer, and after a failure without an answer, the fieldset has no rows, no "Alle", "Keine" or count: it is busy (`aria-busy`) while the answer is on its way, and after a failure the alert says why.

### Focus and announcements

- **Opening:** the title takes the focus. Escape and "Schließen" close the dialog, and the focus goes back to "Datei" ("File") or "Mehr" ("More").
- **Help:** the dialog's help target follows the page that shows ([Help, Entry points](help.md#entry-points)): `print` without an anchor on the choices, so the topic opens at its title, and the how-to `typst-templates` on [the Vorlagen page](#the-vorlagen-page). Its "?" sits at the end of the title row; the actions stay "Schließen" and "Drucken…", or "Zurück" on the Vorlagen page.
- **A change never moves the focus:** choosing a sheet leaves the focus on its radio, and the controls after it change.
- **"Alle" and "Keine":** the focus stays on the button, and the live line above the actions says the count (`print.overview.rowCount`).
- **Narrow:** at 375 px the rows' labels wrap beside their boxes, and nothing scrolls sideways. At 320 px with a 32 px root and an own template, the "Vorlage" select is no wider than the content (its least width is 12rem or the content's width, whichever is less), so the browser cuts the chosen option; its field clips sideways, since WebKit gives a narrowed select an overflow as wide as its longest option, and the content doesn't scroll sideways (`e2e/typst-templates.spec.ts`).

### The Typst part

A `<details>` element after the print hint, closed at first, with the summary "Mit Typst als PDF" ("As a PDF with Typst", `typ.heading`). It downloads the chosen sheet with its options as a Typst file, with the sheet's built-in template or an own template of the plan; Typst outside the app makes the PDF ([Typst export](typst-export.md#downloads)). No text in it says that restlos makes a PDF.

- **Parts,** in this order:
  1. **The intro** (`typ.intro`): what Typst is, and that "Drucken…" gives a PDF without it. It promises nothing the dialog lacks, such as a template of one's own.
  2. **"Vorlage"** ("Template", `typ.template`), only while the plan has an own template: a native select (`Select`, [Form fields](controls.md#form-fields)) with the options of `templateChoices` in `src/ui/print/typst/choices.ts`. The first is "Eingebaut: {sheet}" ("Built in: {sheet}", `typ.templateBuiltIn`) with the chosen sheet's name; then each own template by its name in the UI language, in the plan's order. A template the writers can't take (`templateUnusable` in `src/ui/print/typst/own.ts`: its first lines aren't the writers', or its `api` isn't `TYPST_API`) is a disabled option, its reason after the name in parentheses (`typ.unusable`, `api` or `header`). While an own template is chosen, two paragraphs follow the select, which it names in `aria-describedby`: `typ.templateSheet`, which names the template's sheet, chosen above, and the warning `typ.foreign`, for every own template, whatever its origin: that Typst runs it, that it can read files in its folder and put them into the PDF, and to use only trusted templates and a new, empty folder.
  3. **"Vorlagen…"** ("Templates…", `typ.templates`): shows [the Vorlagen page](#the-vorlagen-page). Its label wraps inside the button on a narrow page, as at 320 px with a 32 px root.
  4. **"Was möchtest du herunterladen?"** (`typ.what`): a radio group of "Eine Typst-Datei (.typ)" (`typ.one`), the preset, and "Ein Typst-Projekt (.zip)" (`typ.zip`). Each option has its description below it, always shown and tied to its radio by `aria-describedby`: `typ.oneHint`, with `images` "yes" only for a chosen own template with images, which names the package `based` that Typst then fetches once, and `typ.zipHint`, which names the images only for a template that has them.
  5. **"So geht es weiter"** (`typ.next`), a heading of level 3, and the chosen output's steps as an ordered list, one key each:
     - one file: `typ.oneStep1` and `typ.oneStep2` (typst.app: an empty project, the file dragged in, the eye icon, the PDF), `typ.oneStep3` (in a terminal, in the folder of the download, the command `typst compile` with the file's name in double quotes, such as "Jahresband_2027.typ", or with an own template its name, as [Downloads](typst-export.md#downloads) names it) and `typ.oneStep4` (the Typst program from github.com/typst/typst, as text, not a link); then the privacy sentence `typ.privacy`, that on typst.app the leave is uploaded to another service;
     - the project: `typ.zipStep1`, `typ.zipStep2` (`typst watch plan.typ`) and `typ.zipStep3`, which names the README, `LIESMICH.txt` or `README.txt` in the UI language.
  6. **The data sentence** (`typ.data`): what the file holds, per sheet; for a wall sheet with the allowance and the calendar sources only when their switches are on. It describes "Herunterladen".
  7. **"Herunterladen"** ("Download", `typ.download`). Its label has soft hyphens between its syllables, so where it doesn't fit one line, as at 200 % text on a phone, it breaks only there, with a hyphen.
  8. **The live line** (`aria-live="polite"`), visible: `typ.done`, "Heruntergeladen als {name}." ("Downloaded as {name}."), after each download, in the form of the app's other downloads.
- **The press:** "Herunterladen" follows the rules of [Drucken…](#drucken) through the same press of the dialog's state (`press` in `print-dialog.svelte.ts`): the download runs inside the click; while "Drucken…" is unavailable, so is "Herunterladen"; with no row ticked the alert comes and the rows take the focus; the second click of a double click and the repeats of a held key download nothing. A download makes the sheet the preset, as a print does.
- **The choice of "Vorlage":** `PrintDialogState.template` is `BUILT_IN` (`src/ui/print/typst/own.ts`), the empty value, which no template's id can be, or the chosen own template's id (`chooseTemplate`); the select's options have the same values. Choosing an own template chooses its sheet under "Blatt". Choosing another sheet sets "Vorlage" back to built in, and it stays so when the template's sheet is chosen again. The choice is kept for the plan on screen with the dialog's other choices, while its sheet is the dialog's sheet at the next opening. A template that leaves the plan, by its removal or an undo, or that the writers can no longer take sets it back to built in, also while the dialog is open, and it stays so when the template comes back.
- **The press with an own template:** "Herunterladen" fetches the template's text and images (`app.template`) inside the press, by the same rules. While the answer is on its way, "Herunterladen" is unavailable for a moment (`downloadWaiting`), and a press does nothing. Then `typstFile` writes the sheet with the choices of the press and the own template ([Own templates](typst-export.md#own-templates)), and the download follows the answer: an anchor's download needs no user activation in the supported browsers. An answer without the template, or for a template no longer in the plan, downloads nothing and shows an alert under "Herunterladen", `typ.refused` with `gone`, until the next press or a change of a choice. An answer for a template the writers don't take or whose sheet isn't the press's, as `usableTemplate` and its sheet say on the answer, shows `typ.refused` with `changed` there instead, and a writer that throws the engine's sentence `main.engineFailed`; neither downloads anything, and the next press can download again. An answer after the dialog closed does nothing. Only a download that ran makes the sheet the preset.
- **After the download:** the dialog stays open, the focus stays on "Herunterladen", and the live line names the file. A change of a choice, a print and the next press empty it; opening or closing the Typst part keeps it and the rows' live line.
- **The preset:** a download or a print makes the sheet the preset only once it ran; one that fails leaves the preset as it was.
- **Opening and closing:** the summary keeps the focus, and nothing else moves.

### The Vorlagen page

A page of the dialog in place of its choices, for the plan's own Typst templates ([Own templates](typst-export.md#own-templates)): `src/ui/print/TemplatesPage.svelte` with a row per template in `src/ui/print/TemplateRow.svelte`, its state in `src/ui/print/templates-page.svelte.ts` (`TemplatesPageState`) and the page that shows in `PrintDialogState.page` (`main` or `templates`). It follows the pages of the [Kalenderquellen dialog](calendar-sources.md#dialog): the live line, the refusal, the add area and the file pickers inside the click. It shows no image: names, sizes and counts only.

- **Opening:** "Vorlagen…" in the Typst part shows the page (`openTemplates`), so it is reachable only while the Typst part is open. Its heading "Vorlagen" ("Templates", `typ.templatesHeading`), level 3, takes the focus. The dialog's title, its footer with the alerts and its other choices stay; nothing of the choices changes while the page shows. The rows' count line in the footer empties, since the rows don't show.
- **Leaving:** the action "Zurück" ("Back", `dialog.back`) and Escape show the choices again (`closeTemplates`), with the focus on "Vorlagen…" and the Typst part open. Escape in a confirmation is its "Abbrechen". A close the browser forces, as Chromium and the Firefox ESR do on an Escape without a user activation since the last one (a `cancel` that can't be cancelled, then `close`), counts as one Escape: the dialog is a `Dialog` with `stays` ([Dialogs and popovers](controls.md#dialogs-and-popovers)), so on the page it opens again with the choices, or the confirmation's "Abbrechen", and on the main page it closes as Escape does. Every opening of the dialog starts on its choices, with an empty live line, no refusal, no confirmation and the add area enabled.
- **Parts,** in this order:
  1. **The heading.**
  2. **The live line,** a polite `status` region. It states each result (`typ.result`): "„{name}“ geladen. Du wählst sie unter „Vorlage“ in „Mit Typst als PDF“.", which says where the loaded template is used, "„{name}“ ersetzt.", "„{name}“ entfernt.", "Zu „{name}“ hinzugefügt: {files}." with the image keys as a list, and "Heruntergeladen als {file}." for an export or the starter. Showing the page empties it.
  3. **The refusal:** an alert under the live line, with the focus on it (`typ.refused`), until the next result, refusal or showing of the page. Its reasons: `large` (a template file over 512 KB), `notTemplate` (its name doesn't end in `.typ`, or its first two lines aren't a template's), `project` (the main file `plan.typ` of a Typst project; it says to load the file beside it whose name starts with `template-`), `api` (a later data version), `name` (a header name over 200 characters or with a character other than letters, digits, spaces, `.`, `_` and `-`; it names both rules and line 2), `count` (a 21st template), `unreadable`, `type` (an image whose extension isn't `.png`, `.jpg`, `.jpeg` or `.svg`, or whose bytes aren't its type's), `svg` (an SVG the reader refuses), `imageLarge` (an image over 1 MB), `images` (the template's images together over 2 MB, also by the picked files' sizes before they are read), `clash` (picked files of one key, ignoring case, all named), `key` (a picked file whose key differs from one of the template's only in case), `template` (the worker's check refused the edit; the files are named), `changed` (an export's template changed before it was written; it names the template and says that nothing was downloaded), `fileBytes` (the plan would be too large to open again), `noRows` (an export of a leave overview template with rows and none ticked; it says to tick one under "Zeiträume auf dem Blatt" in the dialog "Drucken") and `gone` (the worker no longer knows the template, or its text didn't come; it names the template). Each names the file it is about. A worker that failed, or a plan busy with a save, gives the engine's sentence `main.engineFailed` there instead; a worker that died shows the dialog's alert again.
  4. **The add area:** "Vorlage laden…" ("Load template…", `typ.load`) opens the browser's file picker inside its click, with `accept=".typ"`, and "Startvorlage herunterladen" ("Download starter template", `typ.starter`) downloads the starter's project zip inside its click ([The templates](typst-export.md#the-templates)), by the dialog's press rules (`once` in `print-dialog.svelte.ts`): the second click of a double click and a held key's repeats download nothing. While a picked file is read, from the pick until the answer, the area has `aria-busy="true"` and its buttons and every row's "Bilder hinzufügen…" have `aria-disabled="true"`: a second pick does nothing.
  5. **The help line** (`typ.loadHelp`), always shown: what to load, such as the changed `template-starter.typ` of the starter, and that the template is then chosen under "Vorlage" in "Mit Typst als PDF". It describes "Vorlage laden…".
  6. **The rows,** a list in the plan's order, or without templates the paragraph `typ.none`, which describes "Vorlage laden…" too and names the starter. Above the list, while the plan has at least one template, stands the warning `typ.trust` once, as a notice: what `typ.foreign` says for one template, for all templates of the plan and without a name, in the singular or the plural by their count (that Typst runs them, that they can read files in the same folder and put them into the PDF, and to use only trusted templates and a new, empty folder). Each row's "Als Projekt exportieren" names it in `aria-describedby`. `typ.foreign` stays under the "Vorlage" select.
- **A row:**
  - **The name,** a heading of level 4 that can take the focus; it describes the row's buttons.
  - **The facts** (`typ.rowFacts`): the sheet's name when the header names one, "Typst ab {version}", "Daten-Version {api}" and the image count; with images a second line (`typ.rowImages`) with their keys and their size together in KB.
  - **Why it can't be exported** (`typ.api`), for a template whose header the writers don't take (`header`), or whose `api` is above (`newer`) or below (`older`) the data's (`TYPST_API`). Such a row has no export button.
  - **The portability notice** (`typ.portability`) when its `calls` aren't empty, with the calls as a list in the UI language; it describes the export button, after the row's name and the page's warning.
  - **Buttons:** "Bilder hinzufügen…" ("Add images…", `typ.addImages`; a file picker inside the click with `accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"` and `multiple`), "Als Projekt exportieren" ("Export as project", `typ.exportProject`) and "Entfernen" ("Remove", `typ.remove`). Their labels wrap inside the button on a narrow page, and on a page narrower than 32.5rem each takes a line of its own.
- **Loading:** a file larger than 512 KB is refused by its size, and otherwise only its first 512 KB and 1 byte are read, decoded as UTF-8; then `loadTemplate` checks it. A loaded template whose name equals a template's of the plan, compared in NFC, shows that row's confirmation, also when the plan has 20 templates, "Der Plan hat schon eine Vorlage „{name}“. Durch die geladene Datei ersetzen? Ihre Bilder bleiben." (`typ.replaceConfirm`), with "Ersetzen" ("Replace", `typ.replace`) and "Abbrechen", which it describes, and the focus on "Abbrechen". "Ersetzen" is one `templateReplace` edit, with the focus then on the row's name; "Abbrechen" leaves the plan as it was, with the focus on "Vorlage laden…". Any other template is refused with `count` when the plan has 20, and else is one `templateAdd` edit with a new id from `crypto.randomUUID()`.
- **Adding images:** a pick whose files' sizes together would take the template's images over 2 MB is refused with `images` before any is read; the stored images count too, unless a picked file's key equals a stored one's ignoring case, since it may replace that image. Then each picked file is checked in turn: its extension gives its type, a file over 1 MB is refused by its size before it is read, and otherwise only its first 1 MB and 1 byte are read; then `imageProblem`. Each is keyed by `imageKey` of its file name. The first file with a problem refuses the whole pick. Then, after the template's stored images are fetched (`app.template`), a key the template has replaces its image, and the result is one `templateImages` edit with the whole list. A stored image counts by its key (`imageKey` of its stored name), since a file from elsewhere may store a name that isn't its own key: a picked "Firmen Logo.png" replaces a stored "Firmen Logo.png".
- **Removing:** "Entfernen" gives way to "Vorlage „{name}“ entfernen? Du kannst es danach im Plan rückgängig machen." (`typ.removeConfirm`) with "Entfernen" and "Abbrechen", with the focus on "Abbrechen". "Abbrechen" brings back the buttons, with the focus on "Entfernen". The confirmation's "Entfernen" is one `templateRemove` edit; the focus then goes to the next row's name, else the previous row's, else "Vorlage laden…".
- **Exporting a row:** "Als Projekt exportieren" follows the rules of [Drucken…](#drucken) for the template's sheet (`pressFor`): the second click of a double click and a held key's repeats do nothing; with a worker that died the alert shows again; for a leave overview template with rows and none ticked the refusal `noRows` shows; while the leave overview's answer is on its way the button is unavailable for a moment, as "Drucken…" is. It writes that sheet with the dialog's current choices for it, the ticked rows for the leave overview, whichever sheet is chosen, and doesn't make the sheet the preset. The template's text and images are then fetched (`app.template`), and the project zip is written by `typstFile` with the template and downloaded ([Own templates](typst-export.md#own-templates)). A template no longer in the plan gives the refusal `gone`; one the writers don't take or whose sheet isn't the press's on the answer gives `changed`; a writer that throws gives the engine's sentence `main.engineFailed`. None downloads anything, and the button is available again. While the fetch is on its way, the button is unavailable for a moment. The download comes after the fetch's answer, outside the click's own call: an anchor's download needs no user activation in the supported browsers, so it isn't blocked as a file picker would be. A wall sheet's template never waits for the leave overview's answer, also after it failed. After a failed request, an overview template's press asks again, and the page shows the next failure in the dialog's alert (`print.failed`), whichever sheet is chosen.
- **A worker that died:** every button of the page shows the dialog's engine alert again and does nothing else: no picker opens, nothing changes and nothing downloads.
- **Undo and redo:** Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z undo and redo the plan's steps while the page shows, which the main screen leaves to an open dialog. The live line states the step with the hint line's text, which the hint line shows too.
- **Order:** the actions run one after another, each on the plan as the one before left it. A refused action changes nothing.
- **The close:** once the actions in flight are done, the hint line shows the last edit result the live line stated in this opening (`app.templateResult`), beside its live region; an undo or a redo on the page ends it, since the hint line names that step.
- **Narrow:** at 375 px with a 32 px root every button is reachable by Tab, and nothing scrolls sideways.

### The Vorlagen dialog

With a rule set on screen, "Vorlagen…" ("Templates…", `typ.templates`) in the menu "Regelwerk" and in the More menu, after "Kalenderquellen…", opens the dialog "Vorlagen" ("Templates", `typ.templatesHeading`; `exportCommands.openTemplates`, `src/ui/print/TemplatesDialog.svelte`). Without a rule set on screen it does nothing. The dialog shows the Vorlagen page alone, with its state in a `TemplatesPageState` of its own, and mounts no print sheet. Its title takes the focus.

- **As on the page:** the live line, the refusal, the add area, the help line, the warning, the rows, loading, adding images, removing, the starter's download, undo and redo, the order of the actions, the close's hint line, and a worker that died, whose engine alert shows in the dialog's footer.
- **Not as on the page:** no level-3 heading, since the title has the same words; no "Als Projekt exportieren" in a row, since a rule set has no leave to export (`TemplatesPageState.exports` is false); the only action is "Schließen" ("Close", `dialog.close`), which closes the dialog, as Escape does outside a confirmation. The focus then goes back to the menu's button, "Regelwerk" or "Mehr" ("More").
- **Texts:** the page's texts that name the plan take the rule set's form through their `doc` argument (`TemplatesPageState.doc`), and a plan's texts stay as they are:

| Key | In the dialog "Vorlagen" |
| --- | --- |
| `typ.result`, `loaded` | "„{name}“ geladen. In einem Plan aus dem Regelwerk wählst du sie unter „Vorlage“ in „Mit Typst als PDF“." (in English: the template is loaded and is chosen in a plan made from the rule set) |
| `typ.loadHelp` | its sentence on where the template is chosen begins "In einem Plan aus dem Regelwerk …" ("In a plan made from the rule set …") |
| `typ.trust` | "Die Vorlage ist im Regelwerk gespeichert. …" ("The template is stored in the rule set. …"), in the plural for more |
| `typ.removeConfirm` | "… Du kannst es danach im Regelwerk rückgängig machen." (in English: the removal can be undone in the rule set) |
| `typ.replaceConfirm` | "Das Regelwerk hat schon eine Vorlage „{name}“. …" ("The rule set already has a template “{name}”. …") |
| `typ.refused`, `count` | "Ein Regelwerk hat höchstens {max} Vorlagen. …" ("A rule set has at most {max} templates. …") |
| `typ.refused`, `template` | "… besteht die Prüfung der Regelwerksdatei nicht." ("… doesn't pass the rule set file's check.") |
| `typ.refused`, `fileBytes` | "Damit wäre das Regelwerk zu groß, um es wieder zu öffnen." ("The rule set would then be too large to open again.") |
| `typ.refused`, `gone` | "Die Vorlage „{name}“ gibt es im Regelwerk nicht mehr." ("The template “{name}” is no longer in the rule set.") |

- **Help:** its "?" opens the help topic `typst-templates` at its title, as the Vorlagen page's does. The topic's section `load` says that "Vorlagen…" in the menu "Regelwerk" loads a rule set's templates.

## The leave overview sheet

`src/ui/print/OverviewSheet.svelte`, A4 portrait, 210 × 297 mm. Its texts come from `src/ui/print/overview-text.ts`. It formats the worker's lines and computes nothing about the plan. Text is 10 pt, in lines of 1.3 em. A table cell has 1.2 mm above and below its text and 1.5 mm at its sides, and a line of 0.25 mm under it, 0.5 mm under the head.

### Options

`OverviewSheet` in `src/ui/print/sheet.ts`: `heading`, `name` ("" without one), `signatures`, `date` (today's date, from the page) and `overview`, the worker's answer (`PrintOverview`). Until the first answer the sheet has only its head.

### Parts

- **Head:** the heading; the name, when one is typed; the plan's period as the toolbar shows it, and "Stand: {date}" (`sheet.overview.stand`). The texts follow the UI language.
- **Table:** the columns `sheet.overview.col`: Von, Bis, Tage, Art, Hinweis, Übrig ("From", "To", "Days", "Kind", "Note", "Left"). One line per [line](#lines):
  - **A row:** its first and last day as dates in numbers ("10.05.2027"); its `units` as days, down to 1/32; its kind (`sheet.overview.kind`), "Urlaub" or "Pflichturlaub"; its partial days, each `sheet.overview.note` ("14.05.: ½ vormittags", "¼ nachmittags", "¾ ab Tagesbeginn", "¼ bis Tagesende", "½ (Tagesmitte)"), joined as a list; its `left`.
  - **A gap line:** grey and in italics, "nicht aufgeführt" (`sheet.overview.gap`) in Hinweis, its `units` in Tage and its `left` in Übrig.
  - **Pages:** the table's head repeats on every page, and a line never splits.
- **Below the table,** kept together:
  - **The sum** of the printed rows (`sheet.overview.sum`), per kind when both kinds are printed: "Summe: 5½ (Urlaub 4½, Pflichturlaub 1)".
  - **The allowance block** (`sheet.overview.allowance`): "Kontingent 30 · Geplant 28 · Übrig 2 (laut eigener Planung)". Over the allowance it says "… · ½ Tag über dem Kontingent …", as `allowance.over` does.
  - **The footnote** (`sheet.overview.footnote`): only days with required work count, 1 day is a full day of required work, and Übrig counts the rows not listed too.
- **Signature lines,** with the switch: Name, Vertretung, "Datum, Unterschrift" and "Datum, Unterschrift Führungskraft" (`sheet.overview.sign`), each a line with its label below it. The name line holds the typed name, else it is blank. The sheet never says "beantragt" or "genehmigt".
- **Marks:** text and lines, never colour alone.

## The wall sheets

The year band (`src/ui/print/YearBandSheet.svelte`) and the month tiles (`src/ui/print/MonthTilesSheet.svelte`) show the plan's days as the calendar views do. Their pages come from `src/ui/print/wall.ts`.

### Options

`WallSheet` in `src/ui/print/sheet.ts`:

- **`heading`:** the sheet's heading.
- **`weeks`:** the calendar weeks.
- **`align`:** the year band's alignment by weekday. The month tiles ignore it.
- **`sources`:** the calendar sources that the calendar shows (`visible`).
- **`allowance`:** the allowance line.
- **Typst:** the Typst templates of the year band and the month tiles have the same switches: they read `wall.weeks`, `wall.align` and `wall.allowance` from the [Typst data](typst-data.md), and the calendar sources' switch decides which sources the data holds ([Typst export](typst-export.md#the-templates)).

### Every page

- **Head:** 9 mm high, the heading at the inline start. A heading that doesn't fit one line wraps, and the head grows with it. An empty heading, or one of only spaces, is left out, as on the leave overview, and the rest of the head stays. With `allowance`, the allowance line at the inline end: `sheet.allowance`, "Kontingent 30 · geplant 28 · übrig 2", or "… · 2 über dem Kontingent" when the plan is over its allowance.
- **Legend:** below the head, in as many lines as it needs, so it never cuts an entry:
  - each mark that occurs in the period, with its letter in its frame and its name ([Marks without colour](#marks-without-colour));
  - with `sources`, each shown calendar source with a day in the period, with its line, its number from 1 and its name (`sheet.legend.source`), in the order of the sources list. Every number in a cell is in it.
- **A long legend:** the months move down. Year band rows that no longer fit go on the next paper page, below the repeated month heads. On the month tiles, a row of tiles that no longer fits begins the next paper page.
- **Days:** every day of every month of the period.

### The year band

A4 landscape, 297 × 210 mm. A page has 13 months, and the rest go on the next page.

- **Columns:** a column of row heads, 9 mm wide, then one column of 20.6 mm per month, headed by the month's name. When the period spans more than one calendar year, each head names the year.
- **Rows:** as in the [month columns](calendar-views.md#month-columns): 31 rows of 4.9 mm, headed by the day of the month. With `align`, the rows are the weekday positions of [Align by weekday](calendar-views.md#align-by-weekday), at most 37 rows of 4 mm, headed by the weekday's abbreviation.
- **Cell:** the weekday's abbreviation, or with `align` the day of the month; the day's letters; a holiday's name, cut to the cell's width. With `weeks`, "KW n" or "Wk n" (`sheet.week`) in the cell of each week's first day and of the period's first day.
- **Source lines:** they run down the cell's inline end.

### The month tiles

A4 portrait, 210 × 297 mm. A page has 15 months, in 3 columns of 5, and the rest go on the next page.

- **Tile:** 60 mm wide and 46 mm high, with gaps of 5 mm between the columns and 3 mm between the rows. It has the month's name and year in a row of 4.8 mm, the weekday heads in a row of 4 mm, and one row of 6.2 mm per week, as in the [month tiles](calendar-views.md#month-tiles).
- **Calendar weeks:** with `weeks`, a column "KW" or "Wk" at the inline start holds the week numbers, and the tile has 8 columns of 7.5 mm. Without it, the tile has 7 columns.
- **Cell:** the day of the month, and the day's letters below it, apart from the letter of a share with a slash ([Marks without colour](#marks-without-colour)). The cell has no holiday names.
- **Source lines:** they run along the cell's block end.

### Marks without colour

`paperDay` in `src/ui/print/marks.ts` gives a day's marks.

| Day | Letter (de, en) | Drawn |
| --- | --- | --- |
| a whole day of own leave | U, L | a frame of one line, 0.5 mm |
| a whole day of mandatory leave | P, M | a frame of a double line, 1 mm |
| a share of either kind | the amount before the letter, such as ½U; the letter is the whole day's, at its size | the share's spans as SVG fills where they lie in the day, across the cell; the frame of its kind, the double line when the day has both kinds |
| leave from another plan | A, O | the letter |
| a holiday | F, H | the letter |
| no required work and no holiday | . | the letter, and the cell's text thinner in `--r-print-muted` |

- **A share with a slash in a month tile:** an amount written with a slash, such as 1/32 or 31/32, is wider than the cell with its letter. Its letter stands beside the day of the month, and the amount takes the second line at 6 pt.
- **Calendar sources:** a source draws a line in its line style ([Day cell](day-cell.md#layers)) and its accent colour, in up to three lanes as on screen; a fourth source isn't drawn (issue 0104, tiny shares and a fourth source read badly on paper). The first day of each run shows the source's number.
- **Black and white:** the letters keep the leave and the day types, and the line style and the number keep the sources. Week numbers are a column or a text, and alignment is the order of the rows.
