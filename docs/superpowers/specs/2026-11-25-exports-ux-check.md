<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX check: exports

Markers: [V] verified here (Typst 0.14.2 run, code or spec read), [W] read on the web, [A] assumption or judgement.

## Main decision in one paragraph

Two commands by purpose in the File and More menus: "Als Kalenderdatei exportieren…" (.ics) and "Drucken…" (three sheets, with the `.typ` file as a secondary action). No "Exportieren…" hub. A leave event is built from the **charged spans** (`DayLeave.charged`), not from `take` and `part`: what "Urlaub aus anderem Plan" stores today, so the round trip is exact by construction. No contract data anywhere in version 1. No new package.

## Where the spec or issues are wrong or contradict themselves

1. **TAKE/PART can't carry leave back exactly** [V]. An `otherPlan` entry is a span (`from`, `to`, `kind`) of *charged* time, and it may lie in the middle. Own full day with mandatory ¼ at each end charges own [¼, ¾]. A Friday of ¾ (free at the end) with ½ leave at the end charges [½, ¾]. Neither is a `take` with a `part`. Leave events need `X-RESTLOS-SPAN`; TAKE/PART/TYPE stay right for exported *sources*.
2. **"Proportional on morning then afternoon" contradicts "half days at the half's times"** [V]. With 08–13 and 13:30–16:30, ½ is the morning (to 13:00), but 0.6 laid proportionally over 480 min ends at 12:48, before the smaller share. Fix: map each half of the day separately: positions 0–240 onto the morning block, 240–480 onto the afternoon block, linear in each, rounded to whole minutes. With the default times every example in the spec keeps its value (¾ = 08:00–14:30).
3. **UTC without TZID contradicts RRULE for timed repeats** [V]. A UTC series shifts by an hour at the clock change. Fix: only all-day repeats become `RRULE`; timed ones are written as dates.
4. **`plan` (id, name, revision) is required for an `otherPlan` source** [V], and the spec's .ics carries none of it. Without the id, `selfImport` can't be detected: importing one's own export into the same plan makes mandatory leave free and puts a problem on every own day. Write plan id and revision at `VCALENDAR` level.
5. **`UID` from "the source or rule it comes from (by id)"** is impossible for leave without an engine change and unnecessary [V]: charged spans of several rules are merged and carry no id; (date, from, to, kind) is already unique in a plan.
6. **"An event never changes under its UID"** and "the title is not hashed … follows the UI language" contradict each other. Decide: title and language are presentation and not hashed; renaming never duplicates. State the exception.
7. **Typst lower bound "0.13 because of `pdf.embed`"**: not used in version 1; 0.14 renamed it to `pdf.attach` [V: deprecation warning], alias "until 0.15" [W]. Keep 0.13 for another reason: `json(bytes)`/`image(bytes)` without `.decode` [A for 0.13; V on 0.14.2].
8. Issue 0009: "a PNG or JPEG needs a file next to it" is wrong. `image(bytes, format: "png")` works with bytes decoded in the file [V].
9. Spec, "Starter pack … example data file" and "Export current plan as data": unnecessary as separate files if the exported `.typ` is itself the editable unit (Q13/14).
10. Spec, "Calendar sources" table says a source "can also be an .ics file" but not which. Only restlos's own export qualifies.
11. "Every event also carries its share in the title" for full days: "Urlaub (1)" is noise. Only partial ones do.

## Q1–Q20

- **Q1** Two commands (above), after "Speichern unter", before "Datei schließen". Ctrl+P is **not** taken over. `beforeprint` mounts the sheet that matches the view (Spalten → year band, Kacheln → month tiles), so Ctrl+P and the browser menu print something sensible. Reason: Firefox users can block overrides, the browser menu never reaches the app, and no page key is lost. A modal dialog is left out of the paper. On the start screen nothing is special.
- **Q2** Not on the device. The last choices live as long as the page with this plan; a new plan resets them. Only the half-day times are device settings, as decided.
- **Q3** Own and mandatory leave, always both, no switch (leaving mandatory out would charge it twice next year). Only days in the period with cost > 0. Another plan's leave never. Holidays: checkbox, off (the list reveals the place of work). Sources: never in the plan's file; each has its own export. One file.
- **Q4** One event per charged span. Title = the user's text, plus "(½, vormittags)" only when the span is not the day's whole work. Own and mandatory get the **same** title: how the employer classifies it is nobody else's business; `X-RESTLOS-SPAN` keeps the difference. Adjacent spans of two kinds are two events.
- **Q5** Checkbox "Zusammenhängende Tage als ein Termin", off. A run = consecutive days that are all wholly free, from the first to the last *all-day* leave day: weekends and holidays inside are covered, those at the edges aren't. Days with a partial event stay their own timed event. The event carries one `X-RESTLOS-SPAN` per charged span, so it reads back exactly. With "Uhrzeiten" on, stretches are off and disabled with a hint.
- **Q6** One event over the break (08:00–14:30); the mapping of point 2.
- **Q7** A single charged span that equals the day's whole work is "the day": all-day, title without share. So 1 day of leave on a 4-hour Friday, and ½ on a half 24 December, are all-day: the person is away all day. With "Uhrzeiten", it gets the times of the charged span (Friday ½ → 08:00–12:00), not 08:00–16:30.
- **Q8** Before: one sentence with number, first and last day, and one sample line; a line for days that aren't in the file; the hint on importing. No list. After: the dialog stays open, the live line says the file name (as the settings export does). The WebCrypto line shows only then. These texts are the page's own; the help only deepens them.
- **Q9** Titles: a text field "Titel der Termine", preset "Urlaub"/"Leave" in the UI language. It solves language, privacy ("Abwesend") and team calendars (HR feeds write the person's name [W]; a bare "Urlaub" in a team calendar says nothing). Not stored. `X-WR-CALNAME` = "{title} {years}"; the contract name appears neither there nor in the **file name** (`Urlaub_2027.ics`).
- **Q10** "Urlaub aus anderem Plan…" accepts `.urlaub.json` and `.ics`. Own export: same page as for a plan. Any other .ics: refusal that names "Aus iCal-Datei…". "Aus iCal-Datei…" with an own export: the normal page plus a notice; nothing is preselected (a partner's export belongs there with "Nur anzeigen").
- **Q11** Yes, good enough. Explicit `size: 297mm 210mm`/`210mm 297mm` in one injected `@page` rule for the chosen sheet, not named pages: `page` needs Firefox 110, `@page size` Firefox 95/Chrome 15/Safari 18.2, the keyword `landscape` is listed as unsupported in Safari [W, BCD]. All marks are text, borders and SVG fills, never only backgrounds. MDN: user settings outrank `print-color-adjust` [W]; set `exact` anyway.
- **Q12** From/to = first and last *leave* day (not the stretch's weekends), own leave days, part notes; checkboxes choose the rows. Name, Personalnummer, Abteilung, Vertretung as blank lines; name may be typed (kept only in the open dialog). Two decision boxes, two signature lines. Common fields in German forms: name, personnel no./department, period, days, remaining leave, deputy, both signatures [W].
- **Q13** One standalone file; under a closed `<details>` "Als Typst-Datei" in "Drucken…", so it can't be mistaken for the PDF way. The text says that printing to PDF is the normal way. typst.app mentioned in the help only, with "uploads your plan to another service". Fonts: `("Noto Sans", "Libertinus Serif")`-style list ending in a CLI-embedded font (Libertinus Serif, New Computer Modern, DejaVu Sans Mono [V]). No embedded font in version 1: system-ui for the browser, so the "one OFL font" of the spec waits for Pro.
- **Q14** A page "Vorlagen" inside the `.typ` details: load, export, remove. Load and remove are plan edits with undo. `api` higher than the app's: kept, not exportable, reason shown. Typst version: `#assert(sys.version >= …)` in the file; the app only parses the lower bound. Danger is real (problem H3): a warning on every foreign template.
- **Q15** SVG as a string; PNG/JPEG as Base64 decoded by a 10-line function in the file. Measured [V]: 173 kB 1.2 s, 1 MB 4.8 s to compile in all; a byte array compiles in 0.8 s for 1 MB but makes a 3.7 MB text. Emit the decoder only when an image exists. An invalid image drops only the image, with a warning in the report; the template then shows a box with its name.
- **Q16** Exportable and printable, title preset "Urlaub (Beispiel)". The .ics of the example isn't accepted as own plan elsewhere any differently.
- **Q17** Not in version 1. Nothing in the three sheets is contract data, so "only on explicit request" holds trivially; the contract part is already in the roadmap's version 2 ("optionally the contract part as a PDF attachment"). Say so in the reference.
- **Q18** `color-scheme: light` on the print root gives Standard's light values through `light-dark()`. No second palette until other schemes exist. Text black, borders at least 0.25 mm grey 40 %.
- **Q19** Below; phones: `window.print()` is feature-detected (button absent otherwise). Don't unmount on `afterprint`: iOS may fire it early [A]; the hidden print root stays until the next print, plan or screen change.
- **Q20** Plans below. Must: 1–5. Can wait after version 1 without breaking the promise: typed contract part, PDF font, remembered export settings, "Update source" for .ics (belongs to the sources issue), times by hand per day. The roadmap's "three templates" needs all three in both forms; the starter pack is one of them.

## Further problems

High
- **H1 Request sheet from stretches misleads the employer.** Engine stretches start at weekends and "ab Mittag" of free time; a request "Sat–Sun, 9 days off" isn't what is asked for. Use the rows of Q12; mandatory leave is listed apart and not requested.
- **H2 Names leak outside the content.** `document.title` ("• Firma X 2027.rev7.urlaub.json – restlos") is the PDF's suggested name and the page header; the footer prints `file:///home/<user>/…`. Set the title to the sheet's title on `beforeprint`, restore on `afterprint`. The footer is the browser's: a visible hint to turn headers and footers off. `@page` margin 0 isn't a reliable remedy.
- **H3 A foreign Typst template can read files next to it.** [V] `read("plan.json")` in the same folder compiled without a question and can be printed in white 0.1 pt text in a PDF handed to the employer; files above the folder are refused [V]. `@preview` imports download from the net [A]. So: "only text in version 1" is not harmless. Warn; advise an empty folder. No scan for `read(`: easily bypassed, false comfort.
- **H4 Self-import and wrong person** through .ics (point 4). Plan id check as for JSON; the intro sentence that says "deinen eigenen" stays on the page.
- **H5 Own exports with days changed in a calendar app.** If an event's date differs by more than one day from its span date (one day covers time zones), if it has an RRULE or RDATE, or the span is malformed or repeated, it isn't taken and is counted in a notice. Duplicated imports (same event twice) count once, by span. Overlapping spans of one date: a free-time union, harmless.

Medium
- **M1 Planned looks approved.** HR feeds contain approved leave only [W]. The title field makes "Urlaub geplant" possible; the hint names it.
- **M2 Re-import.** Keep workflow 1 (a calendar of its own, deleted and created again). Google documents a 1 MB limit and import on a computer only [W]; say when the file is over 1 MB. New Outlook has no import undo [W, community]. Outlook opens a file with `X-WR-CALNAME` as a new calendar folder [W, MS-STANOICAL: only METHOD REQUEST/REPLY/CANCEL or a lone event without the name make it an item], so always write `X-WR-CALNAME` and `METHOD:PUBLISH`; one classic-Outlook double click then gives a separate calendar.
- **M3 Hostile text** (title field, plan texts, source and holiday names): strip `\p{Cc}` and `\p{Bidi_Control}`, collapse line breaks to spaces, cut to 100 code points, then escape `\ ; ,`, then fold. A title that starts with `= + - @` is harmless in .ics but not in a later CSV; don't alter it. Never build lines without the escape function.
- **M4 JSON in `.typ`:** `JSON.stringify`, non-ASCII to `\uXXXX`, then `\`→`\\` and `"`→`\"` inside `json(bytes("…"))`. Pure ASCII, one line, no bidi control or `#` can act [V for quotes, `#`, `$`, backticks, U+202E]. Template names only in a comment, sanitised to `[\p{L}\p{Nd} ._-]`.
- **M5 Too much data in the file.** A `.typ` carries its whole JSON even if the sheet doesn't show it. The request sheet gets only rows, totals and labels; no sources, no notes, no overrides, no contract name, no plan id ever. Own templates get visible sources with names (said in the dialog).
- **M6 Source export leaks:** entry names ("Arzt", "Kita Abholung"). The preview states the count and "mit den Namen der Termine". Types `needed`/`info` are written without OOF and TRANSPARENT; `mandatory` OPAQUE.
- **M7 Days that silently miss:** leave outside the period, on free days, on time without work. One line with the count.
- **M8 Firefox/Chromium hide the orientation control when `@page size` is set** [W, bug reports]. Fine for A4; US Letter users scale.
- **M9 `download()` writes `application/json`** [V, `src/ui/files/writing.ts`]: needs a type argument (`text/calendar`, `text/plain`).
- **M10 A second export after edits** duplicates changed days in apps that update by UID. Accepted; one hint sentence.
- **M11 Half-day times changed between exports** change every timed event's UID, so all come twice. The hint covers it.
- **M12 iCal limits:** `otherPlan` sources hold 2000 spans; a 36-month plan fits. Reader limits stay.

Low
- **L1** Event names of a 1/480 span: length at least 1 minute. **L2** DST gap: `utcFromWall` moves after the gap [V, reference]; end is computed from the wall clock too, then forced after the start. **L3** `DTSTAMP` is the export's clock, passed in, not read in the engine. **L4** File names through `safeBase`. **L5** Issue 0080 (another person's plan as a show-only source) is served by the partner's .ics; leave it open. **L6** English UI, German plan: titles follow the UI; rule texts and holiday names use `textFor`; a region's dates never change. **L7** "Fr" weekday letters on paper follow the UI language. **L8** Forced colours and dark mode don't reach paper (`color-scheme: light`, `forced-color-adjust: none` on the print root).

## What comes out per kind of leave (default times 08–12, 12:30–16:30)

All-day = `DTSTART;VALUE=DATE`, exclusive `DTEND`. Local times shown; written in UTC. "Back" = entry of the `otherPlan` source.

| Day | Charged | Event | Title | Back |
| --- | --- | --- | --- | --- |
| full day, work 1 | 0–1 leave | all-day (Uhrzeiten: 08:00–16:30) | Urlaub | 0–1 leave |
| ½ start / end | 0–½ / ½–1 | 08:00–12:00 / 12:30–16:30 | Urlaub (½, vormittags / nachmittags) | same |
| ¼ start / end | 0–¼ / ¾–1 | 08:00–10:00 / 14:30–16:30 | Urlaub (¼, vormittags / nachmittags) | same |
| ¾ start / end | 0–¾ / ¼–1 | 08:00–14:30 / 10:00–16:30 | Urlaub (¾, ab Tagesbeginn / bis Tagesende) | same |
| 3/32 start | 0–3/32 | 08:00–08:45 | Urlaub (3/32, vormittags) | same |
| ½ start own + ½ end mandatory | 0–½ leave, ½–1 mandatory | two timed events | Urlaub (½, vormittags), Urlaub (½, nachmittags) | two entries |
| mandatory full | 0–1 mandatory | all-day | Urlaub | 0–1 mandatory |
| own full + mandatory ¼ at both ends | mandatory, ¼–¾ leave, mandatory | 08–10, 10:00–14:30, 14:30–16:30 | Urlaub (¼, vormittags), Urlaub (½), Urlaub (¼, nachmittags) | three entries |
| Friday work ½ (free end), full leave | 0–½ | all-day (Uhrzeiten: 08:00–12:00) | Urlaub | 0–½ leave |
| Friday work ¾, ½ end | ½–¾ | 12:30–14:30 | Urlaub (¼, nachmittags) | ½–¾ |
| 24 Dec work ½ morning, ½ end | none | none, counted in "fehlen" | – | – |
| leave on weekend, holiday, outside period | none | none, counted | – | – |
| another plan's leave (½) + own ½ end | ½–1 leave | 12:30–16:30 | Urlaub (½, nachmittags) | ½–1 (the other plan's half isn't repeated) |
| stretch Mon–Fri + Mon–Wed (option) | 8 × 0–1 | one all-day Mon to Wed, 10 days, 8 spans | Urlaub | 8 entries, weekend none |
| holiday (option) | – | all-day, TRANSPARENT | holiday's name | none |
| partly free holiday (option) | – | free part timed | name (½, nachmittags) | none |
| no leave, notes, needs, overrides | – | never | – | – |

Sources: all-day or timed by entry share and part with TAKE/PART/TYPE; a plain `fixed` match (not 29 February, except within the limit), `range` + `weekdays` as a weekly series per year: RRULE when all-day; everything else and every timed entry: dates for the chosen months (preset: the plan's period). `except` → `EXDATE`. Reading back in "Aus iCal-Datei…": extent select gets a fourth value "Wie exportiert ({share})" when the group's events carry TAKE/PART; the meaning stays unselected. An `otherPlan` source isn't exported (its plan is), the button is absent with a hint.

Format sketch (per event: `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `TRANSP`, OOF, spans):
```
X-RESTLOS-PLAN:<plan id>            VCALENDAR level
X-RESTLOS-REVISION:<n>              VCALENDAR level; last saved revision
X-RESTLOS-SPAN:2027-12-24 0 1/2 leave      one line per span
```
`UID` = first 32 hex digits, 8-4-4-4-12, of SHA-256 over `JSON.stringify(["restlos-ics-1", planId, kind, DTSTART text, DTEND text, spans])`; holiday: `["…","holiday",ruleId,date,part]`; source: `["…","source",sourceId,DTSTART,DTEND,RRULE or null,EXDATE list,take,part]`, unique per file or written once. The revision of unsaved changes is the last saved one; replace compares by it (an unsaved later export looks equal, not older: no false warning).

## Dialogs: elements, focus, announcements

Both are `Dialog`s with scroll cue, title focused, opener = "Datei"/"Mehr" button (existing `fromMenu`); Escape and "Schließen" close; live line above the actions (polite `div`, `announced()`); errors `role="alert"` with focus. Columns stack below 32.5rem; nothing wider than 375 px.

**Kalenderdatei** (`ics`): intro → TextField title (Enter exports, not while composing) → fieldset "Ganze Tage" (checkbox times, checkbox stretches) → checkbox holidays → `HalfDayTimes` → Select zone (as import) → paragraph preview (not live; changes of the controls update it, described by the export button) → left-out line → note (how to import, changed days) → WebCrypto note if needed. Actions: Schließen, **Exportieren** (primary; disabled never; with invalid times or empty title: focus the field, error text). Nothing to export: preview says so, Export does nothing but focus that line (`tabindex=-1`).
After export: live line; focus stays on Exportieren; repeated press exports again.

**Drucken** (`print`): RadioGroup "Blatt" (3, preselected by view) → title field → checkboxes (weeks, align [only band], sources; presets from the app) → for the request: name field, checkbox list of rows in a group with "Alle"/"Keine" → hint (headers/footers, orientation) → `<details>` "Als Typst-Datei (.typ)": Select template, language follows UI (no control), button "Typst-Datei exportieren", "Vorlagen…" (page). Actions: Schließen, **Drucken…** (`print()` inside the click). After printing: focus stays on "Drucken…", no announcement (the browser's dialog spoke). Request with no row ticked: alert, focus on the group.
Print root: `<section class="print-root" aria-hidden="true" hidden-on-screen>` direct child of body; `@media print { body > :not(.print-root), dialog { display:none } }`, so the top layer can't cover paper.

**Vorlagen** page: heading focused; list of rows (name, Typst version, api state) with "Als .typ exportieren", "Entfernen" (confirmation like sources, focus on Abbrechen); "Vorlage laden…" (file input, multiple: one `.typ` and images), "Startvorlage herunterladen". Remove → focus next row, else load button. Escape goes back to "Vorlagen…". File checks: 512 KB, images per limits, `api` and version from the header comment.

Template file cycle: exported `.typ` = header comment `// restlos-template: api=1 typst=>=0.13`, then `// --- restlos data`, data and helper functions, `// --- restlos template`, the template. The user edits and runs `typst watch` on that one file; "Vorlage laden…" keeps what follows the marker. `restlos-image("logo.png")` uses the embedded bytes, else `read` beside the file.

## Texts (flat keys; ICU; every key in both catalogs)

| Key | German | English |
| --- | --- | --- |
| toolbar.exportIcs | Als Kalenderdatei exportieren… | Export as calendar file… |
| toolbar.print | Drucken… | Print… |
| ics.title | Als Kalenderdatei exportieren | Export as calendar file |
| ics.intro | Eine .ics-Datei mit deinem Urlaub für andere Kalender. Pflichturlaub ist dabei, Notizen und Vertragsdaten nicht. | An .ics file with your leave for other calendars. Mandatory leave is included, notes and contract data are not. |
| ics.eventTitle | Titel der Termine | Event title |
| ics.eventTitleHint | Wer den Kalender sieht, liest diesen Titel. Für einen Teamkalender zum Beispiel „Anna – Urlaub“, oder „Abwesend“. | Anyone who sees the calendar reads this title. For a team calendar, for example “Anna – leave”, or “Away”. |
| ics.eventTitleDefault | {example, select, yes {Urlaub (Beispiel)} other {Urlaub}} | {example, select, yes {Leave (example)} other {Leave}} |
| ics.eventTitleError | {reason, select, long {Der Titel darf höchstens {max} Zeichen haben.} other {Gib einen Titel ein.}} | {reason, select, long {The title can have at most {max} characters.} other {Enter a title.}} |
| ics.timed | Ganze Tage mit Uhrzeit statt ganztägig | Full days with times instead of all-day |
| ics.stretches | Zusammenhängende Tage als ein Termin | Consecutive days as one event |
| ics.stretchesHint | {timed, select, yes {Geht nur mit ganztägigen Terminen.} other {Wochenenden und Feiertage dazwischen sind mit dabei. Ändert sich ein Tag, ist es ein neuer Termin.}} | {timed, select, yes {Only for all-day events.} other {Weekends and holidays in between are included. If a day changes, it is a new event.}} |
| ics.holidays | Feiertage mit exportieren | Include public holidays |
| ics.holidaysHint | Daran lässt sich dein Arbeitsort ablesen. | They show where you work. |
| ics.halvesHint | Für halbe Tage und Teile. Gelten auch für den Import. | For half days and parts. Also used for imports. |
| ics.preview | {count, plural, =0 {Keine Urlaubstage zum Exportieren.} one {Ein Termin am {first}, zum Beispiel „{sample}“.} other {{number} Termine vom {first} bis {last}, zum Beispiel „{sample}“.}} | {count, plural, =0 {No leave days to export.} one {One event on {first}, for example “{sample}”.} other {{number} events from {first} to {last}, for example “{sample}”.}} |
| ics.leftOut | {count, plural, one {Ein Tag mit Urlaub, der nichts kostet, fehlt.} other {{number} Tage mit Urlaub, die nichts kosten, fehlen.}} | {count, plural, one {One day with leave that costs nothing is left out.} other {{number} days with leave that cost nothing are left out.}} |
| ics.note | Importiere in einen eigenen Kalender. Vor einem neuen Import: diesen Kalender löschen und neu anlegen. Sonst können Termine doppelt erscheinen oder gelöschte Tage stehen bleiben. | Import into a calendar of its own. Before importing again, delete that calendar and create it anew. Otherwise events may appear twice or deleted days may stay. |
| ics.plannedNote | Die Datei enthält auch Urlaub, der noch nicht genehmigt ist. | The file also contains leave that isn't approved yet. |
| ics.noHash | Dieser Browser bietet die Funktion nicht, mit der restlos feste Kennungen für Termine bildet. Dieser Export bekommt neue. Ist ein früherer Export noch im Kalender, erscheint jeder Termin doppelt: Lösche diesen Kalender vorher. | This browser lacks the function restlos uses to give events fixed IDs. This export gets new ones. If the calendar still holds an earlier export, every event appears twice: delete that calendar first. |
| ics.large | Die Datei ist größer als 1 MB. Google Kalender nimmt sie nicht an. | The file is larger than 1 MB. Google Calendar doesn't accept it. |
| ics.export | Exportieren | Export |
| ics.done | Heruntergeladen als {name}. | Downloaded as {name}. |
| ics.event | {where, select, morning {{title} ({share}, vormittags)} afternoon {{title} ({share}, nachmittags)} start {{title} ({share}, ab Tagesbeginn)} end {{title} ({share}, bis Tagesende)} middle {{title} ({share})} other {{title}}} | {where, select, morning {{title} ({share}, morning)} afternoon {{title} ({share}, afternoon)} start {{title} ({share}, from the start of the day)} end {{title} ({share}, until the end of the day)} middle {{title} ({share})} other {{title}}} |
| ics.calendarName | {title} {years} | {title} {years} |
| sources.export | Als .ics exportieren… | Export as .ics… |
| sources.export.preview | {count, plural, =0 {Keine Termine zum Exportieren.} one {Ein Termin, mit seinem Namen.} other {{number} Termine, mit ihren Namen.}} | {count, plural, =0 {No events to export.} one {One event, with its name.} other {{number} events, with their names.}} |
| sources.export.months | Wiederholungen, die der Kalender nicht kennt, und halbe Tage stehen als einzelne Termine für diese Monate. | Repeats a calendar can't express, and half days, become single events for these months. |
| sources.export.otherPlan | Exportiere diesen Urlaub aus dem Plan, der ihn zählt. | Export this leave from the plan that counts it. |
| sources.other.notOwnIcs | „{file}“ ist kein Urlaubsexport von restlos. Seine Termine kannst du mit „Aus iCal-Datei…“ hinzufügen. | “{file}” isn't a leave export from restlos. Add its events with “From an iCal file…”. |
| sources.other.changedIcs | {count, plural, one {Ein Termin wurde im Kalender verändert und fehlt.} other {{number} Termine wurden im Kalender verändert und fehlen.}} | {count, plural, one {One event was changed in a calendar and is left out.} other {{number} events were changed in a calendar and are left out.}} |
| sources.ics.ownExport | „{file}“ ist ein Urlaubsexport von restlos. Ist es dein eigener Urlaub aus einem anderen Plan, nimm „Urlaub aus anderem Plan…“. | “{file}” is a leave export from restlos. If it is your own leave from another plan, use “Leave from another plan…”. |
| sources.ics.exportedExtent | Wie exportiert ({share}) | As exported ({share}) |
| print.title | Drucken | Print |
| print.sheet | Blatt | Sheet |
| print.sheetName | {sheet, select, band {Jahresband (A4 quer)} tiles {Monatskacheln (A4 hoch)} other {Urlaubsantrag (A4 hoch)}} | {sheet, select, band {Year band (A4 landscape)} tiles {Month tiles (A4 portrait)} other {Leave request (A4 portrait)}} |
| print.heading | Überschrift | Heading |
| print.sources | Kalenderquellen mitdrucken | Print calendar sources |
| print.name | Dein Name (wird nicht gespeichert) | Your name (not stored) |
| print.rows | Beantragter Urlaub | Leave to request |
| print.noRows | Wähle mindestens einen Zeitraum. | Choose at least one period. |
| print.hint | Im Druckdialog: „Als PDF sichern“ gibt eine PDF-Datei. Schalte Kopf- und Fußzeilen aus, sonst steht dort der Dateipfad. | In the print dialog, “Save as PDF” gives a PDF file. Turn headers and footers off, or the file path is printed there. |
| print.submit | Drucken… | Print… |
| typ.heading | Als Typst-Datei (.typ) | As a Typst file (.typ) |
| typ.intro | Für eigene Vorlagen mit dem Programm Typst (ab Version {version}). Für eine PDF-Datei brauchst du das nicht, drucke einfach. | For templates of your own with the program Typst (version {version} or later). You don't need this for a PDF file, just print. |
| typ.foreign | Die Vorlage „{name}“ ist in deiner Datei gespeichert. Typst führt sie aus: Sie kann Dateien im selben Ordner lesen und in die PDF schreiben. Nutze nur Vorlagen, denen du vertraust, und einen leeren Ordner. | The template “{name}” is stored in your file. Typst runs it: it can read files in the same folder and write them into the PDF. Use only templates you trust, and an empty folder. |
| typ.data | Die Datei enthält deinen Urlaub, dein Kontingent und die angezeigten Kalenderquellen, auch wenn die Vorlage sie nicht zeigt. | The file contains your leave, your allowance and the visible calendar sources, even if the template doesn't show them. |
| typ.api | Diese Vorlage braucht eine neuere Version von restlos. | This template needs a newer version of restlos. |
| typ.images | {count, plural, one {Ein Bild fehlt, weil es ungültig ist: {names}.} other {{number} Bilder fehlen, weil sie ungültig sind: {names}.}} | {count, plural, one {One image is missing because it is invalid: {names}.} other {{number} images are missing because they are invalid: {names}.}} |
| typ.load | Vorlage laden… | Load template… |
| typ.starter | Startvorlage herunterladen | Download starter template |
| typ.refused | {reason, select, large {Die Vorlage ist größer als {max} KB.} images {Die Bilder sind zu groß.} count {Eine Datei hat höchstens {max} Vorlagen.} other {Das ist keine Vorlage von restlos. Beginne mit der Startvorlage.}} | {reason, select, large {The template is larger than {max} KB.} images {The images are too large.} count {A file has at most {max} templates.} other {This isn't a restlos template. Begin with the starter template.}} |

`{share}` is `formatDays`, `{years}` "2027" or "2027/28". Join characters live in the messages, names through `formatList`.

## Print layouts (10 mm page margin; sizes in mm; text at least 7 pt; request 10 pt)

Year band, 297 × 210, usable 277 × 190. Pages of 13 months, the rest on the next page.
```
Urlaub 2027            Kontingent 30 · geplant 28 · übrig 2     9
+--+-----+-----+-----+ … 13 columns of 20.6 ------+             6  head
|1 |Fr F |Mo U |Mo   |                            |  31 rows x 5.0, or
|2 |Sa . |Di U |Di ½U|   "U" leave, "½U" half     |  37 rows x 4.1 (aligned)
|  |     |     |     |   bold frame on leave      |
+--+-----+-----+-----+----------------------------+
U Urlaub  P Pflichturlaub  A anderer Plan  F Feiertag  . frei    10
9 + 6 + 155 + 10 + gaps 6 = 186, aligned 9 + 6 + 152 + 10 + 6 = 183
```
[V: 37 rows of 4.3 overflow to a second page in Typst with default block spacing, so 4.1 and tight spacing.]

Month tiles, 210 × 297, usable 190 × 277. 3 columns × 5 rows = 15 months per page.
```
Urlaub 2027            Kontingent 30 · geplant 28 · übrig 2     9
+-- Januar --------+  +-- Februar -------+  +-- März --------+  5
|KW Mo Di Mi Do Fr Sa So                                     |  4
|1              1F 2  3|   60 wide, 8 columns of 7.5          |  6 rows x 6.2 = 37
+------------------+                                  tile 46 + gap 3
legend                                                          10
9 + 5 × 49 + 10 + gaps 6 = 270
```

Request, 210 × 297.
```
Urlaubsantrag                                   Datum: ________
Name: ______________  Personalnr.: ______  Abteilung: ________
+------------+------------+--------+-------------------------+
| Erster Tag | Letzter Tag| Tage   | Hinweis                 |  8 per row, header repeats
| 10.05.2027 | 14.05.2027 | 4½     | 14.05. nur vormittags   |
+------------+------------+--------+-------------------------+
Summe dieses Antrags: 4½
Kontingent 30 · geplant gesamt 28 · übrig 2 (eigene Planung)
Pflichturlaub (nicht beantragt): 24.12., 27.–31.12. (4½)
Vertretung: __________________
____________________            Datum, Unterschrift
[ ] genehmigt  [ ] nicht genehmigt  Grund: __________________
____________________            Datum, Unterschrift Vorgesetzte
```
The signature block has `break-inside: avoid`; up to about 20 rows on one page. "nur vormittags" comes from the partial spans. "eigene Planung" prevents that it reads as the employer's figure.

Without background colours: letters (U, P, A, F), frames of 0.5 mm (leave), 0.5 mm double (mandatory), shares drawn as SVG fills (foreground, always printed), weekends by a dot and thinner grey text. Black-and-white keeps everything by letter; sources by line style and their number from the legend. Week numbers are a column, alignment is a row order; neither needs colour.

## Flows walked: findings

- Team calendar: needs a name in the title (Q9), all-day OK; planned vs approved (M1).
- Export after changes: M2, M10, M11; the note is always visible, not only in help.
- Classic Outlook: calendar folder by `X-WR-CALNAME` (M2); import wizard asks about duplicates [W].
- Halves, ¼, part-time week: rule Q7 and points 1–2. Mandatory + other plan: table rows, no double day.
- Kitchen wall: band fits; notes never printed; sources optional.
- Paper request: H1, H2. Never heard of Typst: the details stay closed.
- Template from a colleague's rule set with logo: H3; images embedded, so one file; name shown quoted and stripped.
- Phone: .ics downloads, the system offers to add; print only if `print` exists; dialogs stack. Not tested.
- Keyboard: both commands by menu only; every control native. Screen reader: live line, sheet is hidden from it; printing speaks in the browser's dialog.
- English UI on a German plan: L6. Hostile text: M3, M4.

## Plans (each ends mergeable)

1. **Engine events and .ics text.** `exportEvents(result)` (spans → all-day/timed/stretch), position→time mapping, text rules, escape, fold, request rows (own/mandatory sums), property test: unique UIDs, parse with `ical.js`, spans equal `importOtherPlan`'s entries for random plans; perf scenario. Page-side UID hash with fallback.
2. **Export dialog** for the plan; menu entries; `download` type; settings text of half-day times ("nächsten iCal-Import und -Export"); reference pages; e2e.
3. **Read back:** `.ics` in "Urlaub aus anderem Plan…", notices, replace, self-import; hint on "Aus iCal-Datei…"; issue 0006's test with plans 2027/2028.
4. **Sources export** (RRULE, dates, months, "Wie exportiert"). The group line for expanded repeats if trivial.
5. **Print:** sheets, dialog, `beforeprint`, title swap, request rows.
6. **Typst:** data interface (reference generated), three templates, exporter, images (issue 0009), Vorlagen page, starter template; CI compile in the dev shell.
Order: 1 → 2 → 3 (ics is worth most), 5 independent of 2–4, 6 last (needs 5's data shape). Wait: "Update source" for .ics (issue 0010's separate criterion), contract part, font, per-scheme print palette, real-file tests (issue 0085, manual checks of the Kalenderquellen dialog). If time is short, cut the Vorlagen page from 6 last: built-in templates alone already keep the roadmap sentence; own templates then stay open in issue 0009 (template images and the `.typ` export) and the roadmap's "starter pack" with the help.

Size: exporter code and texts about 40 kB, three Typst templates about 25 kB, print sheets about 20 kB [A]; 806 kB leave ample room. CSP: the injected `@page` is a style element, allowed by `style-src 'unsafe-inline'` [V]; SVG inline, no `data:` needed.

## Sources

MDN browser-compat-data (`@page`, `page`, `print-color-adjust`, `beforeprint`): github.com/mdn/browser-compat-data; developer.mozilla.org/docs/Web/CSS/color-adjust; developer.mozilla.org/docs/Web/API/Window/print. Google: support.google.com/calendar/answer/37118, answer/45654. Outlook: learn.microsoft.com … ms-stanoical 2637212b; support.microsoft.com "Delete duplicate calendar items"; community threads on new Outlook. Apple: support.apple.com/guide/calendar/icl1023. HR feeds: vacationtracker.io iCal page; workplace.hrpartner.io "Improving privacy on calendar feeds"; cintrapeople.freshdesk.com. Forms: haufe.de HI879727, uni-luebeck.de Uni-Urlaubsantrag, taxmaro.com. Orientation hidden: learn.liferay.com, bugzilla 1681214 and 851441 (search summaries only). Typst: forum.typst.app/t/1510 (fonts), typst.app changelog 0.14.0, 0.15.0 (search summaries only).

## Not checked

No browser was run: print in any browser, `@page size` in Firefox ESR, Safari's treatment of lengths, `print-color-adjust` against "Print backgrounds", `window.print()` in Firefox for Android and on iOS (also as a home-screen app), `afterprint` timing, whether mounting in `beforeprint` reaches Firefox's preview. No calendar app: Google and Apple duplicate handling, new Outlook by UID, whether Google, Outlook or Nextcloud keep X- properties (if dropped, the file is refused as "not own", no silent loss), phone imports. Apple's and Thunderbird's behaviour is from issue 0010's research or undocumented. Typst 0.13 and 0.15 not run (only 0.14.2); typst.app not tried. JPEG and real SVG logos in Typst not tried. Axe, Orca, 375 px and the 200 % text case not run. The size figures are estimates. docs/user doesn't exist yet.

## Appendix: the draft that was checked

Sources: `docs/SPEC.md` ("Output: .ics and PDF", "Own templates: workflow and help", "Multiple calendar sources (iCal)", "Finer granularity", "Sharing and validation", "Architecture, technology and tests", "Threats and countermeasures", "Colors": print palette, "Operation": align by weekday and calendar weeks in the print templates), issues 0010 (iCal import and export of calendar sources; the maintainer's decisions on times, `UID`, workflows) and 0009 (template images and the `.typ` export), `docs/dev/en/explanation/pdf-with-typst.md`, `roadmap.md` ("Exports: .ics, a `.typ` file for the PDF and a browser print view, with three templates").

### What version 1 needs

1. **.ics of the plan's leave:** own and mandatory leave; optionally holidays; one event per leave day (default) or stretches; full days all-day (default) or at the full day's times; half days and other shares as timed events from the half-day times (device setting, shown and changeable); time zone of the browser, changeable, not stored; titles in the UI language with share and part; `X-RESTLOS-TAKE/PART/TYPE`; `UID` as a hash through WebCrypto with the fallback; no contract data.
2. **.ics of one calendar source.**
3. **Reading its own export back** exactly, and an `.ics` as a source "Leave from another plan".
4. **Browser print** (`@media print`): year band A4 landscape, month tiles A4 portrait, request list with stretches, cost, remaining days and signature fields. Own light print palette, the app's switches for alignment and calendar weeks.
5. **`.typ` export:** the same three as Typst templates (MIT-0, bilingual), one standalone file the user compiles; own templates from the plan file or rule set too; template images (issue 0009).
6. **Own templates:** load, list, remove, export one; the starter pack and "Export current plan as data"; the data interface (its reference page; the help page comes with the help package).
7. **Contract data:** in the PDF only on explicit request, only the contract part without plan and notes.

### Flow

```mermaid
flowchart TD
  M["Main screen: Datei"] --> E["Exportieren…"]
  E --> K{"What?"}
  K -->|"Kalenderdatei (.ics)"| I["Page: what goes in, how, times, zone; preview: n events, first/last"]
  I -->|"Exportieren"| ID["Worker builds; hash; download"]
  ID --> S["Status: exported as …; the dialog closes"]
  K -->|"Drucken"| P["Page: which of the three, orientation, switches"]
  P -->|"Drucken…"| PR["Print view mounted; window.print(); back to the plan"]
  K -->|"Typst-Datei (.typ)"| T["Page: template (built in or own), language, switches, contract part"]
  T -->|"Exportieren"| TD["Download .typ (and images)"]
  SRC["Kalenderquellen: row"] -->|"Als .ics exportieren…"| SI["Page: repeats as RRULE, months for what can't; times; zone"]
  SI --> ID
  SRC2["Kalenderquellen: Hinzufügen"] -->|"Urlaub aus anderem Plan: .ics"| RB["Own export recognised; preview: period, days"] --> ADD["Source otherPlan"]
  TPL["Datei / Planeinstellungen: Vorlagen…"] --> TL["Own templates: load, export, remove; starter pack; data"]
```

### Open questions

- Q1: Where are the exports: one "Exportieren…" with a first page, three commands in the Datei menu, or a split by purpose ("Drucken…" as its own, also Ctrl+P)? What does Ctrl+P do: the browser prints the page as it is; with `@media print` it should print something sensible without a dialog. Which of the three?
- Q2: Is the dialog remembered (the last kind and switches), on the device or not at all?
- Q3: What exactly does .ics "leave" contain by default: only own leave, or own and mandatory? Days of "Leave from another plan" never. Holidays and other sources as options, off by default? One file with all, or one per kind?
- Q4: A leave day with several parts (½ morning leave, ½ afternoon mandatory), a day with a part of 3/32: which events, which times, how do titles read in both languages, also for people who don't know restlos? What does a colleague's shared calendar show: "Urlaub (½, vormittags)"?
- Q5: Stretches as one event: across weekends and holidays inside (an all-day event from first to last day shows the weekend as away)? Split at free days? Half days at the ends?
- Q6: The exact times of a share that doesn't fit the halves (¾ at start 08:00-14:30 with the break inside): one event over the break or two? Issue 0010 says 08:00-14:30.
- Q7: "Full days at the full day's times" and a person who works 4 h on Fridays: the day's required work is less than a full day. Does a full day of leave on such a day count as a full day?
- Q8: What does the user need to see before the export: counts, a list, a sample event? What after it: where the file is, what to do with it (import into a separate calendar; delete and create again before the next import), the warning without WebCrypto? Where does that text live until the help exists?
- Q9: Titles: UI language at the export, or a choice? The plan's name in `X-WR-CALNAME`: the contract name is contract data? "No contract data in the .ics".
- Q10: Re-import as source "Leave from another plan" from an .ics: how does the user choose between "a calendar file" and "another plan's leave" when the file is restlos's own export? Detect by X-RESTLOS and offer? What about an .ics that isn't restlos's own, offered as "Leave from another plan"?
- Q11: Print: is a print view with CSS good enough for A4 landscape with 13 months (year band)? Which margins, page breaks, colours without background printing (browsers leave out backgrounds by default), black and white printers, forced light mode? What do Firefox, Chromium and Safari's print dialogs do with `@page` size and orientation? Phones?
- Q12: The request list ("Urlaubsantrag"): columns, signature fields, what an employer expects (name? The plan has no person's name; a field the user fills in by hand or types in the dialog, not stored?).
- Q13: The .typ file: one standalone file with data inline; how does a user without Typst compile it (typst.app, `typst compile`)? Is this useful for non-technical users; where does it stand in the dialog so it doesn't confuse? Fonts: Typst's defaults with fallback.
- Q14: Own templates: where is their list (Planeinstellungen, the export dialog, a dialog of its own)? What happens when a template's `api` or Typst version doesn't fit? Is a template from an untrusted file dangerous (it is only text in version 1; the user runs it with their own Typst)? What must the app say about templates from others?
- Q15: Images of a template with a single download: issue 0009 asks for a decision: SVG inline; PNG and JPEG as bytes in the .typ text (Typst can build bytes from an array or decode Base64 with a small function in the file)?
- Q16: The example plan: exportable? Titles say "example"?
- Q17: Contract data in the PDF "only on explicit request": is that needed in version 1 (the print view and the .typ), and what is "the contract part": rules, work week, local rules?
- Q18: The print palette per colour scheme when only "Standard" is built.
- Q19: Keyboard, screen reader, 375 px: the dialog with its pages; `window.print()` in iOS and Android; after the print dialog closes, focus.
- Q20: What is the smallest right package here, in which order, and what can wait until after version 1 without breaking the roadmap's promise "Exports: .ics, a `.typ` file for the PDF and a browser print view, with three templates"?
