<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Allowance display

The allowance panel shows the plan's allowance and what the leave in the calendar costs (`src/ui/allowance/AllowancePanel.svelte`). It is the sidebar or the compact bar, by the main screen's width ([Screen sizes](screen-sizes.md#breakpoints)). Both are named "Kontingent" ("Allowance").

The panel shows, from top to bottom:

1. the [figures and the bar](#totals);
2. the [problems list](problems.md#allowance-panel);
3. the [stretches](#stretches);
4. the [totals per calendar year](#totals-per-calendar-year);
5. the [legend](#legend), when the calendar draws anything in the plan period.

The compact bar shows, in this order, the days left, "{days} Tage übrig" ("{days} days left"; one day in the singular); the [problem count](problems.md#compact-bar), only while there are problems; the button "Details"; and the bar (`src/ui/screens/MainScreen.svelte`). The button expands the details: the rest of the panel, without a second bar. [Screen sizes](screen-sizes.md#breakpoints) says where the details open.

## Totals

The panel starts with three figures in days:

| Figure | German | English |
| --- | --- | --- |
| The plan's allowance | "Kontingent (Tage)" | "Allowance (days)" |
| [Planned](counting-model.md#totals) | "Geplant (Tage)" | "Planned (days)" |
| [Remaining](counting-model.md#totals) | "Übrig (Tage)" | "Remaining (days)" |

- A figure with a fraction of a day shows it as a fraction, such as "2½" (`formatDays` in `src/ui/i18n/format.ts`).
- A negative remaining figure has a minus sign and is in the overdraft colour.
- The panel has no field for days carried over from the previous year.

Below the figures, the bar shows what is planned against the allowance (`src/ui/allowance/AllowanceBar.svelte`):

- The fill has the colour of full-day leave and shows what is planned, up to the allowance.
- The bar is a meter named "Verplantes Kontingent" ("Allowance used"). Its value is what is planned, in [units](counting-model.md#units).
- Its value text is "{planned} von {allowance} Tagen geplant" ("{planned} of {allowance} days planned").

## Overdraft

The bar's full width stands for the allowance, or for what is planned when that is more (`barGeometry` in `src/ui/allowance/bar.ts`). The meter's maximum is the same amount, at least one unit.

- A tick in the text colour marks the end of the allowance.
- The part over the allowance has diagonal stripes in the overdraft colour: a pattern, not colour alone.
- While more is planned than the allowance, a warning line below the bar says by how much: "{days} Tage über dem Kontingent" ("{days} days over the allowance"). It is semi-bold (weight 600) and in the overdraft colour.
- Nothing is blocked. Leave can be planned past the allowance, and the figures and the bar follow it.
- In forced colours the bar draws in system colours: the fill in `Highlight`, the stripes in the text colour, as [Forced colours](accessibility.md#forced-colours) lists.

## Stretches

The section "Am Stück frei" ("Stretches") lists the stretches that the counting model marks as listed, in the order of their start. [Counting model, "Stretches"](counting-model.md#stretches) defines a stretch, its cost and days off, which stretches are listed and how far beyond the plan period they reach.

Each row names the first and last day, the cost and the days off:

| German | English |
| --- | --- |
| "24. Dez., ab Mittag – 2. Jan.: 4½ Urlaubstage, 9½ Tage frei" | "24 Dec, from noon – 2 Jan: 4½ days of leave, 9½ days off" |

- A stretch that starts at noon adds "ab Mittag" ("from noon") to its first day. One that ends at noon adds "bis Mittag" ("until noon") to its last day. Any other time of day shows the date alone.
- A stretch that ends at the start of a day names the day before as its last day.
- Without a listed stretch the section says "Noch nichts am Stück frei" ("No stretches yet") in muted text.

## Totals per calendar year

A table with the caption "Pro Kalenderjahr (zur Information)" ("Per calendar year (for information)") shows the [totals per calendar year](counting-model.md#totals). It has the columns "Jahr" ("Year") and "Geplant (Tage)" ("Planned (days)"), one row per calendar year the plan period touches, in ascending order, also for a year with nothing planned. No limit applies per calendar year; the table is information only.

## Legend

The legend is the panel's last section, "Legende" ("Legend") (`src/ui/allowance/legend.ts`, `src/ui/allowance/Legend.svelte`). It names only what the calendar draws on the days of the plan period. The marks come first, in this order, each once:

| Mark | Shown when a day in the plan period has | German | English |
| --- | --- | --- | --- |
| Leave | own leave in the cell's fill | "Urlaub" | "Leave" |
| Mandatory leave | mandatory leave in the cell's fill | "Pflichturlaub" | "Mandatory leave" |
| Leave from another plan | the other-plan border | "Urlaub aus anderem Plan" | "Leave from another plan" |
| Weekend | the weekend background | "Wochenende" | "Weekend" |
| Holiday | the holiday background, also on a partly free holiday | "Feiertag" | "Holiday" |
| Half working day | a partly free background: required work above 0 and below a full day | "Halber Arbeitstag" | "Half working day" |
| Day off | the background of a day off for another reason | "Arbeitsfrei" | "Day off" |
| Problem mark | a problem | "Problem" | "Problem" |
| Note or change by hand | a note or required work changed by hand (`PlanState.byHand`); a rule set has none | "Notiz oder von Hand geändert" | "Note or changed by hand" |

- Each mark has a swatch: a small cell with the frame, background and fill that the [day cell](day-cell.md#layers) draws. The problem mark's swatch is the box behind the day number, without digits; the swatch of a note or change by hand is the cell's corner triangle. The swatches are hidden from screen readers.
- The "+" that a cell draws for a source without a free lane ([Day cell, Layers](day-cell.md#layers)) has no entry: issue 0133 (the legend has no entry for the lanes' "+").
- After the marks, the legend names each visible calendar source with an entry on a day in the plan period, in the order of the plan's sources. A line in the colour and line style of the source's lanes comes before the name.
- A name given per language shows the UI language's text, else the English one, else the first one.
- In the compact bar, the legend is in the details with the rest of the panel.
- The legend ends with a text button that opens the [Kalenderquellen](calendar-sources.md) dialog with the button as the opener: "Kalenderquellen bearbeiten…" ("Edit calendar sources…", `legend.editSources`) while the plan has calendar sources, else "Kalenderquelle hinzufügen…" ("Add calendar source…", `legend.addSource`). The legend's section then shows also when it lists nothing. In the compact bar's sheet, the button closes the sheet first, and "Details" takes the focus and is the opener, so the focus goes back to it when the dialog closes (`openSources` in `src/ui/screens/MainScreen.svelte`).

## Panel headings

The headings of the problems list, the stretches, the totals per calendar year and the legend have the same font size and weight. The totals per calendar year have the table's caption as their heading. The problems heading is in the overdraft colour, the others in the text colour.
