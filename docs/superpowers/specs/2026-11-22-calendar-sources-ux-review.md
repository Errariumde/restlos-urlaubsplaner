<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: calendar sources and plan settings (draft of 2026-11-22)

Reviewed: `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`, calls 10–15 and the three flows. I checked them against `controls.md`, `screen-sizes.md`, `allowance-display.md`, `day-cell.md`, `file-format.md`, `new-plan.md`, `problems.md`, `calendar-interaction.md`, the glossary and the spec's "Multiple calendar sources (iCal)".

## Sources

- **Google Calendar import** ([Import events](https://support.google.com/calendar/answer/37118?hl=en), [Fix problems importing](https://support.google.com/calendar/answer/45654?hl=en)). Settings → Import & export: you pick a file, then *one* target calendar, then Import. There is no preview and no choice per event. The result says "Processed x of y events" and names nothing that was skipped. Repeats the source exported as single events stay single.
- **Thunderbird** ([bug 389152](https://bugzilla.mozilla.org/show_bug.cgi?id=389152), [bug 1631902](https://bugzilla.mozilla.org/show_bug.cgi?id=1631902), [bug 1770585](https://bugzilla.mozilla.org/show_bug.cgi?id=1770585), [streamline ICS import idea](https://connect.mozilla.org/t5/ideas/streamline-ics-import-wizard/idc-p/119678)). It has the only preview with a choice per event: everything is selected by default, with "select all" and "unselect all", plus sorting. One calendar is chosen for the whole import. Users ask for *fewer* steps, not more choices.
- **Outlook** ([Import or subscribe](https://support.microsoft.com/office/cff1429c-5af6-41ec-a5b4-74f2c278e98c), [Tech Community thread](https://techcommunity.microsoft.com/discussions/microsoft-365/importing-ics-to-selected-calendar/2502901), [Microsoft blog](https://learn.microsoft.com/en-us/archive/blogs/matabra/how-to-import-an-ics-file-into-outlook)). "Open as New" makes one new calendar per file. Microsoft's own advice is to import into a separate new calendar, check it, then use it. That matches the draft's "one file → one new source".
- **Apple Calendar** ([SIUE KB](https://kb.siue.edu/51539), [Apple community, time zone](https://discussions.apple.com/thread/253486596)). File → Import, then one destination calendar, or a new one. Time zones are a device setting ("Time Zone Override"), not a per-import choice, and wrong-hour imports are a long-running complaint.
- **HR and absence tools** ([Personio community](https://community.personio.com/time-off-attendance-87/company-holidays-4030), [Calenso](https://support.calenso.com/en/support/solutions/articles/80000151526-import-official-holidays-as-absence)). Holidays and company closures are an *absence type* chosen once for a whole import or calendar, never per event.
- **Managing calendar layers** ([Google: delete or unsubscribe](https://support.google.com/calendar/answer/37188?hl=en), [Google: create a calendar](https://support.google.com/calendar/answer/37095?hl=en), [Google: holidays](https://support.google.com/calendar/answer/13748345)).
  - Each row is a checkbox (shown or hidden) with the calendar's colour.
  - Rename, colour and remove sit behind a per-row options button, not as six inline controls.
  - Colours are a swatch palette.
  - Removal asks once.
  - Hiding is presented as the harmless alternative to removing.
- **Instant versus explicit apply** ([GNOME HIG, utility windows](https://wiki.gnome.org/Design/HIG/UtilityWindows), [HIG discussion on expensive apply](https://mail.gnome.org/archives/hig/2002-January/msg00088.html)). Instant apply suits cheap, independent settings. Explicit apply (Cancel / Apply) suits expensive changes and fields that depend on each other.
- **Confirm or undo** ([NN/g: confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/), [Smashing: dangerous actions](https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces)). Prefer undo over confirmation where undo is at hand. Keep a confirmation where undo is out of reach, and don't confirm routine actions.

**What users expect, in short:**
- One file makes one calendar, with **one** kind or target chosen for all of it. A preview, where there is one, has everything preselected and offers "all / none".
- The time zone is a non-question for all-day files.
- A list of layers shows a checkbox and colour per row, with the rest behind an options control.
- The terms of a document are applied at once with Apply. Undo is preferred over confirmation where it can be reached.

## Problems

### R1 · high · call 13 "import page", goal 4, node I: a type per group contradicts "one new source with one type" and makes the common path long

**What goes wrong:**
- A source has exactly one `type` (`file-format.md`, "Calendar sources"), and the draft's result is "one new source whose name, type and colour the user sets". Yet call 13 gives every group its own type `Select`, and the source has no type control of its own. What happens when group A is "Freizeit nötig" and group B "Nur Info" is undefined: two sources, a refusal, or the first type winning.
- The spec's own import line says "preview … with a checkbox per entry … set name, type, color".
- **Steps (first-time user, school holidays):**
  1. Open a KMK or schulferien `.ics` for Bavaria. It has one `SUMMARY` per break: Winterferien, Osterferien, Pfingstferien, Sommerferien, Herbstferien, Weihnachtsferien, and some providers add "Buß- und Bettag" or "bewegliche Ferientage".
  2. The import page shows 6–8 groups, each on "nicht übernehmen" or blank.
  3. The user must open 6–8 selects and pick the same type in each.
- Files that put the year in the summary ("Herbstferien 2027 Bayern") multiply the groups by the number of years.
- No comparable app asks for a kind per event or group: Thunderbird, Outlook, Apple and the HR tools all choose once per import.

**Fix:**
- **Source-level type:** the import page asks the type **once**, as a `RadioGroup` "Was bedeuten diese Termine?" ("What do these events mean?") with a hint per option (R2). It has no preselection, and "Hinzufügen" with none chosen shows the error "Wähle aus, was die Termine bedeuten." ("Choose what the events mean.").
- **Groups:**
  - Each group becomes a checkbox labelled with its name, followed by "{count} Termine · {first} – {last}" ("{count} events · {first} – {last}").
  - A group's checkbox starts checked when the import can place it, and unchecked, with its reason, when it can't (R5).
  - "Alle" / "Keine" ("All" / "None") buttons sit above the groups.
  - The share and part controls (R5) show per group only for the types that have them.
- **The anti-goal still holds:** the user still chooses the meaning, once per source, as the spec says. A file with mixed meanings, such as a Kita file holding "Schließtag" and "Elternabend", is imported once per meaning: uncheck the other groups. After the add, the list shows "Weitere Quelle aus „{file}“…" ("Another source from "{file}"…") while the parsed file is kept for the dialog's lifetime. That saves re-picking the file.
- Revised flow: see "Revised diagrams", Kalenderquellen.

### R2 · high · call 13 "type Select", the six types: the type can't be chosen from a bare label, and two types invite harmful mistakes

**What goes wrong:** a native `Select` can show only a label. The draft gives no labels or explanations for the types, and the glossary has none for `holiday` and `info`.
- **The parent with Kita closing days:** "Schließtage" sounds like "Bezahlte Betriebsruhe". With that type, every Kita day gets required work 0: the parent's allowance looks better and no "time off needed" problem appears. The plan is silently wrong.
- **Partner's leave:** the draft's own example. "Urlaub aus anderem Plan" reads like the right type. But such spans are "free time that never costs" in this plan (`file-format.md`, "Leave from another plan"), so the user's own working days become free and own leave there is reported as `leaveTakenInOtherPlan`.

**Fix:** a `RadioGroup` (R1) with a hint per option, in this order:

| German label | Hint (de) | English label | Hint (en) |
| --- | --- | --- | --- |
| "Nur anzeigen" | "Zeigt die Tage im Kalender und zählt nichts. Zum Beispiel Schulferien oder der Urlaub deines Partners." | "Show only" | "Shows the days in the calendar and counts nothing. For example school holidays or your partner's leave." |
| "Freizeit nötig" | "An diesen Tagen musst du frei haben, zum Beispiel wenn die Kita schließt. Die App zeigt, wo dir dafür noch Urlaub fehlt." | "Time off needed" | "You must be free on these days, for example when the Kita closes. The app shows where you still need leave for it." |
| "Arbeitsfrei wie ein Feiertag" | "Senkt dein Soll an diesen Tagen, Urlaub kostet dort nichts. Zum Beispiel ein Feiertag, den die App nicht kennt." | "Day off like a holiday" | "Lowers your required work on these days, so leave there costs nothing. For example a holiday the app doesn't know." |
| "Bezahlte Betriebsruhe" | "Dein Arbeitgeber schließt, du arbeitest nicht und brauchst keinen Urlaub." | "Paid closure" | "Your employer closes; you don't work and need no leave." |
| "Pflichturlaub" | "Dein Arbeitgeber legt Urlaub auf diese Tage. Er wird von deinem Kontingent abgezogen." | "Mandatory leave" | "Your employer sets leave on these days. It is charged to your allowance." |
| "Urlaub aus anderem Plan" | "Nur für deinen eigenen Urlaub, den ein anderer Plan schon zählt. Diese Tage kosten hier nichts." | "Leave from another plan" | "Only for your own leave that another plan already counts. These days cost nothing here." |

- Add "Nur anzeigen" / "Show only" (`info`) and "Arbeitsfrei wie ein Feiertag" / "Day off like a holiday" (`holiday`) to the glossary.
- Recommendation: leave "Urlaub aus anderem Plan" out of the **iCal** list. The other-plan button covers it, and an `.ics` carries no `kind`. If the spec's line "The source can also be an .ics file" must hold in version 1, keep it last, with the hint above.
- The list rows show the same label as the row's type.

### R3 · high · call 13 "the hint line behind the dialog doesn't speak", call 15, every list action: screen reader users get no feedback at all

**What goes wrong:**
- A modal `<dialog>` makes the page inert, so the hint line's live region is out of the accessibility tree anyway.
- The draft gives the dialog no live region of its own. A keyboard and screen reader user who presses "Nach oben", ticks "Anzeigen", changes a colour, confirms "Entfernen" or comes back from the import page hears nothing, or only the new focus target.
- After the dialog closes, it is undefined what the hint line shows: the last of ten edits, nothing, or each one.
- The bottom sheets already solved this: each has "a live line of its own … empty when the sheet opens" (`screen-sizes.md`, "Hint line").

**Fix:**
- The Kalenderquellen dialog gets a polite live line (`role="status"`) under its heading. It is empty on open and states each action's result with the allowance left, in the texts of R13, for example "„Kita“ hinzugefügt. 3 Tage brauchen noch Freizeit. 24 Tage übrig." ("Added "Kita". 3 days still need time off. 24 days left.").
  - The middle sentence appears only for type "Freizeit nötig", using the count of `uncoveredNeed` problems.
- The Plan settings dialog closes on "Übernehmen", so its result goes to the hint line after the close, as the draft says.
- On closing Kalenderquellen, the hint line shows the last action's result as text, without announcing it again, because the live line already said it.

### R4 · medium · call 14, flow "New's calendar step", node C → LD: the new plan's landing is lost behind the dialog

**What goes wrong:**
- "Plan anlegen" lands with the toolbar's heading focused and the resting text announced once, a frame after layout (`calendar-interaction.md`, "First steps"). With "Anlegen und Kalender hinzufügen…", Kalenderquellen opens on top. The announcement goes into an inert live region and is lost, and `app.restingAnnounced` marks it as said.
- The dialog's opener, the New dialog's button, is gone, so "Schließen" has no defined focus target. The diagram's "Schließen → Landing" doesn't say where the focus lands.
- Once the source is added, the plan has an undo step. The resting text shows only "while it has no change to undo", so the first-time user, who most needs "Klicke auf einen Tag, um Urlaub einzutragen.", never sees it.

**Fix:**
- After the calendar path, closing Kalenderquellen gives the focus to the toolbar's heading, as Create does. Only then is the resting text announced.
- The resting text's condition becomes "no **leave** change to undo or redo". Source and settings edits don't end it.
- Changed node: `C -->|"Schließen, Escape"| LD["Landing: focus on the toolbar heading; first-save note; resting text announced now"]`.

### R5 · medium · call 13 "share and part, preset from the suggestion", Rules (timed events): the share means opposite things per type, and timed groups are pre-armed

**What goes wrong:**
- For "Arbeitsfrei wie ein Feiertag" the stored share is `required`, how much work is **left**, with `part` naming where the free time lies. For "Freizeit nötig" and "Pflichturlaub" it is `take`, how much is **off**. Showing the same "share" control for both makes "½" mean "half off" in one row and "half still to work" in the next.
- **Parent's steps:**
  1. The Kita file exported from Google contains "Elternabend 19:30–21:00". That event starts after 12:00, so it suggests "½ end".
  2. The parent picks "Freizeit nötig" for the source.
  3. Every parents' evening becomes a needed free afternoon, with a problem on each working day.

**Fix:**
- One `RadioGroup` per group, legend "Umfang" ("Extent"), worded by what is free or taken in every type:
  - "Ganzer Tag" ("Full day");
  - "Halber Tag, vormittags" ("Half day, morning");
  - "Halber Tag, nachmittags" ("Half day, afternoon").
- The engine maps the choice to `required` or `take`. The half options show only where the plan's unit allows them for "Pflichturlaub"; the other types always show them.
- Groups whose events all have a time start **unchecked**, with the line "Termine mit Uhrzeit – prüfe, ob du dafür frei brauchst." ("Events with a time – check whether you need time off for them."). All-day groups start checked. This is a default for inclusion, not a guessed meaning, because the type stays the user's choice (R1).
- Groups with no suggestion, those spanning noon, start unchecked with "Uhrzeit {from}–{to} passt zu keinem halben Tag." ("The time {from}–{to} fits no half day.").

### R6 · medium · call 13 "per row", phone width: six controls per row don't fit 375 px, and the Tab path is long

**What goes wrong:**
- At 375 px the dialog's content is about 21rem wide (`controls.md`, Dialog: 1rem margin on each side).
- A row with the lane line, name, type, "Umbenennen", a colour `Select` (at least 12rem), "Anzeigen", "Nach oben", "Nach unten" and "Entfernen" needs about four lines per source.
- The KMK user with four sources tabs through about 24 stops to reach "Schließen".
- Google Calendar and comparable apps show a checkbox and colour per row, with the rest behind an options control.

**Fix:**
- **Row:**
  - the lane line;
  - a checkbox labelled with the name, the type on a second line, read as "„Schulferien“ im Kalender zeigen, Nur anzeigen";
  - a disclosure button "Bearbeiten" ("Edit", `aria-expanded`), named "„Schulferien“ bearbeiten" for screen readers.
- **Expanded panel** under the row:
  - the name field;
  - the colour (R8);
  - "Nach oben" and "Nach unten";
  - "Entfernen".
- Only one row is expanded at a time. That makes two Tab stops per collapsed row.
- Put the add buttons right under the heading and the live line, before the rows, so they don't scroll away below a long list.

### R7 · medium · call 13 "Umbenennen (inline TextField)": commit, Escape and multi-language names are undefined

**What goes wrong:**
- If a rename commits per keystroke, "Schulferien BY" makes 14 undo steps. If it commits on blur, Escape in the field closes the whole dialog (call 13: the list's Escape closes it), so the rename is lost or committed half-typed, depending on the build.
- A name given per language (`allowance-display.md`, Legend) has no defined outcome after a rename.
- An empty name is invalid in the format (`name` is required).

**Fix:**
- The name field commits on Enter or on leaving it, as one edit, only when the text changed.
- Escape in the field restores the old text and keeps the dialog open. A second Escape closes the dialog.
- An empty name shows "Gib einen Namen ein." ("Enter a name.") and keeps the old one.
- A rename stores a plain text name and drops the other languages. When the name had several languages, the field's hint says "Ersetzt den Namen in allen Sprachen." ("Replaces the name in every language.").

### R8 · medium · call 13 "a colour select of the eight slots", import "colour": a native select shows no colour, and its arrow keys flood the undo history

**What goes wrong:**
- Options of a native `<select>` can't show swatches in the Firefox ESR, so the user picks "Farbe 3" blind.
- In Firefox, Up and Down on a closed select fire `change` per key. Under "each action is one edit", stepping from slot 1 to 6 makes five undo steps and five recomputes.
- A file's own `rgb` colour has no option to show as the current value.

**Fix:**
- A `RadioGroup` of eight swatch radios in the row layout, each 1.5rem with the lane's line style, named "Farbe 1" … "Farbe 8" ("Colour 1" … "Colour 8").
- A source with an own colour gets a ninth radio, "Eigene Farbe aus der Datei" ("Own colour from the file"), checked, which disappears once another colour is chosen.
- Consecutive colour edits of the same source **merge into one undo step**, as the rename does. Colour doesn't affect the computation, so no recompute is needed.

### R9 · medium · call 13 "Nach oben" / "Nach unten": focus is lost at the ends, and the line style changes silently

**What goes wrong:**
- Moving a row to the top disables its "Nach oben". A disabled button loses the focus to `<body>` in Firefox, which drops the keyboard user out of the dialog.
- The line style follows the position (`day-cell.md`: solid, dashed, dotted), so a move changes how *other* sources look, without notice.

**Fix:**
- The focus stays on the pressed button. When that button becomes disabled, the focus moves to the other move button of the same row.
- The live line (R3) says "„Kita“ steht jetzt an Stelle 1 von 4." ("Kita is now in place 1 of 4.").
- Each row's lane line updates, so the style change shows. Add the hint under the move buttons: "Die Reihenfolge bestimmt, welche Quelle im Tag oben liegt, und ihre Linienart." ("The order decides which source lies on top in a day, and its line style.").

### R10 · medium · call 13 "removal asks in the row", node L → L1: the focus after the confirmation, and why the confirmation stays

**What goes wrong:**
- Undo is out of reach inside the modal dialog: the toolbar is inert, and Ctrl+Z works only on the main screen (`calendar-interaction.md`). So the in-row confirmation is justified, and it is the right choice over undo here (NN/g).
- The draft leaves open three things:
  - where the focus goes in the confirmation;
  - where it goes after it;
  - what Cancel restores.

**Fix:**
- The confirmation replaces the row's actions with "„{name}“ entfernen? Du kannst es danach im Plan rückgängig machen." ("Remove "{name}"? You can undo it in the plan afterwards.") with "Entfernen" and "Abbrechen".
- The focus goes to "Abbrechen", so a double Enter doesn't remove.
- After removal, the focus goes to the next row's checkbox, else the previous row's, else "Aus iCal-Datei…", as the problems list does (`problems.md`). The live line says "„{name}“ entfernt. {remaining} übrig." ("Removed "{name}". {remaining} left.").
- Cancel restores the row and focuses its "Bearbeiten".

### R11 · medium · call 13 "Anzeigen (a checkbox)": a hidden source still counts, and users will read hiding as switching off

**What goes wrong:**
- `visible` affects drawing only. The engine reads it but doesn't use it in the computation.
- **Steps:**
  1. The parent hides "Kita".
  2. The lanes vanish and the source drops out of the legend.
  3. The "Freizeit nötig" problems stay in the panel with no visible cause.
- In the same way, a hidden "Arbeitsfrei wie ein Feiertag" source still lowers the required work. Google presents "hide" as harmless, so users expect it to switch the source off.

**Fix:**
- Label the checkbox "Im Kalender zeigen" ("Show in calendar").
- For every type except "Nur anzeigen", give it the hint "Auch ausgeblendet zählt sie weiter: Soll, Kosten und Probleme bleiben." ("Even when hidden it still counts: required work, cost and problems stay.").
- The day detail and the problems rows keep naming hidden sources.

### R12 · medium · call 13 "import period" and "time zone": two questions most users can't answer and don't need, and re-reading loses the choices

**What goes wrong:**
- **Period:** "preset to the plan's computation window" is engine jargon. It matters only for repeats that aren't a `match`. A first-time user may think it filters all events.
- **Time zone:** it matters only for timed events. School-holiday files are all-day.
- **Lost input:** both controls re-run `readIcs` in the worker. If the groups are rebuilt, the user's ticks and extents are lost.
- **Silent gap:** expanded repeats are stored as dates. A later longer period in Plan settings leaves them out without notice.

**Fix:**
- Show the period only when a group has expanded repeats. Make it a fieldset "Unregelmäßige Wiederholungen eintragen" ("Fill in irregular repeats"), with first and last month as in `PeriodFields`, preset to the plan period plus 60 days on either side. Its hint: "Gilt nur für Termine, die sich unregelmäßig wiederholen. Verlängerst du den Plan später, importiere die Datei noch einmal." ("Applies only to events that repeat irregularly. If you extend the plan later, import the file again.").
- Show the time zone only when a group has timed events. Label it "Zeitzone für Termine mit Uhrzeit" ("Time zone for events with a time").
- A re-read keeps every group's choices by group name.

### R13 · medium · call 15: the undo texts are ambiguous, inconsistent with the built ones and incomplete

**What goes wrong:**
- "Rückgängig: Kalenderquelle „X“ hinzugefügt." can be read as "X was added". The built texts all end with the allowance left ("Rückgängig. 6 Tage übrig."), but the draft's undo texts drop it, although settings and sources change the remaining days.
- Texts are missing for removing, renaming, colour, showing or hiding, moving, redo, and the other-plan add.

**Fix:** name the action as a noun and keep the tail.

| Case | German | English |
| --- | --- | --- |
| settings, result | "Planeinstellungen geändert. {remaining}" | "Plan settings changed. {remaining}" |
| settings, undo / redo | "Rückgängig: Planeinstellungen. {remaining}" / "Wiederholt: Planeinstellungen. {remaining}" | "Undone: plan settings. {remaining}" / "Redone: plan settings. {remaining}" |
| add, undo / redo | "Rückgängig: Hinzufügen von „{name}“. {remaining}" / "Wiederholt: Hinzufügen von „{name}“. {remaining}" | "Undone: adding "{name}". {remaining}" / "Redone: adding "{name}". {remaining}" |
| remove | "… Entfernen von „{name}“. …" | "… removing "{name}". …" |
| rename | "… Umbenennen von „{old}“. …" | "… renaming "{old}". …" |
| colour, show / hide, move | "… Farbe von „{name}“", "… Anzeige von „{name}“", "… Reihenfolge der Kalenderquellen" | "… colour of "{name}"", "… showing "{name}"", "… order of calendar sources" |

{remaining} is the existing tail, "6 Tage übrig." or "3½ Tage über dem Kontingent.", from `status.text`.

### R14 · medium · call 12, the two warning lines: the wording is unclear, the second one has no way to find the days, and the announcement is unspecified

**What goes wrong:**
- **First line:** "{count} Urlaubstage" reads as an amount of leave, though it counts days with leave. It doesn't say what the user sees afterwards: the days appear as `leaveOutsidePeriod` problems with "Urlaub entfernen" (`problems.md`).
- **Second line:** leave that doesn't fit the new unit has no problem kind, no mark and no list. "It stays until you change it" leaves the user to search the calendar.
- Neither line is tied to "Übernehmen", so a screen reader user meets them only by reading the whole form.

**Fix:**
- **Period:** "{count, plural, one {Ein Tag mit Urlaub liegt} other {# Tage mit Urlaub liegen}} dann außerhalb des Zeitraums. Er bleibt im Plan und steht unter „Probleme“, wo du ihn entfernen kannst." ("{count} days with leave then lie outside the period. They stay in the plan and are listed under "Problems", where you can remove them.").
- **Unit:** "{count} Tage haben Urlaub, der nicht in die neue Einheit passt: {dates}. Er bleibt, bis du ihn änderst." ("{count} days have leave that doesn't fit the new unit: {dates}. It stays until you change it."). {dates} is up to three dates, plus "und {n} weitere" ("and {n} more").
- Both lines sit in one `role="status"` region above the actions, which "Übernehmen" names in `aria-describedby`. The texts are the plural forms above.
- An issue for a problem kind for leave finer than the unit would close the gap for good.

### R15 · medium · flow "New's calendar step", call 13 "the list", first-time user: a dead end without a file

**What goes wrong:**
- **Steps:**
  1. The first-time user presses "Anlegen und Kalender hinzufügen…".
  2. Kalenderquellen opens, empty, with the focus on "Aus iCal-Datei…".
  3. They have no `.ics`. The app downloads nothing, and the list says neither where to get one nor that it can be done later.
  4. They close it, with the landing problem of R4.

**Fix:** the empty list shows a paragraph, which "Aus iCal-Datei…" names in `aria-describedby`: "Noch keine Kalenderquellen. Schulferien gibt es als iCal-Datei (.ics), zum Beispiel bei der Kultusministerkonferenz für jedes Bundesland. Speichere die Datei und wähle sie hier. Du kannst das auch später über „Plan“ → „Kalenderquellen…“ tun." ("No calendar sources yet. School holidays are available as iCal files (.ics), for example from the Standing Conference of the Ministers of Education for each state. Save the file and choose it here. You can also do this later through "Plan" → "Calendar sources…".") with a link to the help topic that names the sources.

### R16 · medium · call 13 "Another plan's leave", node OP: a duplicate add, notices that can't apply on a first add, and no name or colour

**What goes wrong:**
- `differentPlan` and `olderRevision` compare with "the plan imported before" (`file-format.md`). On a first add, nothing was imported before.
- What *can* happen is adding the same plan twice, for example the next-period plan already holds "Urlaub Jan – Dez 2027" from New. That doubles the source.
- Node OP names "name", but call 13 lists only notices and refusals. The colour isn't mentioned.

**Fix:**
- When a source with the same `plan.id` exists, the short page shows "Diesen Plan zeigt schon „{name}“. Entferne die alte Quelle, wenn du sie ersetzen willst." ("{name} already shows this plan. Remove the old source if you want to replace it."). The primary button is disabled while that line shows. This holds until "Update source" (issue 0010, iCal import and export of calendar sources) exists.
- The page offers the name, preset to "Urlaub {period}" as New does, and the colour (R8).
- `outdatedCopyOfCurrent` shows as a notice only.

### R17 · medium · call 12, Arbeitszeit, Non-goals ("one week for the whole period"): a plan with several week entries edits the wrong week without warning

**What goes wrong:**
- New warns about a later week entry only for rule sets (`new.workingTime.weekChange`). A plan *file* can also hold several entries with validity, from a rule set copy or a hand-edited file.
- The settings show one week, and a single changed weekday replaces all entries (call 5). The draft doesn't say which entry presets the radios, and the line shows only "as New does".

**Fix:**
- Preset the week from the entry valid on the period's first day.
- Show the line whenever the plan has more than one week entry in its period, whatever its origin: "Die Arbeitswoche ändert sich am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." ("The work week changes on {date}. If you change a day here, your week applies to the whole period.").

### R18 · low · call 14 "a secondary button … before the primary": a fourth button and two Create buttons crowd the actions

**What goes wrong:**
- At 375 px, "Abbrechen", "Zurück", "Anlegen und Kalender hinzufügen…" and "Plan anlegen" wrap to two or three rows.
- Two buttons both create, and Enter takes only one of them.
- "Kalender" also departs from the glossary's "Kalenderquelle".

**Fix:**
- Replace the button with a checkbox on the summary step: "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" ("Then add calendar sources, for example school holidays").
- "Plan anlegen" stays the only primary, and Enter creates both ways.
- Drop it from the next-period page: that plan already copies the sources, and its primary can become "Ohne diesen Urlaub anlegen".

### R19 · low · call 13 "Übernehmen" on the import page beside "nicht übernehmen": one verb for opposite things on one page

**Fix:**
- The import page's and the other-plan page's primary button becomes "Hinzufügen" ("Add").
- With R1 there is no "nicht übernehmen" option at all.
- "Übernehmen" stays in Plan settings. Add the three primaries to `controls.md`, "One primary button per area".

### R20 · low · call 13 "Zurück", flow node I "Escape, Zurück": "Zurück" discards here, but keeps the answers in New

**Fix:**
- Label it "Abbrechen" ("Cancel"). Escape does the same.
- The focus returns to "Aus iCal-Datei…".
- An open select list takes Escape itself, as Enter in New.

### R21 · low · call 11, the legend's button: it opens a modal dialog from a sheet, and it says "bearbeiten" when there is nothing to edit

**Fix:**
- Below 32.5rem, the allowance details are a sheet, a modal. The button closes the sheet first, opens Kalenderquellen, and on close gives the focus back to "Details".
- With no sources, the label is "Kalenderquelle hinzufügen…" ("Add calendar source…"). The button shows even when the legend lists no source.

### R22 · low · call 10, the Plan menu: the popover's name and its focus are unnamed

**Fix:**
- Name the popover "Planbefehle" ("Plan commands"), as the File menu's "Dateibefehle".
- Make the button pressed while the menu is open.
- Each command closes the menu, gives the focus to "Plan" (on the compact toolbar "Mehr") and opens its dialog with that button as the opener, as the File menu's commands do.

### R23 · low · call 13 "A refused add shows its reason": the reason must say what to do

**Fix:**
- **Entries:** "Die Quelle hätte {count} Einträge, erlaubt sind 2000. Wähle weniger Gruppen oder einen kürzeren Zeitraum für Wiederholungen." ("The source would have {count} entries; 2000 are allowed. Choose fewer groups or a shorter period for repeats.").
- **Sources:** "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine." ("A plan has at most 50 calendar sources. Remove one first.").
- **Source days:** the next-period text "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen…", adapted.
- **`tooLarge` / `notIcs`:** "Die Datei ist größer als 5 MB." and "Das ist keine iCal-Datei (.ics)." ("The file is larger than 5 MB." / "This isn't an iCal file (.ics).").

### R24 · low · call 13, a second import of the same file: it duplicates without notice

**Fix:**
- When the calendar's name or the group names match an existing source's entries, the import page says "„{name}“ enthält schon Termine aus dieser Datei." ("{name} already holds events from this file.").
- The spec's duplicate marking covers the calendar, and this covers the decision.

### R25 · low · call 13 add buttons, the file drop: a dropped `.ics` goes to the plan opener

**What goes wrong:**
- While Kalenderquellen is open, a drop on the window runs the app's file drop (`file-operations.md`, "Drop"), which would try to open the `.ics` as a plan.

**Fix:**
- While the list page shows, a dropped `.ics` goes to the import page.
- On the main screen, a dropped `.ics` is refused with "Kalenderquellen fügst du über „Plan“ → „Kalenderquellen…“ hinzu." ("Add calendar sources through "Plan" → "Calendar sources…".").

## Calls that hold

- **Call 10, "Plan" after "Datei"** in the file group, and both entries in More after the file entries: the place and the grouping are right (with R22).
- **Call 11, a path from the legend** to where sources change: right, and it matches Google's "layer list next to what you see" (with R21).
- **Call 12, one form with "Übernehmen"** rather than live edits: right. The fields depend on each other (period and allowance, unit and leave), intermediate states are invalid, and a recompute is expensive (GNOME HIG). Cancel and Escape discarding without asking matches New.
- **Call 12, the field order, errors and focus** reuse New's: right.
- **Call 13, two pages in one dialog** with the list as home, and Escape stepping back one page: right (with R20).
- **Call 13, the in-row removal confirmation:** right, because undo is out of reach in the modal (with R10).
- **Call 13, the picker opening inside the click,** and a cancelled picker returning to the list: right.
- **Call 13, the name preset from `X-WR-CALNAME`,** else the file name, and the colour preset to the first free slot: right.
- **Call 13, the skipped list:** right. Google's bare "x of y" is a known complaint.
- **The anti-goal "the user chooses the meaning":** right, kept by R1 at the source level.
- **"Every source action as one undo step":** right, with the merges of R7 and R8 for rename and colour.
- **Goal 1, one undo history across leave and settings:** right. Users expect Ctrl+Z to undo the last thing they did, whatever it was.
- **One file → one new source:** right, and it matches Outlook's "Open as New" and Microsoft's advice.

## Revised diagrams

### Kalenderquellen

```mermaid
flowchart TD
  M["Main screen"] -->|"Plan → Kalenderquellen…, or the legend's Kalenderquellen bearbeiten… (sheet closes first)"| L["List: heading (focus), live line, Aus iCal-Datei… · Urlaub aus anderem Plan…, rows: checkbox Im Kalender zeigen + Bearbeiten; empty: where to get .ics"]
  L -->|"checkbox"| L1["One edit; live line states it"] --> L
  L -->|"Bearbeiten"| X["Row panel: name, colour swatches, Nach oben/unten, Entfernen"]
  X -->|"name: Enter or blur, changed"| L1
  X -->|"name: Escape"| X2["Old name back; dialog stays"] --> X
  X -->|"colour (consecutive = one step), move (focus stays in row)"| L1
  X -->|"Entfernen"| C{"In-row confirm, focus on Abbrechen"}
  C -->|"Abbrechen"| X
  C -->|"Entfernen"| L3["One edit; focus to next row, else previous, else Aus iCal-Datei…; live line"] --> L
  L -->|"Aus iCal-Datei…, or a dropped .ics"| P{Picked?}
  P -->|cancelled| L
  P -->|"refused: tooLarge, tooManyEvents, notIcs"| R["Reason with what to do, at the top, focus on it"] --> L
  P -->|read| I["Import page: Was bedeuten diese Termine? (type radios with hints, none chosen) · groups as checkboxes, All/None, Umfang per group · period only with irregular repeats · zone only with timed events · skipped · name · colour"]
  I -->|"period or zone changed"| I2["Re-read; choices kept by group name"] --> I
  I -->|"Hinzufügen, no type"| IE["Error under the type; focus on it"] --> I
  I -->|"Hinzufügen, refused by a limit"| IR["Reason with what to do, at the top, focus on it"] --> I
  I -->|"Escape, Abbrechen"| L
  I -->|"Hinzufügen"| L2["New row, focus on its checkbox; one edit; live line: added + needs + left; Weitere Quelle aus dieser Datei… while unchecked groups remain"] --> L
  L2 -.->|"Weitere Quelle aus dieser Datei…"| I
  L -->|"Urlaub aus anderem Plan…"| O{File}
  O -->|"this plan itself"| OR["selfImport refusal"] --> L
  O -->|"a plan already shown"| OD["Short page: already shown by {name}; Hinzufügen disabled"] --> L
  O -->|"other plan"| OP["Short page: name (Urlaub {period}), colour, notices, Hinzufügen"] --> L2
  L -->|"Escape, Schließen"| M2["Main screen; hint line shows the last result unannounced; focus to the opener"]
```

### New's calendar step

```mermaid
flowchart LR
  N3["New, last step: summary + checkbox Danach Kalenderquellen hinzufügen"] -->|"Plan anlegen, box off"| LD["Landing: toolbar heading focused; resting text announced"]
  N3 -->|"Plan anlegen, box on"| C["Create, then Kalenderquellen list; focus on Aus iCal-Datei…; empty-list help"]
  C -->|"Schließen, Escape"| LD2["Landing: toolbar heading focused; resting text announced now and kept until the first leave change"]
```

### Plan settings (changes only)

```mermaid
flowchart TD
  S["Plan settings form; status region above the actions with the warnings, named by Übernehmen"] -->|"Übernehmen, valid"| A["One edit; dialog closes; hint line: Planeinstellungen geändert. {remaining}"]
  A -->|"Ctrl+Z"| U["Rückgängig: Planeinstellungen. {remaining}"]
  U -->|"Ctrl+Y"| RD["Wiederholt: Planeinstellungen. {remaining}"]
```
