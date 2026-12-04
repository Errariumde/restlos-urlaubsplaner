<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Problems

A problem is something on a day that can't be right. The engine reports each problem as a code with its day (`Problem` in `src/engine/counting/plan.ts`). The app marks problems and blocks nothing, as with the [overdraft](allowance-display.md#overdraft).

## Kinds

The plan reports these kinds:

| Code | Reported for |
| --- | --- |
| `leaveOutsidePeriod` | own leave on a day outside the plan period |
| `leaveWithoutRequiredWork` | own leave on a day without required work |
| `leaveOnFreeTime` | own leave on a day with required work, where the leave overlaps none of the work, such as leave on the free afternoon of 24 December ([Cost of a day](counting-model.md#cost-of-a-day)) |
| `mandatoryOnFreeTime` | mandatory leave from a day rule or a source of type Mandatory leave, on a day with required work, a piece of which overlaps none of the work, such as `mandatory` ½ at the `"end"` on a 24 December whose work stops at noon ([Mandatory leave](counting-model.md#mandatory-leave)); it names those pieces' rules (`ruleIds`) and sources (`sourceIds`). Mandatory leave on work that another plan's leave covers is not reported |
| `leaveTakenInOtherPlan` | own leave on working time that leave from another plan also covers ([Leave from another plan](file-format.md#leave-from-another-plan)) |
| `conflictingForcedRules` | several `requiredExactly` rules that match the day with different values ([Effects](day-rules-format.md#effects)) |
| `uncoveredNeed` | time off needed that the day does not cover ([Time off needed](file-format.md#time-off-needed)) |

All kinds but `leaveOutsidePeriod` apply only to days in the plan period. The engine sorts the problems by day, and the problems of one day in the order of the table.

Each kind has one sentence, the same wherever it shows (`problemText` in `src/ui/calendar/problems.ts`, the `detail.problem.*` keys of the catalogs):

| Code | German | English |
| --- | --- | --- |
| `leaveOutsidePeriod` | "Dieser Urlaub liegt außerhalb des Planzeitraums." | "This leave lies outside the plan period." |
| `leaveWithoutRequiredWork` | "Dieser Urlaub liegt auf einem freien Tag." | "This leave lies on a day off." |
| `leaveOnFreeTime` | "Dieser Urlaub liegt auf ohnehin freier Zeit." | "This leave lies on time that is off anyway." |
| `mandatoryOnFreeTime` | "Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir seine Tagesregel oder Kalenderquelle an."; with the names: "Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir an: {names}." | "This mandatory leave lies on time that is off anyway. Look at its day rule or calendar source."; with the names: "This mandatory leave lies on time that is off anyway. Look at: {names}." |
| `leaveTakenInOtherPlan` | "Dieser Urlaub steht schon in einem anderen Plan." | "This leave is already in another plan." |
| `conflictingForcedRules` | "Diese Tagesregeln widersprechen sich." | "These day rules contradict each other." |
| `uncoveredNeed` | "An diesem Tag brauchst du noch frei." | `"You still need time off on this day."` |

The [day detail](day-detail.md#detail-view) lists the sentences of its day under "Probleme" ("Problems").

The day detail and the [allowance panel](#allowance-panel) write the `mandatoryOnFreeTime` sentence with the names: each rule by its label in the UI language, by its ID when it has no label or the plan doesn't have it, then each source by its name, by its ID when the plan doesn't have it; the names are joined as a list in the UI language ("A, B and C", "A, B und C"; `problemSentence` in `src/ui/calendar/problems.ts`). The [day cell](#day-cell)'s label uses the sentence without names.

## Day cell

A day with a problem has its day number on a filled box (`src/ui/calendar/DayCell.svelte`):

- The box has the overdraft colour. The digits are bold and in the surface colour, without the halo that digits on leave have.
- A thin ring in the surface colour surrounds the box.
- The box looks the same on every background, fill and overlay, in both [calendar views](calendar-views.md). In the month columns the weekday abbreviation stays outside it.
- In forced colours the box has the text colour (`CanvasText`), the digits and the ring the background colour (`Canvas`), also on a `Highlight` fill.

The cell's label ends with the day's sentences, joined by a space (`cellLabel` in `src/ui/calendar/label.ts`):

| Problems | German | English |
| --- | --- | --- |
| one | "…, Problem: Dieser Urlaub liegt auf einem freien Tag." | "…, problem: This leave lies on a day off." |
| several | "…, Probleme: …" | "…, problems: …" |

## Allowance panel

While the plan has problems, the allowance panel shows the list "Probleme ({count})" ("Problems ({count})") above the stretches (`src/ui/allowance/AllowancePanel.svelte`). The count is the number of problems. Without problems the list is not there.

- The list has one row per problem, in the engine's order.
- A row says the day and the sentence: "13. Feb.: Dieser Urlaub liegt auf einem freien Tag." ("13 Feb: This leave lies on a day off.").
- The heading's look is under [Panel headings](allowance-display.md#panel-headings).

The row of a day in the plan period is a button with the row's text, underlined like a link. Its press (`showProblem` in `src/ui/screens/MainScreen.svelte`):

1. closes the allowance details of the compact bar, inline or in their sheet; the sidebar stays;
2. scrolls the day into view and gives it the focus;
3. opens the day's [detail](day-detail.md#opening-and-closing).

A day outside the plan period is not in the calendar, and `leaveOutsidePeriod` is its only kind. Its row ends with the button "Urlaub entfernen" ("Remove leave"), named "Urlaub entfernen, {date}" ("Remove leave, {date}") for screen readers.

- The press removes that day's own leave as one change and one undo step.
- The [hint line](screen-sizes.md#hint-line) states the result, in the allowance sheet its own live line. The allowance details stay open.
- The focus then moves to the button of the row in the removed row's place, else of the last row. Without a problem left it moves to the heading "Am Stück frei" ("Stretches").

A row of `uncoveredNeed` holds the button of the day on its first line and, on a second line, the button "An diesem Tag nicht nötig" ("Not needed on this day", `needException.dismiss`), underlined like a link. Its accessible name adds the day: "An diesem Tag nicht nötig, 3. Mai" ("Not needed on this day, 3 May", `needException.dismissOn`). The day detail offers the same button with each such problem ([Detail view](day-detail.md#detail-view)).

- **Edit:** the press sends one `needException` edit with the day and the problem's `sourceIds` (`dismissNeedEdit` in `src/ui/calendar/problems.ts`). It adds the date to the `except` of every match entry of those sources that covers the day, and removes their single-date entries of that date ([Time off needed](file-format.md#time-off-needed)). It is one change and one undo step.
- **Result:** the problem goes. The [hint line](screen-sizes.md#hint-line) says "Freizeit am 3. Mai für „Kita“ nicht mehr nötig." ("Time off on 3 May no longer needed for “Kita”."), in the allowance sheet its own live line. The allowance details stay open.
- **Focus:** it moves to the row in the dismissed row's place, there to its "An diesem Tag nicht nötig" when it has one, else to its button. Without a row there it goes to the row before, and without a problem left to the heading "Am Stück frei" ("Stretches").
- **Refusal:** an entry that would get its 401st date refuses the whole edit. The hint line says "Der Eintrag von „Kita“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“." ("The entry of “Kita” that covers this day already has 400 exceptions. Remove one of this entry's exceptions in “Notes and days changed by hand”.", `needException.refused`, the `exceptRefused` status in `src/ui/calendar/status.ts`). A file that would grow over its limit: "Mit dieser Ausnahme würde die Datei zu groß. Kürze oder lösche zuerst Notizen." ("With this exception the file would get too large. Shorten or delete notes first."). Any other refusal: "Das ließ sich nicht eintragen. Lade die Seite neu und versuche es noch einmal." ("This couldn't be saved. Reload the page and try again."). The same texts follow a refusal in the day detail. The row and the focus stay. The dialog lists the entry's exceptions outside the plan period too, so one of them can go ([Notes and days changed by hand](notes-and-changes.md#remove)).
- **Taking it back:** undo, or the exception's row in the dialog [Notes and days changed by hand](notes-and-changes.md#remove).

## Compact bar

While the plan has problems, the [compact bar](allowance-display.md) shows their count after the days left, semi-bold (weight 600) and in the overdraft colour (`src/ui/screens/MainScreen.svelte`):

| German | English |
| --- | --- |
| "1 Problem", "{count} Probleme" | "1 problem", "{count} problems" |

The list is in the allowance details.
