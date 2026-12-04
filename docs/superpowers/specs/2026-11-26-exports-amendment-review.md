<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Review: amendment "one sheet, the leave overview and the Typst delivery"

Scope: calls 21 to 30 of `docs/superpowers/specs/2026-11-25-exports-design.md`, read with calls 14 to 20, the flows, the research (`2026-11-26-exports-research.md`) and the UX check (`2026-11-25-exports-ux-check.md`). The maintainer's Typst delivery decision (a single `.typ` with an ASCII raw block and `based`, plus a zip) is taken as fixed; only its presentation and build are judged.

Markers: [V] read in the repository, [W] read on the web, [A] judgement.

## Findings

### High (a person fails or is misled)

**H1. Own templates have no place in the dialog, so the employer-form flow can't be done.**
- Person: employee whose employer has its own form; HR person.
- Step: the second flow ends with "Colleague: opens the rule set, Drucken…, chooses the template, Eine Datei (.typ)". But call 21 gives "Blatt" exactly three built-in sheets, and call 24 says "Both use the chosen sheet and its switches". The check's "Select template" inside the Typst details is no longer in the amendment's flow or calls. [V]
- What goes wrong: there is nowhere to choose the employer's template, and nothing says which data and switches it gets. If an employer form built on the overview's rows is exported while "Jahresband" is chosen, the template gets no rows. The colleague then sees a Typst `panic` on typst.app or in a terminal, far from the app, and doesn't know that the fix is a choice in restlos.
- Change:
  - Put a "Vorlage" select inside "Als Typst-Datei", preset "Eingebaut: {sheet}", followed by the plan's own templates.
  - Each own template's header names the sheet whose data and switches it uses (`sheet=overview|band|tiles`, preset `overview`). Choosing the template sets "Blatt" to that sheet and says so in one line.
  - The `check()` message names the sheet to choose in restlos, in the data's language (text `typ.check.sheet` below).

**H2. Someone who has never heard of Typst gets a `.typ` and no path to a PDF.**
- Person: someone who has never heard of Typst; the employee with an employer form, whose only way to that form is Typst.
- Step: "Eine Datei (.typ)" → download. Call 24's texts name `typst compile` and typst.app but give no steps. [V]
- What goes wrong:
  - typst.app needs an account [W, research]. A new project brings its own `main.typ`.
  - An uploaded file is compiled only after it is marked as the main file (the "eye" icon, per a forum answer [W]); pasting a 1 MB file into `main.typ` is worse.
  - The CLI route assumes an install and a terminal.
  - The `.typ` opened by double click shows code, or nothing at all.
- Change:
  - After the download, the live line says the name, and a short numbered "So wird daraus ein PDF" block (text `typ.oneSteps`) stays visible below the buttons: the typst.app steps, then the CLI command, then where to get Typst.
  - The texts are written for a person who doesn't know the word "kompilieren".
  - The waiting issue for the manual checks adds a check that a person on typst.app can follow these exact steps.

**H3. Unpacking a fresh project zip over the author's folder overwrites the edited template.**
- Person: template author iterating with `typst watch`.
- Step: the flow says "Drucken…: Projekt (.zip), its data.json replaces the example". The new zip holds `vorlage.typ` too (the chosen sheet's built-in, or a loaded copy). [V]
- What goes wrong: the natural move is "extract here, overwrite all", and the author's edits are lost. Most unpackers ask once for all files, and Windows Explorer's "Replace all" is one click away. [A]
- Change:
  - The README and the flow say: unpack every zip into a new folder, and copy only `data.json` into the working folder.
  - Better still, name the template file in the zip after the template, `vorlage-{ascii id}.typ`, so that only `plan.typ` imports it by name. The starter's `plan.typ` then refers to the author's own file and is never overwritten by a project zip of a built-in sheet.
  - Alternatively, a third small action "Nur Daten (data.json)" under "Projekt (.zip)" for authors. That is one download, a choice and not a second file.

**H4. A template that works in the zip can fail in the single file, and only the colleague finds out.**
- Person: HR person writing one template for a team; then each colleague.
- Step: the author develops in the zip layout (separate `vorlage.typ`, `restlos.typ`, `data.json`, `images/`). The colleague gets the single file: library and template pasted together, the data as a raw block, images through `based`. [V]
- What goes wrong:
  - An `#import "restlos.typ"` line in the template, or a `json("data.json")`, `read(…)` or `image("images/logo.png")` call, runs in the zip but not in one file.
  - Top-level names of the template can shadow the library's, since Typst has no inline module. [A]
  - The app can't compile, so nobody notices until a colleague's compile fails.
- Change:
  - A rule in the data interface: templates reach data and images only through the library. That means `data` as a parameter and `restlos-image(data, "logo.png")`, which reads a file in the zip and decodes `based` in the single file. The library hides that switch.
  - The template's first line is exactly `#import "restlos.typ": *`, which the single-file writer drops. Library names carry a prefix (`rl-…`) or are listed as reserved.
  - "Vorlage laden…" gives a portability notice, not a security claim, for any other `import`, `include`, `read(`, `json("` or `image("`.
  - The help tells the author to test "Eine Datei (.typ)" once after loading.

### Medium (confusing or extra work)

**M1. The running "Übrig" with rows left out doesn't add up on paper.**
- Person: the boss reading the employee's overview.
- Step: the employee ticks only the rows to request. Call 22 counts the rows left out in "Übrig".
- What goes wrong: from one printed row to the next, "Übrig" drops by more than the row's "Tage", and the last row's "Übrig" differs from the block's "übrig" when later rows are unticked. A reader who checks the arithmetic suspects an error.
- Change:
  - Where rows are left out between two printed rows (or before the first), print one grey gap row such as "… nicht aufgeführt: 3 Tage", in the "Tage" column, without dates. The arithmetic then holds row by row.
  - The footnote says what "Übrig" counts.
  - If gap rows are refused, the footnote alone is the minimum (text `print.overview.remainingNote`).

**M2. "Resturlaub, if the plan has it" can't be built, and the allowance block has no "own planning" mark.**
- Person: builder; the boss.
- What goes wrong:
  - `plan.allowance` is one amount with remaining leave from the previous year already in it, and there is no carry-over field (`file-format.md`, Plan; the glossary). So no plan "has" Resturlaub as a part.
  - The glossary's Resturlaub is the unplanned rest, which is "übrig".
  - Call 15's "marked as own planning", which the check's sketch prints as "(eigene Planung)", isn't repeated in call 22. A boss may read "übrig 2" as the employer's figure.
- Change:
  - The block is "Kontingent · Geplant · Übrig", using the app's own labels (`allowance.planned` is "Geplant", not "verplant").
  - It carries the suffix "laut eigener Planung" / "as planned by me".
  - Drop "the plan's own words for its parts".
  - A negative rest uses `allowance.over`'s wording ("2 Tage über dem Kontingent"), not "−2".

**M3. The sum mixes own and mandatory leave.**
- Person: employee handing the sheet in.
- Step: call 22 puts mandatory leave in rows, ticked by default, and the sum is "the sum of the printed rows".
- What goes wrong: the boss reads one number that includes Betriebsruhe days the person never asked for.
- Change: write the sum per kind when both are printed: "Summe: 12½ Tage (Urlaub 8, Pflichturlaub 4½)".

**M4. Old texts of the check contradict the amendment.**
- Person: builder, then every user.
- What goes wrong: the check's texts are "requirements where this design says nothing else", and these still say what the amendment forbids:
  - `print.sheetName` other = "Urlaubsantrag";
  - `print.rows` = "Beantragter Urlaub" / "Leave to request" (call 22: never "beantragt");
  - `typ.heading` = "Als Typst-Datei (.typ)" (now two outputs);
  - `typ.intro` ("ab Version {version}", "drucke einfach"), `typ.data` ("die angezeigten Kalenderquellen" for every sheet) and the check's "Als .typ exportieren" row action.
- Change: replace them with the texts under "Texts", and say in the amendment that they replace the check's.

**M5. The two Typst buttons explain themselves only by format names.**
- Person: someone who has never heard of Typst; the template author.
- Step: "Eine Datei (.typ)" against "Projekt (.zip)".
- What goes wrong: neither label names who it is for. "Projekt" sounds like more and better, so a novice may take the zip, which typst.app can't import. The single file's network sentence appears even when the template has no image.
- Change:
  - Make the purpose the label and the format the detail: "PDF mit Typst erstellen (eine .typ-Datei)" and "Vorlage bearbeiten (Projekt als .zip)", each with a description tied to the button by `aria-describedby`.
  - Show the network sentence only when the chosen template has images.
  - Make the single file the first button, the one a person meets first.
  - Texts below.

**M6. Loading a template from the zip layout: name and images.**
- Person: template author.
- Step: "Vorlage laden… (vorlage.typ and images)".
- What goes wrong:
  - Every author's file is `vorlage.typ`, so every loaded template would be called "vorlage" unless a name comes from somewhere.
  - The images sit in `images/`, and a file picker can't pick across two folders in one go.
  - The zip wants ASCII names, but an author's "Logo Müller.png" isn't one.
- Change:
  - The header carries `name` (both languages allowed), with the file name as the fallback.
  - On the template's row, "Bilder hinzufügen…" adds or replaces images, so the author picks twice.
  - Image keys are the file name without the folder. The zip writes them as `images/{ascii key}`, and the reader refuses a duplicate after mapping.
  - Or accept the author's re-packed zip as input (`DecompressionStream("deflate-raw")` exists in the ESR, per the research), at the cost of a zip reader.

**M7. The row list is long, and its labels must stand alone.**
- Person: screen reader user; a phone at 375 px.
- Step: rows ticked by default, with "Alle" and "Keine".
- What goes wrong:
  - A year with 25 rows of three columns doesn't fit a 375 px dialog as a table.
  - A checkbox labelled only "10.05.–14.05." says neither the days nor the kind.
  - "Alle" and "Keine" change many boxes silently.
- Change:
  - One checkbox per row whose label is one sentence ("10.05.–14.05.2027, 4½ Tage, Urlaub, 14.05. nur vormittags"), stacked, in a fieldset with a legend.
  - A count line ("12 von 15 Zeiträumen") as the group's description, announced politely after "Alle" or "Keine".
  - An alert when none is ticked, as the flow says.

**M8. The Hinweis wording isn't defined for shares other than halves.**
- Person: part-time employee with ¼ or 3/32 days; the boss.
- What goes wrong:
  - "14.05. nur vormittags" covers ½ at the start only.
  - A middle span (own ¼–¾ between mandatory quarters) has no word.
  - A part-time Friday taken in full has a cost below 1 and could be marked wrongly as partial.
- Change:
  - Reuse call 2's "whole day" rule (one charged span equal to the day's work gets no Hinweis) and call 4's places.
  - The forms: "14.05.: ½ vormittags", "14.05.: ¼ nachmittags", "14.05.: ¾ ab Tagesbeginn", "14.05.: ½ (Tagesmitte)".
  - Several partial days are joined by `formatList`.

**M9. The template author's error cycle ends at Typst.**
- Person: template author.
- What goes wrong:
  - On load the app checks only the header. Typst errors such as a misspelled field come back as "dictionary does not contain key".
  - `typst watch` on Windows can fail to write while Acrobat holds the PDF open. [A, widely reported; not checked here]
- Change:
  - The library offers `field(data, "rows")`, which panics with the field's path, the `api` and a pointer to the field reference.
  - The README names a viewer that reloads (a browser, SumatraPDF, Okular, Evince) or the Tinymist editor preview.
  - The starter's comments show the three commonest mistakes: `#` in markup, a missing `data:`, a comma in `.with(…)`.

**M10. The zip's name and README depend on the language, while its content shouldn't.**
- Person: HR person handing a project to a colleague with the other UI language; builder.
- What goes wrong: `vorlage.typ` in an English-UI zip is odd, and a file name that depends on the language breaks `plan.typ`'s import between people.
- Change:
  - Fixed English names for everything that code refers to (`plan.typ`, `template.typ` or `vorlage-{id}.typ` per H3, `restlos.typ`, `data.json`, `images/`).
  - Only the README name follows the language (`LIESMICH.txt` / `README.txt`).
  - The zip's own name follows `safeBase` of the heading field and the years, as for the `.ics`.

### Low

- **L1** Parent printing a wall sheet: the options "Jahresband" and "Monatskacheln" are app words. Add a short description per option ("Das ganze Jahr auf einer Seite", "Jeder Monat als Kalenderblatt").
- **L2** The sheet choice changes the controls below it. Keep the radio group first and the sheet's controls after it in the DOM. Never move focus when the choice changes, and give the group a description of what changes.
- **L3** The overview is never the preset for a first print, since it is no view. That's right, but an employee who opens "Drucken…" for the boss must change the choice. Order the options with the overview first, which the amendment already does.
- **L4** "Stand: {date}" is the print date. A boss may read it as a data date. "Stand" is the usual German word, so keep it; English "As of {date}".
- **L5** The signature lines:
  - "a line for the approval" without the word "genehmigt" needs a label. Propose "Datum, Unterschrift Führungskraft" (gender-neutral) / "Date, manager's signature".
  - The amendment drops Personalnr. and Abteilung. With the signatures on, an empty name prints "Name: ____".
- **L6** Fractions down to 1/32 ("1 3/32") are exact but foreign to bosses who count hours. The footnote can say that "1 Tag" is a full day of required work. Hours stay out.
- **L7** English UI on a German plan: the overview's heading follows the UI language, as for `.ics` titles. Say so in the reference.
- **L8** US Letter: the sheets are A4 only (the check's M8 point on Letter). The English README and the print hint could say "scale to fit on Letter".
- **L9** "Two sheets means printing twice": this is acceptable. Keep the last choice for the plan on screen, so a second print is two clicks.

## Texts

German informal "du", English sentence case; ICU; day amounts via `formatDays` with a separate count; dates via `Intl`. These replace the check's `print.sheetName`, `print.rows`, `typ.heading`, `typ.intro` and `typ.data`.

| Key | German | English |
| --- | --- | --- |
| print.sheetName | {sheet, select, band {Jahresband (A4 quer)} tiles {Monatskacheln (A4 hoch)} other {Urlaubsübersicht (A4 hoch)}} | {sheet, select, band {Year band (A4 landscape)} tiles {Month tiles (A4 portrait)} other {Leave overview (A4 portrait)}} |
| print.sheetHint | {sheet, select, band {Das ganze Jahr auf einer Seite, für die Wand.} tiles {Jeder Monat als kleines Kalenderblatt.} other {Eine Tabelle deiner Zeiträume mit Tagen und Rest, zum Beispiel für deine Führungskraft.}} | {sheet, select, band {The whole year on one page, for the wall.} tiles {Each month as a small calendar.} other {A table of your periods with days and what's left, for example for your manager.}} |
| print.overview.heading | Überschrift | Heading |
| print.overview.headingDefault | Urlaubsübersicht {years} | Leave overview {years} |
| print.overview.headingHint | Zum Beispiel „Urlaubsantrag {years}“, wenn du das Blatt einreichst. | For example “Leave request {years}” if you hand the sheet in. |
| print.overview.rows | Zeiträume auf dem Blatt | Periods on the sheet |
| print.overview.rowLabel | {from}–{to}: {count, plural, one {{days} Tag} other {{days} Tage}}, {kind, select, mandatory {Pflichturlaub} other {Urlaub}}{hasNote, select, yes {, {note}} other {}} | {from}–{to}: {count, plural, one {{days} day} other {{days} days}}, {kind, select, mandatory {mandatory leave} other {leave}}{hasNote, select, yes {, {note}} other {}} |
| print.overview.rowCount | {chosen} von {total} Zeiträumen | {chosen} of {total} periods |
| print.overview.all | Alle | All |
| print.overview.none | Keine | None |
| print.noRows | Wähle mindestens einen Zeitraum. | Choose at least one period. |
| print.overview.signatures | Zeilen für Unterschriften | Lines for signatures |
| print.overview.signaturesHint | Für Vertretung, deine Unterschrift und die deiner Führungskraft. | For your substitute, your signature and your manager's. |
| sheet.overview.stand | Stand: {date} | As of {date} |
| sheet.overview.col.from / .to / .days / .kind / .note / .left | Von / Bis / Tage / Art / Hinweis / Übrig | From / To / Days / Kind / Note / Left |
| sheet.overview.kind | {kind, select, mandatory {Pflichturlaub} other {Urlaub}} | {kind, select, mandatory {Mandatory leave} other {Leave}} |
| sheet.overview.note | {where, select, morning {{date}: {share} vormittags} afternoon {{date}: {share} nachmittags} start {{date}: {share} ab Tagesbeginn} end {{date}: {share} bis Tagesende} other {{date}: {share} (Tagesmitte)}} | {where, select, morning {{date}: {share} morning} afternoon {{date}: {share} afternoon} start {{date}: {share} from the start of the day} end {{date}: {share} until the end of the day} other {{date}: {share} (middle of the day)}} |
| sheet.overview.gap | nicht aufgeführt | not listed |
| sheet.overview.sum | {mixed, select, yes {Summe: {sum} (Urlaub {own}, Pflichturlaub {mandatory})} other {Summe: {sum}}} | {mixed, select, yes {Total: {sum} (leave {own}, mandatory leave {mandatory})} other {Total: {sum}}} |
| sheet.overview.allowance | Kontingent {allowance} · Geplant {planned} · {over, select, yes {{rest} über dem Kontingent} other {Übrig {rest}}} (laut eigener Planung) | Allowance {allowance} · Planned {planned} · {over, select, yes {{rest} over the allowance} other {Left {rest}}} (as planned by me) |
| sheet.overview.footnote | Gezählt werden nur Tage mit Soll: Wochenenden, Feiertage und freie Tage kosten nichts. „Übrig“ zieht allen Urlaub bis zum Ende der Zeile ab, auch nicht aufgeführten. | Only days with required work count: weekends, public holidays and days off cost nothing. “Left” subtracts all leave up to the end of the row, including leave not listed. |
| sheet.overview.substitute | Vertretung | Substitute |
| sheet.overview.signSelf | Datum, Unterschrift | Date, signature |
| sheet.overview.signManager | Datum, Unterschrift Führungskraft | Date, manager's signature |
| typ.heading | Mit Typst als PDF | As a PDF with Typst |
| typ.intro | Typst ist ein freies Satzprogramm. Du brauchst es nur für eigene Vorlagen, zum Beispiel das Formular deiner Firma. Für ein PDF der Blätter oben reicht „Drucken…“ und dort „Als PDF sichern“. | Typst is a free typesetting program. You only need it for templates of your own, such as your employer's form. For a PDF of the sheets above, “Print…” and “Save as PDF” is enough. |
| typ.template | Vorlage | Template |
| typ.templateBuiltIn | Eingebaut: {sheet} | Built in: {sheet} |
| typ.templateSheet | Diese Vorlage nutzt die Daten des Blatts „{sheet}“. Es ist oben gewählt. | This template uses the data of the sheet “{sheet}”. It is chosen above. |
| typ.one | PDF mit Typst erstellen (eine .typ-Datei) | Make a PDF with Typst (one .typ file) |
| typ.oneHint | Eine einzige Datei. Lade sie auf typst.app hoch oder übersetze sie mit dem Programm Typst. {images, select, yes {Beim ersten Mal braucht Typst Internet, um ein Paket für die Bilder zu laden.} other {}} | A single file. Upload it to typst.app or turn it into a PDF with the Typst program. {images, select, yes {The first time, Typst needs the internet to fetch a package for the images.} other {}} |
| typ.oneSteps | So wird daraus ein PDF: 1. Auf typst.app anmelden, ein leeres Projekt anlegen und die Datei in die Dateiliste ziehen. 2. Die Datei mit dem Augen-Symbol als Hauptdatei wählen, dann rechts „PDF herunterladen“. Oder mit installiertem Typst: typst compile {file} | To get a PDF: 1. Sign in to typst.app, create an empty project and drag the file into the file list. 2. Make it the main file with the eye icon, then download the PDF. Or with Typst installed: typst compile {file} |
| typ.privacy | Auf typst.app lädst du deinen Urlaub zu einem anderen Dienst hoch. | On typst.app you upload your leave to another service. |
| typ.zip | Vorlage bearbeiten (Projekt als .zip) | Edit the template (project as .zip) |
| typ.zipHint | Für alle, die Vorlagen schreiben: Vorlage, Hilfsbibliothek, Daten und Bilder als einzelne Dateien. Entpacke jede Zip-Datei in einen neuen, leeren Ordner. | For template authors: the template, helper library, data and images as separate files. Unpack each zip into a new, empty folder. |
| typ.done | Heruntergeladen als {name}. | Downloaded as {name}. |
| typ.data | {sheet, select, overview {Die Datei enthält die gewählten Zeiträume, dein Kontingent und den Namen, den du eingibst.} other {Die Datei enthält deinen Urlaub im Zeitraum, {allowance, select, yes {dein Kontingent, } other {}}und die mitgedruckten Kalenderquellen mit ihren Namen.}} Notizen und Vertragsdaten sind nicht dabei. | {sheet, select, overview {The file contains the chosen periods, your allowance and the name you enter.} other {The file contains your leave in the period, {allowance, select, yes {your allowance, } other {}}and the printed calendar sources with their names.}} Notes and contract data are not included. |
| typ.check.sheet (in `restlos.typ`) | Diese Vorlage braucht das Blatt „{sheet}“. Wähle es in restlos unter „Drucken…“ und exportiere neu. | This template needs the sheet “{sheet}”. Choose it in restlos under “Print…” and export again. |
| typ.check.field (in `restlos.typ`) | Die Daten haben kein Feld „{path}“. Diese Vorlage braucht Daten-Version {api} oder neuer. | The data has no field “{path}”. This template needs data version {api} or later. |
| typ.portability | Die Vorlage liest selbst Dateien ({calls}). In der einzelnen .typ-Datei gibt es die nicht. Nimm die Funktionen von restlos.typ. | The template reads files itself ({calls}). They don't exist in the single .typ file. Use the functions of restlos.typ. |
| typ.addImages | Bilder hinzufügen… | Add images… |
| README / LIESMICH, first lines | 1. Entpacke diese Datei in einen neuen, leeren Ordner. Eine Vorlage kann alle Dateien in ihrem Ordner lesen. 2. Typst installieren (typst.app/open-source) und im Ordner: typst watch plan.typ. 3. plan.pdf in einem Betrachter öffnen, der neu lädt (zum Beispiel im Browser). 4. Ändere template.typ an den Stellen mit „HIER ÄNDERN“. Neue Daten: in restlos „Projekt (.zip)“ in einen neuen Ordner entpacken und nur data.json herüberkopieren. typst.app nimmt keine Zip-Datei: lade die entpackten Dateien hoch und wähle plan.typ als Hauptdatei. | 1. Unpack this file into a new, empty folder. A template can read every file in its folder. 2. Install Typst (typst.app/open-source) and run in the folder: typst watch plan.typ. 3. Open plan.pdf in a viewer that reloads (a browser, for example). 4. Change template.typ where it says “CHANGE HERE”. New data: unpack restlos's “Project (.zip)” into a new folder and copy only data.json across. typst.app can't take a zip: upload the unpacked files and make plan.typ the main file. |

The typst.app steps rest on a forum answer about the eye icon [W]; the manual-check issue should confirm them. The URL `typst.app/open-source` is a guess for the install page; the builder should check it or name GitHub's release page.

## Builder questions

1. **The template choice:** where it sits (call 24 gives none), its preset, and how an own template says which sheet's data and switches it uses (H1).
2. **The data interface per sheet:** the fields of `api` 1 for each sheet. The overview needs rows (from, to, days, kind, partial notes with date, share and place, left), the sum per kind, allowance, planned, rest, an over flag, heading, name, date, years, signatures on or off, and the language. The band and tiles need days with shares, kinds, holidays, sources and switches. Is it one union, or minimal per sheet as call 16 says? Do own templates get more (the check's M5 says the visible sources with names)?
3. **Amounts in the data:** are they formatted strings, units (480 per day), fraction strings like the file format (`"9/2"`), or both? The library's formatters need one, and `t()` and plurals in Typst need a number too.
4. **Language:** do texts in the data come pre-translated, does `t("key")` hold both catalogs in `restlos.typ`, or is it the app's catalog subset in the data? Is `language` a field?
5. **Dates:** ISO strings or day numbers, and does the library format weekday and month names for both languages itself?
6. **Overview rows:**
   - How are mandatory rows joined (across days without required work, as own leave)?
   - What happens on a day with both own and mandatory leave: one row of each, or does the day end the own row (call 15 says a day of mandatory leave ends it)?
   - What do "Von" and "Bis" show when a row starts or ends on a partial day?
7. **"The period's rows":** what happens to own leave outside the period, which costs nothing, and to a row that reaches over the period's edge?
8. **Übrig:** does it count by day, or by row end for rows that overlap in time (own and mandatory on the same days)? Is there a gap row for the left-out rows (M1)? How is a negative value written?
9. **The allowance block:** "Resturlaub, if the plan has it" has no field to come from (M2). Drop it?
10. **The sum:** per kind or one number (M3)?
11. **Signature lines:** the exact labels, and whether Name, Personalnr. and Abteilung come back as blank lines when the switch is on.
12. **The overview's choices** (rows, name, signatures): are they kept for the plan on screen like call 11's choices, and reset when the plan changes? What is the row preset when the plan changes while the dialog is open?
13. **The single file's order:** call 25 lists header, library, template, data, but not the `#show: sheet.with(data: data, …)` line, which must follow the data. Who writes it, with which arguments, and is it the same `plan.typ` text as in the zip?
14. **The template's import line:**
    - The template's own `#import "restlos.typ": *` must be dropped in the single file. What exact form is required, and what happens to a variant?
    - How are name clashes between library and template prevented (H4)?
15. **The library with and without `based`:** in the single file, `based` is imported "only when the file holds an image". So is the library text different in each output, or does the writer add the import and a function? How does `restlos-image(data, key)` know whether it reads a file (zip) or decodes Base64 (single file)? A field in the data such as `images.{key}.base64` against `images.{key}.path`?
16. **The image API in the zip:** `image()` paths resolve relative to the calling file. If the library in `restlos.typ` calls `image("images/x.png")`, does that resolve from `restlos.typ`'s folder? It is the same folder in the zip; is the layout fixed so?
17. **The header comment** (call 25.1, call 29 "on load"):
    - its exact syntax, fields (`api`, `typst`, `name`, `sheet`?) and how the app parses it;
    - how a template name or the title is sanitised in a `//` comment (the check's M4 allowed `[\p{L}\p{Nd} ._-]`, but call 25 promises an ASCII-only data block, not an ASCII-only file);
    - whether the header is written by the app or by the author.
18. **Call 20 against the raw block:** do call 20's rules (well-formed, no control or bidi characters, 100 code points) apply to every text in the data, or only to plan texts? What about images' names and the name field? The JSON writer's `\uXXXX`: is it UTF-16 surrogate pairs for astral code points? `JSON.stringify` and then a pass that escapes, or a writer of its own? Is the check "only 0x20–0x7E, no backtick" run over the JSON text, the whole file, or both? Is a newline (0x0A, for readability) allowed in the block?
19. **The raw block's edges:** the language tag `json` followed by a newline. Does Typst trim or dedent the content, and is the measured form exactly ```` ```json\n…\n``` ````? Test vectors should pin it.
20. **The size limits of the output:** a template of 512 KB plus 2 MB of images is about 2.7 MB of Base64, plus the data. Is there a limit for the single file and the zip? Call 24's text: is the network sentence shown only with images?
21. **The zip names** (H3, M10):
    - `vorlage.typ` in both languages, or `template.typ`, or per template id?
    - Is the zip's file name made from the heading, the template name or the title of call 5?
    - Does an English zip hold `README.txt` and a German one `LIESMICH.txt`, and never both?
    - How are image file names mapped to ASCII, and what happens on a clash?
22. **The zip writer:** the fixed date's value, whether `images/` gets a directory entry, the version-needed and flags fields, and a test that the three unpackers open it (manual-check issue). Is it built in the worker or on the page?
23. **The starter:** is it the zip of call 26 for which sheet (the overview starter variant of call 23?), with which example data? Is the example data the example plan's? Is there one starter, or one per sheet?
24. **"Vorlage laden…":**
    - what input is accepted (one `.typ`, plus images in the same pick, a zip?);
    - where the name comes from;
    - how images are keyed;
    - what a second load of the same template does (a new id per call 17, so a duplicate row);
    - is there a replace?
25. **"Export" on the Vorlagen page:** does it write the stored template as a `.typ`, a project zip, or no longer exist (the check's "Als .typ exportieren")?
26. **`check(data, needs: (…))`:** what does `needs` name (field paths, a sheet, an `api`), and in which language does it panic (the data's language field)?
27. **Typst 0.14 as the minimum:** the header and the reference say `>=0.14`; `file-format.md`'s example says `">=0.13"`. Is that example changed in plan 6, and are loaded templates with `>=0.13` accepted?
28. **The compile check:** every built-in template × 2 languages × 2 outputs. With `based` needed for images, how does `npm run check` compile a single file with an image offline (a vendored package path through `--package-path`)? Or are built-in templates guaranteed image-free and only the fuzz test covers `based`?
29. **The live line and focus after each Typst button**, as for `.ics` (call 11): does the dialog stay open, and does focus stay on the pressed button?
30. **Is the overview's browser sheet the same layout as its Typst template**, or only similar? Who owns the breakpoints and the repeated table header (the CSS `thead` repeats in print; Typst `table.header`)?

30 questions.

## What works

- **One sheet with a preset from the view and the last print**, with Ctrl+P untouched: it answers concern 1 without a busier dialog, and printing twice for two sheets is honest.
- **A neutral overview instead of a request:** it is backed by the forms' common core and fits beside any process. Leaving out "beantragt" and "genehmigt" avoids claiming the employer's role. The signature lines are off by default.
- **Mandatory leave as rows of its own,** with "Art" in text, never in colour alone, and the footnote on what counts: the boss sees Betriebsruhe as what it is.
- **Fractions through the one formatter** down to 1/32, with no "only ½" assumption, as the hard rule demands.
- **The rule-set route for employer forms:** one author per employer, not every employee, turns concern 5 into a task for one person.
- **The single-file JSON writer** (everything outside 0x20–0x7E and every backtick as `\uXXXX`, plus a check before writing that fails closed) is a small, testable boundary. The measured round trip of hostile names is convincing. Writing the `based` import only when needed keeps image-free files offline.
- **The zip** with ASCII names, store-only and no package: a folder of its own limits what a template reads, and the README says so.
- **The library design** (whole blocks, `t()`, formatters, `check()`, `debug-grid()`), with built-in templates written only with it, and a starter that runs under `typst watch` without the app: this is the right shape for authors who aren't programmers.
- **Typst 0.14 as the floor,** for stated reasons (0.15's removals, PDF pages as images).
- **The Pro layout using the zip's paths,** so one template serves both: no third template form later.
