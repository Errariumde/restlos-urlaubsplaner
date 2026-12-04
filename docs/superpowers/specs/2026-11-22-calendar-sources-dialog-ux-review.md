<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: the Kalenderquellen dialog (plan `calendar-sources-dialog`)

Reviewed: `2026-11-22-calendar-sources-design.md` (goals 3–6, calls 8, 10, 11, 13 and 15, the flow "Kalenderquellen", "Amendment: half-day times", "Plan 3 result"), on top of the package-level review `2026-11-22-calendar-sources-ux-review.md` (R1–R25, not repeated here). Checked against what the reader and the worker give the dialog (`ical-import.md`; `architecture.md`, "Worker", `icsRead`/`icsAdd`), against `file-format.md` ("Leave from another plan") and `src/engine/file/other-plan.ts`, and against `controls.md`, `screen-sizes.md`, `colors.md`, `day-cell.md`, `allowance-display.md`, `ui-principles.md`, `PlanSettingsDialog.svelte`, `NewDialog.svelte`, `PeriodFields.svelte` and the controls.

Facts from the sources that the problems below rest on:

- The read window filters **every** event, not only irregular repeats: an event that doesn't touch it is skipped as `outsideWindow` (`ical-import.md`, "Read window"). Only simple repeats reach past it, as matches.
- The worker keeps the text **and the result** of the last `icsRead`, also a refusal, and `icsAdd` builds from that kept result. A refused re-read therefore leaves nothing to add from.
- `icsRead` and `icsAdd` are separate messages. An `icsAdd` sent while a re-read is in flight builds from the new read with choices made on the old one.
- `IcsGroupView` carries `name`, `count`, `first`, `last`, `timed`, `expanded`, `suggested` and `offHalf`. It carries no spans, no repeat flag for simple repeats, and times only for a group's first timed event that suggests nothing.
- `count` counts a repeat once: a weekly meeting all year is "1 Termin".
- `importOtherPlan` gives `differentPlan` and `olderRevision` only against a `previous`. The dialog passes `previous` only for "Ersetzen", which is offered only when the `plan.id` matches. So `differentPlan` can never show.
- A source's own `rgb` colour is drawn as the accent of its place (`colors.md`, design non-goals), so the ninth colour radio looks like one of the eight.
- `screen-sizes.md`, "Hint line", says today that a source edit clears the hint line's result and that undo of a source step gets the plain text. Call 15 and call 13 change both.

## 1. Flows

### The dialog as a whole

```mermaid
flowchart TD
  M["Main screen"] -->|"Plan → Kalenderquellen…, More → Kalenderquellen…, legend button (sheet closes first)"| L["List page: heading (focus), live line, Aus iCal-Datei… · Urlaub aus anderem Plan… · Weitere Quelle aus „file“… (after an iCal add), rows; empty: where to get .ics"]
  L -->|"row checkbox"| L1["One edit; live line: shown / hidden"] --> L
  L -->|"Bearbeiten"| X["Panel: name, colour (8 + own), Nach oben / unten, Entfernen"]
  X -->|"name: Enter or blur"| L1
  X -->|"colour, move"| L1
  X -->|"Entfernen"| C{"Confirm in the row, focus on Abbrechen"}
  C -->|"Abbrechen, Escape?"| X
  C -->|"Entfernen"| L1
  L -->|"Aus iCal-Datei…"| P{"Picker"}
  P -->|"cancelled"| L
  P -->|"picked"| RD["First read (pending state?)"]
  RD -->|"tooLarge, notIcs, tooManyEvents"| RR["Refusal at the top of the list, focus on it"] --> L
  RD -->|"read, no groups?"| RZ["Undecided"]
  RD -->|"read with groups"| I["Import page (see below)"]
  L -->|"Weitere Quelle aus „file“…"| I
  I -->|"Abbrechen, Escape"| L
  I -->|"Hinzufügen, ok"| L2["One edit; new row, focus on its checkbox; live line: hinzugefügt …"] --> L
  L -->|"Urlaub aus anderem Plan…"| PO{"Picker"}
  PO -->|"cancelled"| L
  PO -->|"read refused, rule set, too many spans"| OR2["Undecided texts"] --> L
  PO -->|"this plan itself"| OR["Das ist dieser Plan selbst."] --> L
  PO -->|"same plan.id as a source"| OE["Page: notices (olderRevision, outdatedCopyOfCurrent), Ersetzen"]
  PO -->|"new plan"| OP["Page: name, colour, notice outdatedCopyOfCurrent, Hinzufügen"]
  OE -->|"Ersetzen"| L2
  OP -->|"Hinzufügen"| L2
  OE -->|"Abbrechen, Escape"| L
  OP -->|"Abbrechen, Escape"| L
  L -->|"Schließen, Escape"| M2["Main screen; focus to the opener; hint line shows the last result unannounced"]
  M2 -->|"Ctrl+Z, Rückgängig"| U["Rückgängig: Hinzufügen von „name“. … übrig."]
```

### The iCal import page

```mermaid
flowchart TD
  I0["Import page: file name · same-name notice · Was bedeuten diese Termine? (no preselection) · groups (Alle / Keine; all-day checked, timed unchecked with a line; Umfang per checked group for holiday, mandatory, needed) · months (only with expanded groups) · zone (only with timed groups) · Halbtagszeiten (only with timed groups) · skipped · name · colour · Abbrechen / Hinzufügen"]
  I0 -->|"type chosen or changed"| T["Umfang shows or goes for every checked group; half options for mandatory only where the unit allows"] --> I0
  I0 -->|"a month, year or zone select changes"| RR["Re-read of the kept text"]
  I0 -->|"a valid half-day time"| RR
  I0 -->|"an invalid half-day time"| HE["Error under the fieldset; no re-read"] --> I0
  RR -->|"ok"| RK["Groups rebuilt; checkboxes and hand-chosen extents kept by name; other extents follow"] --> I0
  RR -->|"tooManyEvents (months widened)"| RX["Undecided: the worker's kept read is now a refusal"]
  RR -.->|"Hinzufügen pressed while in flight"| RY["Undecided: icsAdd builds from the new read"]
  I0 -->|"Hinzufügen, no type"| E1["Wähle aus, was die Termine bedeuten."] --> I0
  I0 -->|"Hinzufügen, no group checked"| E2["Undecided"]
  I0 -->|"Hinzufügen, refused by a limit"| E3["Reason at the top, focus on it"] --> I0
  I0 -->|"Hinzufügen, ok"| L2["List page, new row focused"]
  I0 -->|"Abbrechen, Escape"| L["List page, focus on the button that opened the page"]
```

### The flows with the recommendations below

```mermaid
flowchart TD
  L["List page"] -->|"Aus iCal-Datei…, picked"| RD["Live line after 0.5 s: „file“ wird gelesen…"]
  RD -->|"tooLarge, notIcs, tooManyEvents (D2)"| RR["Refusal with what to do, at the top, focus on it"] --> L
  RD -->|"no events at all (D12)"| RZ["Line at the top: no events the app can take"] --> L
  RD -->|"read"| I["Import page, focus on its heading Termine aus „file“ (D14)"]
  I --> O["Order: type · Halbtagszeiten (only with a type that has an extent and a timed group, D5) · groups in two lists, all-day and timed (D10), Umfang as a Select (D9) · Termine aus diesen Monaten (with expanded groups or events outside the window, D4) · zone · not taken, summed up (D11) · name · colour"]
  O -->|"a read option changes"| Q["Coalesced re-read; Hinzufügen disabled; old groups stay, aria-busy (D3)"]
  Q -->|"ok"| QK["Groups updated in place; live line: what changed (D6)"] --> O
  Q -->|"tooManyEvents"| QX["Error under the months; old groups stay; Hinzufügen focuses the error and sends nothing (D2)"] --> O
  O -->|"Hinzufügen"| L2["New row focused; live line"] --> L
  L2 -.->|"Weitere Quelle aus „file“… while groups not yet added remain"| I2["Import page: added groups unchecked with Schon in „name“ (D15)"]
  L -->|"Urlaub aus anderem Plan… (hint: your own leave only, D1)"| OP["Page, focus on its heading; days in this period (D17)"]
  OP -->|"same plan"| OE["Ersetzen page without name and colour; what Ersetzen keeps; notices in words (D16)"]
```

## 2. Problems

### D1 · high · "Urlaub aus anderem Plan…": nothing says it is only for the user's own leave, and a partner's plan silently frees the user's working days

**What a person meets:**
1. A couple both use restlos. The partner sends their `Partner.urlaub.json`, because restlos has no `.ics` export yet.
2. In Kalenderquellen, the user sees two add buttons. "Urlaub aus anderem Plan…" reads like exactly this case, and "Aus iCal-Datei…" needs a file they don't have.
3. They pick the partner's file; the page shows a name, a colour and "Hinzufügen".
4. Every day the partner took off is now free time that never costs in the user's plan (`file-format.md`, "Leave from another plan"). The user's own leave on those days is charged and reported as `leaveTakenInOtherPlan`. The allowance looks better than it is.

**Why it matters:** R2 found this mistake for the iCal type list, and its hint went away with that option. The button and its page now carry no explanation at all, and the result is a silently wrong plan, the thing the anti-goal "no import may guess a meaning" is meant to prevent.

**Recommendation:**
- A hint under "Urlaub aus anderem Plan…", which the button names in `aria-describedby`: "Für deinen eigenen Urlaub, den ein anderer Plan schon zählt, zum Beispiel der Plan des Vorjahres. Diese Tage kosten hier nichts." ("For your own leave that another plan already counts, for example last year's plan. These days cost nothing here.")
- The same text, plus one sentence, on the other plan's page above the name, so it is read before "Hinzufügen": "Den Urlaub einer anderen Person zeigst du mit einer iCal-Datei und „Nur anzeigen“." ("To show another person's leave, use an iCal file with "Show only".")
- Open an issue for "another person's plan as a source of type Nur anzeigen": the charged spans of `importOtherPlan` as `date` entries of an `info` source. Until the `.ics` export exists it is the only path for a couple who both use restlos.

### D2 · high · `tooManyEvents`: no text, two causes behind one code, and a refused re-read leaves nothing to add from

**What a person meets:**
- **First read:** an Outlook export of five years, 12,000 events. The dialog shows a refusal at the top of the list, but call 13 has texts only for `tooLarge`, `notIcs` and the three limits of an add. `tooManyEvents` has none.
- **Re-read:** a file reads fine with the preset months. The user sets "Erster Monat" back three years to get an old series. The re-read passes 50,000 spans or the step budget and is refused with `tooManyEvents`. The worker now keeps that refusal as its read, so a following "Hinzufügen" is answered with `failed` without a reason, and the groups on screen belong to a read that no longer exists.

**Why it matters:** the first is the most likely refusal for a work calendar. The second is exactly the case "Plan 3 result" names as the one refusal that can turn into a success, and the design leaves it open.

**Recommendation:**
- **First read refused with `tooManyEvents`:** at the top of the list, with the focus on it: "„{file}“ hat zu viele Termine für den Import. Exportiere aus deinem Kalender nur den Zeitraum, den du brauchst." (""{file}" has too many events to import. Export only the period you need from your calendar.") The dialog doesn't offer a narrower window here: with the default window already the plan's computation window, the usual cause is the 10,000 events, which no window fixes.
- **Re-read refused:**
  - The months keep the user's values, and the months' fieldset shows the error "Für diese Monate hat die Datei zu viele Termine. Wähle weniger Monate." ("For these months the file has too many events. Choose fewer months.").
  - The groups of the last successful read stay on screen, so nothing jumps.
  - "Hinzufügen" moves the focus to the first month select and sends nothing until a re-read succeeds.
- A session test: a refused re-read followed by a successful one, then `icsAdd`.

### D3 · high · Re-reads: every arrow key in a select re-reads a 5 MB file, and "Hinzufügen" during a re-read builds from the wrong read

**What a person meets:**
1. The months are four native selects (the custom part of `PeriodFields`) and the zone is a select. In Firefox, Up and Down on a closed select fire `change` per key, as R8 found for colours.
2. Moving "Erster Monat" from Januar 2027 to Oktober 2026 takes a month change and a year change. With the arrow keys that is several `change` events, and the step between may be an invalid or a very wide window.
3. Each `change` sends an `icsRead`. A 5 MB file at the step budget takes seconds per read.
4. The user presses "Hinzufügen" while a read runs. The worker answers the reads in order, so `icsAdd` builds from the newest read with the checkboxes of the one on screen; a group that went away makes `sourceFromIcs` throw on "a name that no group has", answered with `failed`.
5. `<input type="time">` fires `input` per typed segment ("0", "8", ":", "3", "0"), so binding the re-read to `input` reads the file five times for one time.

**Why it matters:** the design gives a re-read no pending state, no order and no trigger. Without them the page flickers, the worker queues reads, and an add can fail or add the wrong groups.

**Recommendation:**
- **Coalesce** as the previews do (`architecture.md`, "Previews"): at most one `icsRead` in flight; only the newest waiting options go after it.
- **Triggers:** a month, year or zone select re-reads when the months are valid (the first not after the last). A time field re-reads on `change`, once all four times are valid (D7).
- **While a read runs:**
  - The groups of the last read stay, with `aria-busy="true"` on their list.
  - "Hinzufügen" is disabled, as "Übernehmen" is while Plan settings applies.
  - After 0.5 s without an answer, the live line says "Die Datei wird neu gelesen…" ("Reading the file again…"). The first read gets the same on the list page: "„{file}“ wird gelesen…" (""{file}" is being read…").
- **Focus:** the groups are a keyed `{#each}` by name, so a re-read never re-creates the control that has the focus. The focus stays in the field the user changed.

### D4 · high · The months fieldset tells the user something false, and multi-year files lose events without the hint

**What a person meets:**
- **The KMK user:** a file with the school holidays from 2025 to 2030, all-day, no repeats, imported into a plan for 2027. The read window is 2027 with 60 days on each side, so every break outside it is skipped as `outsideWindow`. No group is `expanded`, so the months fieldset doesn't show, and neither does its hint "Verlängerst du den Plan später, importiere die Datei noch einmal.". Next year the user extends the plan in Plan settings, and the school holidays of 2028 are simply missing.
- **The Outlook user:** the fieldset shows because one series is irregular. Its legend says "Unregelmäßige Wiederholungen eintragen" and its hint "Gilt nur für Termine, die sich unregelmäßig wiederholen". Narrowing the months also drops every single event outside them, which the hint says it doesn't do.
- **The preset:** the fieldset is preset in whole months ("the plan period with 60 days on either side"), while the first read without `from`/`to` used the computation window in days. The first re-read with untouched fields can already change the groups.

**Why it matters:** the window decides which events end up in the source, for every file. The design says only how it treats repeats ("Plan 3 result": `from`/`to` don't clip matches). The anti-goal "no edit may lose leave silently" applies in spirit: the user loses calendar days without being told.

**Recommendation:**
- **Rename the fieldset** to "Termine aus diesen Monaten" ("Events from these months"), with the first and last month of `PeriodFields`' custom part only (no period radio).
- **Its hint:** "Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus. Verlängerst du den Plan später, importiere die Datei noch einmal." ("Events outside these months are not added. Regular repeats also apply beyond them. If you extend the plan later, import the file again.") It doesn't say "only these months" for the repeats, as "Plan 3 result" asks.
- **Show it** when a group is `expanded` **or** the read skipped events as `outsideWindow`. Inside it, a line counts them: "{count, plural, one {Ein Termin liegt} other {# Termine liegen}} außerhalb dieser Monate." ("{count, plural, one {One event lies} other {# events lie}} outside these months."). This line replaces the `outsideWindow` rows of the skipped list (D11).
- **The first read sends the preset months** as `from` and `to`, so what the fieldset shows is what was read.

### D5 · medium · "Halbtagszeiten" sits below the groups it changes, and shows where it changes nothing

**What a person meets:**
1. The Outlook user at 375 px picks "Nur anzeigen". The page still shows the fieldset with four time fields, a line and a hint, because a group is timed. For `info` and `paidClosure` there is no extent, so the times change nothing on this page.
2. With "Freizeit nötig", they scroll past twenty groups to the fieldset, which comes after the months and the zone, and change "Vormittag bis" to 13:00.
3. The extents of several groups change, two screens above, out of view. A screen reader user hears nothing.
4. With "Pflichturlaub" in a plan whose unit has no half days, the extent offers only "Ganzer Tag", and the fieldset is again without effect.

**Why it matters:** a control whose effect is hidden reads as broken. The rule "no control for a feature that isn't built" (`controls.md`) applies in spirit: a fieldset that does nothing on this page shouldn't show.

**Recommendation:**
- **Show "Halbtagszeiten"** only when a group is timed, the chosen type has an extent (`holiday`, `mandatory`, `needed`) and the type offers the half options (not for "Pflichturlaub" without half days in the plan).
- **Place it** directly after "Was bedeuten diese Termine?" and before the groups, so a change acts on what lies below the field. The months and the zone stay after the groups.
- **Report** the re-read in the live line (D6).

### D6 · medium · After a re-read the user doesn't learn what changed

**What a person meets:**
- A change of the times moves extents (D5). A change of the zone moves days, so `first`, `last` and the noon hints change. A change of the months adds groups, removes groups and changes counts.
- A group that appears for the first time: the design keeps choices "by name", but says nothing about a group that had none. If the user pressed "Keine" before widening the months, the new all-day groups start checked.
- A group that goes away when the months narrow and comes back when they widen again: are its choices kept?

**Why it matters:** the page changes silently in parts the user is not looking at, and a "Keine" can be undone behind their back.

**Recommendation:**
- **Live line after a successful re-read,** listing only what applies, and "Keine Gruppe hat sich geändert." ("No group changed.") when nothing did:
  - "{count, plural, one {Eine neue Gruppe} other {# neue Gruppen}}." ("{count, plural, one {One new group} other {# new groups}}.");
  - "{count, plural, one {Eine Gruppe fällt} other {# Gruppen fallen}} weg." ("{count, plural, one {One group drops} other {# groups drop}} out.");
  - "{count, plural, one {Ein Umfang folgt} other {# Umfänge folgen}} den neuen Zeiten." ("{count, plural, one {One extent follows} other {# extents follow}} the new times.").
- **New groups** start as the first read would start them, unless "Alle" or "Keine" was pressed: then they start as that button set them.
- **Choices of a group that went away** are kept for the page's lifetime and come back with it.

### D7 · medium · The half-day times' fields: a promise the session can't keep, and states the design doesn't cover

**What a person meets:**
- The hint says "Dieses Gerät merkt sich die Zeiten." Until the settings and recovery package, the times last only until the page reloads. A user who reloads finds 08:00 again.
- A cleared field has no error text.
- A time off the 5-minute step, such as 08:03, is invalid for the browser's own validity (`step="300"`), but the reader takes any whole minute. The design doesn't say whether it is an error.
- While the times are invalid, can the user still add?
- The line "Ganzer Tag: {from}–{to}" and the noon hint show times; their format in English is open.
- A user who experiments has no way back to the defaults except retyping them.

**Recommendation:**
- **Hint until the device setting exists:** "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten, bis du die Seite neu lädst." ("Events with a time are suggested as a full or half day from these. The app keeps the times until you reload the page.") The settings package switches back to the design's text.
- **Empty field:** "Gib eine Uhrzeit ein." ("Enter a time.").
- **Step:** the 5-minute step only sets the spinner's increment; any whole minute counts, and the dialog ignores the browser's `stepMismatch`.
- **Invalid times** don't block "Hinzufügen", because the source holds no times ("Plan 3 result"): the suggestions stay those of the last valid times, and the session keeps those.
- **Times** are formatted for the UI language with `Intl.DateTimeFormat` (`hour: "2-digit", minute: "2-digit"`), in German "08:00", in English as the English locale writes them.
- **Valid times count when they are entered,** also when the import is then cancelled, and the hint's "merkt sich" says so.
- **A button "Standardzeiten"** ("Default times") at the end of the fieldset sets 08:00–12:00 and 12:30–16:30. It shows only while the times differ from them.

### D8 · medium · Timed groups: the lines don't show the times, evening events get the afternoon, and two cases have no preset and no text

**What a person meets:**
- **The Kita file:** "Elternabend 19:30–21:00" starts after the afternoon's start, so it suggests "½ end". Its line says only "Termine mit Uhrzeit – prüfe, ob du dafür frei brauchst." The parent presses "Alle", picks "Freizeit nötig", and every parents' evening becomes a needed free afternoon, a problem on each working day (R5's case, still open through "Alle").
- **The line's wording** assumes "Freizeit nötig": with "Nur anzeigen" the user is asked whether they need time off for a display-only source.
- **Mixed suggestions:** a group "Berufsschule" with some events 08:00–11:30 and some 13:00–16:00 has a suggestion per span but none for the group (`suggested` absent), and no `offHalf`, because each span suggests something. When the user checks it, the extent has no preset, and the design names no line and no default.
- **Zero-length events** ("Plan 3 result"): a reminder at 12:15 has neither `suggested` nor `times`, so the noon hint has no times to name.

**Why it matters:** the times are what the user needs to decide whether a timed group belongs in the source, and the page hides them.

**Recommendation:**
- **The view carries a sample time** for every timed group: `IcsGroupView` gains `times`, the first timed event's times (as `offHalf` is chosen), absent for zero-length events.
- **The line for a timed group,** for every type: "Termine mit Uhrzeit, zum Beispiel {from}–{to}, darum nicht ausgewählt." ("Events with a time, for example {from}–{to}, so not selected."). Without times: "Termine mit Uhrzeit, darum nicht ausgewählt." ("Events with a time, so not selected.").
- **Mixed suggestions:** the line "Die Termine liegen zu verschiedenen Tageszeiten." ("The events lie at different times of day."), and the extent starts at "Ganzer Tag".
- **A zero-length event without a suggestion:** "Die Uhrzeit passt zu keinem halben Tag." ("The time fits no half day.").
- **Outside the half-day times:** the dialog plan's reader task makes an event that lies wholly before the morning's start or wholly after the afternoon's end suggest nothing, with the hint "Uhrzeit {from}–{to} liegt außerhalb der Halbtagszeiten." ("The time {from}–{to} lies outside the half-day times."). `ical-import.md`, "Suggestions", changes with it.

### D9 · medium · "Umfang" as three radios per group makes the page long at 375 px

**What a person meets:**
- A Kita file with eight all-day groups, "Freizeit nötig". Each checked group gets a fieldset "Umfang" with three radio rows. On a phone with a coarse pointer each row is 2.5rem high (`controls.md`, tap targets), so eight groups add about 32 rows, roughly 80rem, to a page that already holds the type's five options with hints.
- "Halber Tag, nachmittags" doesn't fit beside a legend in the row layout at 21rem, so the column layout is the only one left.
- **Pflichturlaub without half days:** the extent is a group with one radio, "Ganzer Tag".

**Recommendation:**
- **The extent is a `Select`** "Umfang" ("Extent") under each checked group's line, with the three options. It is one line and one Tab stop at every width. The colour problem of R8 doesn't apply: the options are words, and a change of the page's state costs no undo step.
- **Pflichturlaub without half days:** no extent control; one line above the groups: "In diesem Plan gibt es keine halben Tage: Pflichturlaub zählt hier immer als ganzer Tag." ("This plan has no half days: mandatory leave always counts as a full day here.").

### D10 · medium · A work calendar gives hundreds of groups in one list, and a repeat reads as one event

**What a person meets:**
- An Outlook export holds a year of meetings, each with its own `SUMMARY`: 300 groups, all timed and unchecked, sorted by first day and mixed with the few all-day groups the user wants ("Betriebsausflug", "Brückentag").
- "Alle" checks all 300.
- A weekly "Jour fixe" all year reads "1 Termin · 6. Jan. 2027 – 29. Dez. 2027", because `count` counts a repeat once.

**Recommendation:**
- **Two lists** when the read has both kinds: "Ganztägige Termine" ("All-day events") first, then "Termine mit Uhrzeit" ("Events with a time"), each a list with its own "Alle" and "Keine". With one kind there is one list and no heading.
- **The group's line** says when it repeats: "{count, plural, one {Ein Termin} other {# Termine}}{repeats, select, yes {, wiederholt sich} other {}} · {first} – {last}" ("{count, plural, one {One event} other {# events}}{repeats, select, yes {, repeats} other {}} · {first} – {last}"). `IcsGroupView` gains `repeats`, true when the group has a simple or an expanded repeat.

### D11 · medium · The skipped list: no texts, and it can be the longest part of the page

**What a person meets:**
- `skipped` has one row per reason **and name**. A KMK file for six years with names such as "Herbstferien 2029 Bayern" gives about 30 `outsideWindow` rows, between the groups and the name field the user still has to reach.
- The design names no text for any reason.

**Recommendation:**
- **A heading and a sum:** "Nicht übernommen" ("Not added") with one line per reason, the names after it only for `badDate` and `tooLong`, at most five, then "und {n} weitere" ("and {n} more"):

  | Reason | German | English |
  | --- | --- | --- |
  | `todo` | "{count} Aufgaben" | "{count} tasks" |
  | `journal` | "{count} Notizen" | "{count} journal entries" |
  | `noDate` | "{count} Termine ohne Datum" | "{count} events without a date" |
  | `cancelled` | "{count} abgesagte Termine" | "{count} cancelled events" |
  | `badDate` | "{count} Termine, die die App nicht lesen kann: {names}" | "{count} events the app can't read: {names}" |
  | `outOfRange` | "{count} Termine vor 1583 oder nach 9999" | "{count} events before 1583 or after 9999" |
  | `tooLong` | "{count} Termine, die länger als ein Jahr dauern: {names}" | "{count} events longer than a year: {names}" |

  Each count gets its plural forms.
- **`outsideWindow`** goes to the months fieldset's line (D4), not here.
- **Place:** after the name and the colour, the last part before the actions, so the parts the user must fill don't sit below it.

### D12 · medium · Three outcomes with no text: no events, no group checked, and no room for another source

**What a person meets:**
- **No events:** a file with only tasks, only cancelled events, or only events far outside the plan. The read succeeds with zero groups. The design shows an import page with nothing to check.
- **No group checked:** the user presses "Keine", then "Hinzufügen". `sourceFromIcs` throws "without a choice", answered with `failed` without a reason.
- **50 sources:** the user goes through the whole import, then reads "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine.".

**Recommendation:**
- **No groups and nothing outside the window:** no import page. At the top of the list, with the focus on it: "In „{file}“ gibt es keine Termine, die die App übernehmen kann." (""{file}" has no events the app can add."), followed by the sum of D11.
- **No groups, but events outside the window:** the import page with the months fieldset (D4) and the line "In diesen Monaten gibt es keine Termine." ("There are no events in these months.") in place of the groups.
- **No group checked:** under the groups, "Wähle mindestens eine Gruppe." ("Choose at least one group."); "Hinzufügen" moves the focus to the first group's checkbox and sends nothing.
- **50 sources:** the two add buttons are disabled, and a line under them, which both name in `aria-describedby`, says "Ein Plan hat höchstens 50 Kalenderquellen. Entferne eine, um eine neue hinzuzufügen." ("A plan has at most 50 calendar sources. Remove one to add a new one.").

### D13 · medium · The limit refusals advise a control that may not be on the page

**What a person meets:** the entries and source-day refusals end with "… oder einen kürzeren Zeitraum für Wiederholungen". For a file without expanded groups and without events outside the window, the months fieldset doesn't show (D4), so there is no such period. Narrowing the months doesn't lower the source days of simple repeats either: their matches reach past the months.

**Recommendation:** the second half of the advice shows only while the months fieldset shows:
- with it: "… Wähle weniger Gruppen oder weniger Monate." ("… Choose fewer groups or fewer months.");
- without it: "… Wähle weniger Gruppen." ("… Choose fewer groups.").

For the source days, add "oder entferne eine andere Kalenderquelle" ("or remove another calendar source"), since the limit counts all sources together.

### D14 · medium · Page changes have no focus target and no heading

**What a person meets:** the design gives the dialog's heading the focus on open and defines the focus after Cancel and after an add. It says nothing about where the focus goes when the import page or the other plan's page appears, or what heads them. A screen reader user who picked a file hears nothing, and the focus may stay on a button that went away.

**Recommendation:**
- Each page has a level-3 heading with `tabindex="-1"` that takes the focus when the page shows, as New's pages do:
  - the import page: "Termine aus „{file}“" ("Events from "{file}""), which is also "the file's name" of call 13;
  - the other plan's page: "Urlaub aus „{file}“" ("Leave from "{file}"").
- The dialog's title stays "Kalenderquellen" on every page.
- Cancel and Escape give the focus back to the button that opened the page: "Aus iCal-Datei…", "Weitere Quelle aus „{file}“…" or "Urlaub aus anderem Plan…".

### D15 · medium · "Weitere Quelle aus „{file}“…" re-offers what was just added

**What a person meets:**
1. The Kita file has "Schließtag" and "Elternabend". The parent imports "Schließtag" as "Freizeit nötig", named "Kita".
2. "Weitere Quelle aus „Kita.ics“…" shows the import page again. "Schließtag" is all-day, so it starts checked again, and the same-name notice says "„Kita“ enthält vielleicht schon Termine aus dieser Datei.", with the name preset to "Kita" a second time.
3. The parent checks "Elternabend", picks "Nur anzeigen", and adds. The Kita's closing days are now in two sources, and two sources are named "Kita".

**Recommendation:**
- On a second pass, a group added from this file in this dialog starts unchecked with the line "Schon in „{name}“" ("Already in "{name}"").
- The same-name notice doesn't show on a second pass: the group lines say more.
- The name starts as "{calendar} – {type}", such as "Kita – Nur anzeigen", following the chosen type until the user edits the name.
- The button shows only while the file has groups that weren't added in this dialog.

### D16 · medium · The other plan's "Ersetzen" page: what it replaces, fields it ignores, and notices in file terms

**What a person meets:**
- "Diesen Plan zeigt schon „Urlaub 2026“." and a primary "Ersetzen". Many will read "replace" as replacing their own plan, or the source's name and colour too.
- The page shows the name and colour fields of call 13, but Ersetzen keeps the source's name, colour and place (call 8). What the user types there is dropped.
- `differentPlan` can't occur (see the facts at the top), yet it is listed as a notice to show.
- `olderRevision` and `outdatedCopyOfCurrent` have no text. Their meaning ("revision", "copy of the current plan") is file-format language.

**Recommendation:**
- **The line above "Ersetzen":** "Diesen Plan zeigt schon „{name}“. „Ersetzen“ übernimmt den Urlaub aus dieser Datei in „{name}“; Name, Farbe und Platz bleiben." (""{name}" already shows this plan. "Replace" puts the leave from this file into "{name}"; its name, colour and place stay."). "Ersetzen" names it in `aria-describedby`.
- **No name and colour fields** on the Ersetzen page.
- **`differentPlan`:** no text and no UI; a code comment says why.
- **`olderRevision`:** "Diese Datei ist ein älterer Stand als der, den „{name}“ zeigt. Ersetzt du, zeigt „{name}“ den älteren Urlaub." ("This file is an older version than the one "{name}" shows. If you replace, "{name}" shows the older leave.").
- **`outdatedCopyOfCurrent`**, on both pages: "Diese Datei enthält deinen Urlaub aus diesem Plan auf einem älteren Stand. Öffne sie und ersetze dort diese Quelle, sonst zählt ein Tag vielleicht doppelt oder gar nicht." ("This file holds your leave from this plan in an older version. Open it and replace that source there, or a day may count twice or not at all.").
- The notices sit above the actions in the note style of the Plan settings warnings, and the primary names them in `aria-describedby`.

### D17 · medium · The other plan's page: refusals without texts, and a plan that adds nothing visible

**What a person meets:**
- **Refusals:** only "Das ist dieser Plan selbst." has a text. A rule set (`notAPlan`), a file the reader refuses (not JSON, too large, another app's JSON) and a plan with more than 2000 charged spans (`limitExceeded`) get nothing. An `.urlaub.json` picked through "Aus iCal-Datei…" gets "Das ist keine iCal-Datei (.ics).", which doesn't say where it belongs.
- **No overlap:** the user picks the plan of 2024 for a plan of 2027. The add succeeds, but no day of it lies in the computation window. The legend lists only sources with a day in the period, so nothing on screen changes.

**Recommendation:**
- **Texts,** at the top of the list with the focus on them:
  - `notAPlan`: "Das ist ein Regelwerk, kein Plan. Wähle eine Plandatei (.urlaub.json)." ("This is a rule set, not a plan. Choose a plan file (.urlaub.json).");
  - the reader's refusals: the Open dialog's refusal texts for the same codes, so a file reads the same way everywhere;
  - `limitExceeded`: "Dieser Plan hat zu viele Urlaubsabschnitte für eine Kalenderquelle, höchstens 2000." ("This plan has too many leave spans for one calendar source, at most 2000.").
  - `notIcs` for a file named `*.urlaub.json`: "Das ist keine iCal-Datei (.ics). Einen Plan fügst du mit „Urlaub aus anderem Plan…“ hinzu." ("This isn't an iCal file (.ics). Add a plan with "Leave from another plan…".").
- **Days in this plan:** the worker's answer carries the number of its days in the current computation window, and the page shows "{count, plural, =0 {Kein Tag davon liegt} one {Ein Tag davon liegt} other {# Tage davon liegen}} im Zeitraum dieses Plans." ("{count, plural, =0 {None of these days lies} one {One of these days lies} other {# of these days lie}} in this plan's period.").

### D18 · medium · Result texts: half of the list actions have none, colour changes would talk twice, and the reference says the opposite

**What a person meets:**
- Call 15 gives the undo nouns, the move line and the need add. It gives no live-line result for a rename, showing or hiding, a removal (R10's text didn't reach the design), a plain add or a replacement.
- Arrow keys in the colour radios choose a colour per key. If each writes the live line, a screen reader says the radio's name and then "Farbe von „Kita“ …", per key.
- `screen-sizes.md`, "Hint line", says a source edit clears the hint line's result and undo of a source step gets the plain text.

**Recommendation:**
- **Texts,** each ending with `{tail}` as call 15 says:

  | Case | German | English |
  | --- | --- | --- |
  | add | "„{name}“ hinzugefügt. {tail}" | "Added "{name}". {tail}" |
  | replace | "„{name}“ ersetzt. {tail}" | "Replaced "{name}". {tail}" |
  | remove | "„{name}“ entfernt. {tail}" | "Removed "{name}". {tail}" |
  | rename | "„{old}“ heißt jetzt „{name}“. {tail}" | ""{old}" is now called "{name}". {tail}" |
  | show | "„{name}“ wird im Kalender gezeigt. {tail}" | ""{name}" is shown in the calendar. {tail}" |
  | hide | "„{name}“ ist im Kalender ausgeblendet. {tail}" | ""{name}" is hidden in the calendar. {tail}" |

- **Colour changes** write nothing to the live line; the chosen radio announces itself. The hint line after the close shows the last text the live line had.
- **The reference** `screen-sizes.md` changes in the same plan: a source edit states its result, and undo and redo of a source step name it.

### D19 · medium · The ninth colour radio: it goes away under the arrow keys and looks like another slot

**What a person meets:**
1. A source from a file has `{ "rgb": "#1a7f37" }`. Its panel shows nine radios, the ninth checked.
2. A keyboard user presses Down once to look: that chooses "Farbe 1", and the ninth radio disappears at once. Up can't return to it, and undo is out of reach inside the dialog.
3. The own colour is drawn as the accent of the source's place (`colors.md`), so the ninth swatch looks exactly like one of the eight.

**Recommendation:**
- The ninth radio stays until the dialog closes, so the user can go back to it.
- Its label says what the user sees: "Farbe aus der Datei, gezeigt wie Farbe {n}" ("Colour from the file, shown like colour {n}"), with {n} the slot of its place.

### D20 · low · Move buttons: a keyed move drops the focus

**What a person meets:** the rows are a keyed `{#each}`. A move re-inserts a row's DOM nodes, and a browser drops the focus from a node it re-inserts, so "the focus stays on the pressed button" fails without code for it.

**Recommendation:** after each move, the dialog focuses the moved row's pressed button again, or the other move button when the pressed one is now disabled, by the row's id after the update (`tick`). The e2e test presses "Nach oben" twice from the second row with the keyboard.

### D21 · low · The zone control is unspecified

**Recommendation:**
- A `Select` "Zeitzone für Termine mit Uhrzeit" with the zones of `Intl.supportedValuesOf("timeZone")`, which the Firefox ESR has, sorted, labelled with their IANA names, plus the device's zone when the list lacks it.
- The hint: "Termine mit Uhrzeit liegen an dem Tag, auf den sie in dieser Zeitzone fallen. Ändere sie nur, wenn der Kalender für einen anderen Ort gilt." ("Events with a time lie on the day they fall on in this time zone. Change it only if the calendar is for another place.").
- Its re-reads follow D3.

### D22 · low · Escape in the remove confirmation

**What a person meets:** the confirmation replaces the panel's actions, with the focus on "Abbrechen". On the list page Escape closes the dialog, so Escape in the confirmation would close the dialog, not cancel the removal.

**Recommendation:** Escape inside the confirmation is its "Abbrechen": the panel comes back with the focus on "Bearbeiten", and the dialog stays open. A second Escape closes the dialog, as in the name field (R7).

### D23 · low · Adding "Pflichturlaub" doesn't say what it costs

**What a person meets:** a mandatory-leave source charges the allowance on every working day it covers. The result line shows only the days left, and undo is out of reach until the dialog closes.

**Recommendation:** for "Pflichturlaub", the add's result names the cost: "„{name}“ hinzugefügt. Er kostet {cost} vom Kontingent. {tail}" ("Added "{name}". It costs {cost} of the allowance. {tail}"), with {cost} as the panel writes amounts, from the state before and after the add.

### D24 · low · Changing the type loses hand-chosen extents

**What a person meets:** the user sets two groups to "Halber Tag, vormittags" under "Freizeit nötig", tries "Nur anzeigen" (the extents go), then goes back to "Freizeit nötig". The design doesn't say whether the two extents come back.

**Recommendation:** each group's checkbox and hand-chosen extent are page state independent of the type. A type without an extent hides them, and a type with one shows them again as they were. With the arrow keys in the type radios, the extents then appear and go without losing anything.

## 3. What is fine as designed

- **One type per source, asked once with a hint per option and no preselection** (R1, R2), and "Hinzufügen" with no type showing "Wähle aus, was die Termine bedeuten.". The extents only for `holiday`, `mandatory` and `needed`, worded by what is free or taken.
- **All-day groups checked, timed groups unchecked** with a reason: the right default for a KMK file, which then needs only the type and "Hinzufügen" (about ten Tab stops at any width).
- **Choices kept by group name across a re-read,** with hand-chosen extents kept and the others following the suggestions.
- **The zone and the months only when needed:** a school-holiday file never shows them (with D4's added condition for multi-year files).
- **The source stores no clock times** and the builder ignores them: the half-day times only preset.
- **The period can't change while the dialog is open** (the dialog is modal, and undo, redo and Plan settings are out of reach), and the kept read lives only for the dialog. The rule "a period change re-reads the kept text" then guards only the session, and its tests are enough.
- **The list page:** a checkbox and "Bearbeiten" per row, one open row, the add buttons above the rows, the in-row remove confirmation with the focus on "Abbrechen" and the focus after a removal (R6, R10).
- **"Im Kalender zeigen"** with the hint that a hidden source still counts (R11).
- **The move buttons' focus rule and the line-style hint** (R9), with D20 for the code.
- **The live line under the heading, empty on open,** and the hint line after the close showing the last result without announcing it (R3).
- **The new row taking the focus on its checkbox** after an add, and undo of an add from the main screen as "Rückgängig: Hinzufügen von „{name}“. {tail}".
- **The empty state's paragraph** naming where school holidays come from and the later path (R15).
- **"Ersetzen" instead of a second copy** of the same plan, keeping id, name, colour and place (with D16's wording).
- **Escape stepping back one page** and "Abbrechen" on the import page discarding without asking: the file is still there through the picker, and nothing reached the plan.
- **Drops ignored** while the dialog is open, as during every modal dialog other than the Open dialog.
