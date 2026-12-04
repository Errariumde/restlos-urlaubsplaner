<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The calendar

The main screen shows the plan period as a calendar. Leave is planned on its days with the mouse, touch or the keyboard. The allowance panel beside or above the calendar shows what the leave costs and which days have a problem.

## Views {#views}

The calendar has two views: {ui:toolbar.view.tiles} and {ui:toolbar.view.columns}. The toolbar's view switch chooses the view, and so does {shortcut:view}. {ui:toolbar.view.tiles} is the default.

- Both views start each week on the week start of the plan's country, Monday for Germany.
- Both share the selection, the keys and the gestures, and both open the same [day detail](day-detail).
- Switching the view keeps the focused day and scrolls it into view. An open day detail closes first.

**{ui:toolbar.view.tiles}:** one tile per month, like a calendar sheet. A tile has a title row with the month and the year, a row of weekday abbreviations and one row per week. Days outside the month are empty cells.

**{ui:toolbar.view.columns}:** one column per month and one row per day of the month, 1 to 31.

- A month with fewer days leaves its last rows empty.
- The header row names each month, and the year too when the period spans more than one calendar year. A row after the last one repeats the month names.
- The column {ui:calendar.dayColumn} stays in place while the months scroll sideways.
- Every cell shows its day number and its weekday abbreviation.

**{ui:toolbar.align}:** this checkbox aligns the month columns by weekday. It is off by default, and the toolbar shows it only while the month columns show. {shortcut:align} turns it on and off there. Aligned, each month moves down so that its first day lies on the row of its weekday. Every weekday then lies on the same rows in every month, and the day column, headed {ui:calendar.weekdayColumn}, shows the weekday abbreviations.

**{ui:toolbar.weeks}:** this checkbox shows and hides the calendar weeks in both views, and so does {shortcut:weeks}. It is on by default. A calendar week follows ISO 8601: it has the number of its Thursday.

- In the month tiles, the week numbers stand in a narrow column headed {ui:calendar.weekShort} at the start of each tile.
- In the month columns, the cell of each week's first day carries a marker with the week's number. The period's first day carries the marker of the week that runs into it.

This device remembers the view and both checkboxes. The plan file doesn't hold them.

### Widths

How many months show at once depends on the width of the calendar area. With the browser's default text size, 1rem is 16 px. A larger text size moves each width to a wider window.

| Calendar area | {ui:toolbar.view.tiles} | {ui:toolbar.view.columns} |
| --- | --- | --- |
| 68.75rem (1100 px) and wider | 4 months per row | all columns that fit, at least 13; more scroll sideways |
| 50rem to 68.75rem | 3 months per row | the columns scroll sideways |
| 32.5rem to 50rem | 2 months per row | 6 columns visible |
| narrower than 32.5rem (520 px) | 1 month per row | 3 columns visible |

The calendar area is the main screen less the allowance sidebar and its own padding. A main screen of 68.75rem (1100 px) therefore shows the views of the row 32.5rem to 50rem. A main screen narrower than 32.5rem has the compact toolbar. There the view switch shows only its icons, and {ui:toolbar.weeks} and {ui:toolbar.align} sit in the menu {ui:toolbar.more}.

## Day cells

A day cell shows one day. Its tooltip, also its name for screen readers, says in words what the cell draws. The [day detail](day-detail) shows everything else about the day.

**Background:** the day's required work.

- A working day has the working-day colour.
- A weekend has the weekend colour with a hatch, a public holiday the holiday colour with dots.
- A day off for another reason, such as a paid closure, has the weekend colour with a crossed hatch.
- A day with part of its work free is split along its diagonal. The work block lies at the start of the day unless the free time lies there.
- A day that a holiday calendar frees, wholly or in part, shows as a holiday. A holiday with a full day of required work shows as a working day.

If the day types are hard to tell apart, the color scheme {ui:settings.scheme.contrast} in the settings draws them with strong patterns ([Colors](colors)).

**Fill:** own leave is blue, and mandatory leave has stripes. A kind fills the cell when it is the day's only leave and no work is left. Otherwise each share lies on the diagonal where it lies in the day, with an area of its share of the cell. Own leave shows only where no mandatory leave lies.

**Border:** a dashed border marks leave from another plan. It costs nothing in this plan.

**Lanes:** a thin bar for each visible [calendar source](calendar-sources) with an entry on the day.

- In the month tiles the lanes lie at the bottom of the cell. In the month columns they stand upright at the end of the cell.
- Each source has its own colour and line style. Consecutive days of a source join into one bar.
- A cell has up to three lanes. A source that finds no free lane shows a "+" in the top corner instead.
- If source colors look alike, the color scheme {ui:settings.scheme.cvd} helps.

**Marks:** a ring marks today, an outline the focused day, and other rings the selected days and the day under the pointer. While dragging, the cells show the days that would change.

Every cell shows its day number. A day with a problem has its day number on a filled box ([Problems](#problems)). A day with a note or with required work changed by hand has a small triangle in its top corner at the start; the [day detail](day-detail) shows the note and the change. The legend of the allowance panel names the marks that the calendar draws, apart from the "+" of the lanes ([Allowance](#allowance-bar)). Where public holidays and day rules come from is in [Holidays and day rules](day-rules).

## Marking leave {#marking}

Every action of the calendar changes only own leave, and only on days in the plan period. Mandatory leave changes only with its day rule or calendar source.

**Mouse:**

- **Click:** a day with own leave loses it. Any other day gets a full day, where the rules below allow one.
- **Shift-click:** sets full days from an anchor to the clicked day. The anchor is that of the keyboard's selection, else the day last clicked or tapped, else the focused day.
- **Drag:** from one day to another paints a range. A drag that starts on a day with own leave removes leave, and any other drag sets full days. Releasing applies the range. {shortcut:endSelection} ends the drag without a change.
- **Near an edge:** a drag held near an edge of the visible calendar scrolls it, faster the closer it is.
- **Week number:** a click sets full days on the week's seven days, also those of the neighbouring month. When that changes no day, it removes the week's own leave instead.

While a drag goes on, the hint line shows what the range would do: the working days that change, the cost, the stretch off that holds the first changed day, and the allowance left.

**Touch:** a tap works like a click, on a day or a week number. A finger that moves more than 10 px scrolls the page and plans nothing. Ranges on a touch screen need the [selection mode](#selection).

**Keyboard:** the calendar is one Tab stop. The movement keys move the focus from day to day ([Calendar](keyboard-shortcuts#calendar)). On the focused day, or on the [selection](#selection) when there is one:

- {shortcut:toggle} sets full days on the selection. Without a selection, it works like a click on the focused day.
- {shortcut:half} sets half days.
- {shortcut:remove} removes own leave.

More keys: [Calendar](keyboard-shortcuts#calendar).

{shortcut:detail}, a right-click and a long press open the day's [detail](day-detail).

**Full days:** a day changes only if it has required work and some of the work is still free of mandatory leave and other plans' leave.

- Without other leave on the work, the day gets a full day, and a half day becomes a full day.
- A day with half a day of required work also gets a full day, and it costs half a day.
- Beside mandatory leave or another plan's leave, own leave covers all the work they leave free, from an edge of the day. Work left free on both sides of such leave leaves the day unchanged.
- A day with own leave whose work leave of any kind covers wholly counts as set, and stays as it is.

**Half days:** the same conditions hold, with these differences.

- Without other leave on the work, the half day lies at the end of the day. When the end half has no work, it lies at the start.
- Beside mandatory leave or another plan's leave, own leave covers at most half a day of the work they leave free, from the same edge.
- A day that counts as set still gets the half day. On a 24 December whose work stops at noon, {shortcut:half} turns a full day into the morning.
- {shortcut:half} never books half a day that frees no work.

**Removing** takes all own leave off the days, whatever its share.

The actions of the calendar and of the selection bar set full days and half days. The day detail's [leave bar](day-detail#leave-bar) sets leave in parts of the plan's smallest leave unit. A plan has no half days when half a day is no multiple of its smallest leave unit, such as 1 day. There {shortcut:half} changes nothing, and the hint line says so. Why a day costs what it costs is explained in [How restlos counts leave](counting).

**Results:** a day that wouldn't change is left alone, so the hint line counts only real changes. After every change, the hint line states the result, then the allowance left, or how far the plan is over the allowance. Each click, range or action key is one change and one undo step. One that changes nothing adds no undo step. {shortcut:undo} undoes the last change, and {shortcut:redo} redoes it. While a change is being applied, the calendar ignores new presses and the action keys. The movement keys still work.

## Selection {#selection}

A selection holds the days that the next action changes.

**Keyboard:** {shortcut:extend} grows the selection from its anchor. A movement key alone ends it, and so do {shortcut:endSelection} and a press with the mouse. {shortcut:toggle}, {shortcut:half} and {shortcut:remove} act on the selection and end it. Only {shortcut:half} in a plan without half days changes nothing and keeps it. A week is planned by selecting it and pressing one of these keys.

**Selection mode:** the toggle button {ui:toolbar.select} in the toolbar turns it on and off. The button shows on a touch screen, on a main screen narrower than 50rem (800 px) and while the mode is on. In the selection mode:

- A drag selects the days from its start to the day under the finger or the pointer.
- A tap selects its day. A second tap makes its day the last day of the range. A third tap starts a new selection.
- A tap on a week number selects the week's days with required work in the plan period, from the first to the last.
- A long press still opens the day's detail.
- Only the day cells take the finger. The headers, the day column and the gaps still scroll the page.
- The hint line shows what full days on the selection would do.

**Selection bar:** in the selection mode, it sticks to the bottom of the window, and the hint line moves into it. Without a preview or a result, the hint line says {ui:selection.prompt}. At its end, {ui:selection.exit} leaves the mode and drops the selection.

The bar's actions:

- {ui:selection.full}, {ui:selection.half} and {ui:selection.remove} change the selected days by the rules of [Marking leave](#marking). They end the selection, and the mode stays on.
- {ui:selection.clear} ends the selection without a change.
- Without a selection, the actions are unavailable. In a plan without half days, the selection bar has no {ui:selection.half}.

Nothing changes until an action applies the selection. {shortcut:endSelection} clears the selection, and with nothing selected it leaves the mode. While a day detail is open, {shortcut:endSelection} goes to the detail instead.

## Allowance {#allowance-bar}

The allowance panel {ui:allowance.label} shows the plan's allowance and what the leave in the calendar costs. On a main screen of 50rem (800 px) and wider, it is a sidebar beside the calendar. On a narrower one, it is a compact bar at the top.

The panel shows, from top to bottom:

1. the figures {ui:allowance.allowance}, {ui:allowance.planned} and {ui:allowance.remaining};
2. the bar;
3. the [problems](#problems), while there are any;
4. {ui:allowance.stretches}, the stretches off;
5. {ui:allowance.years};
6. {ui:legend.heading}.

**Figures:** a figure with a part of a day shows it as a fraction, such as 2½. A negative remaining figure has a minus sign and the overdraft colour. The panel has no field for days carried over from the previous year.

**The bar:** its fill, in the colour of full-day leave, shows what is planned, up to the allowance. A tick marks the end of the allowance. The bar's full width stands for the allowance, or for what is planned when that is more. Screen readers hear it as the meter {ui:allowance.bar}, with what is planned of the allowance.

- **Overdraft:** while more is planned than the allowance, the part over it has stripes in the overdraft colour. A line below the bar says by how much.
- **Nothing is blocked:** leave can be planned past the allowance, and the figures and the bar follow it.

**{ui:allowance.stretches}:** each row names the first and the last day of a stretch off, its cost and its days off. A stretch that starts or ends at noon says so. Without one, the section says {ui:allowance.noStretches}.

**{ui:allowance.years}:** the days planned in each calendar year that the plan period touches. It is information only: no limit applies per calendar year.

**{ui:legend.heading}:** it names only what the calendar draws on the days of the plan period, each with a small sample:

- {ui:legend.leave}, {ui:legend.mandatory} and {ui:legend.otherPlan};
- {ui:legend.weekend}, {ui:legend.holiday}, {ui:legend.halfRequired} for required work above 0 and below a full day, and {ui:legend.free} for a day off for another reason;
- {ui:legend.problem} and {ui:legend.byHand}, the triangle in the corner;
- then each visible calendar source with an entry in the plan period, with a line in the colour and style of its lanes.

The legend ends with {ui:legend.editSources}, or {ui:legend.addSource} while the plan has no calendar source. It opens [Calendar sources](calendar-sources).

**Compact bar:** it shows the days left, the number of problems while there are any, the button {ui:allowance.details} and the bar. {ui:allowance.details} expands the rest of the panel. On a main screen narrower than 32.5rem (520 px), the details open as a bottom sheet. Otherwise they open in the compact bar, at most half the window high.

The sidebar, or the compact bar with the hint line under it, stays in view while the page scrolls.

## Problems {#problems}

A problem is something on a day that can't be right. restlos marks it and blocks nothing. A problem is:

- own leave on a day outside the plan period;
- own leave on a day without required work;
- own leave that overlaps none of the work on a day with required work, such as leave on the free afternoon of a day whose work stops at noon;
- mandatory leave from a day rule or a calendar source, on a day with required work, when a piece of it overlaps none of the work. Mandatory leave on work that another plan's leave covers is no problem;
- own leave on working time that leave from another plan also covers;
- several day rules that set the required work of the day exactly, to different values;
- time off needed that the day doesn't cover.

Apart from leave outside the plan period, only days in the plan period have problems. Each kind of problem has one sentence. For mandatory leave, the day detail and the allowance panel add the names of its day rules and calendar sources.

**In the calendar:** a day with a problem has its day number on a filled box in the overdraft colour. Its tooltip ends with the day's sentences.

**In the allowance panel:** the list of problems has its count in its heading and one row per problem, by day. A row names the day and the sentence. The row of a day in the plan period is a button:

1. It closes the details of the compact bar. The sidebar stays.
2. It scrolls the day into view and gives it the focus.
3. It opens the day's [detail](day-detail).

A day outside the plan period isn't in the calendar. Its row ends with the button {ui:allowance.removeLeave}, which removes that day's own leave as one change and one undo step. The hint line states the result, and the details stay open.

**{ui:needException.dismiss}:** the row of time off needed has this button on a second line. It takes the day out of the time-off needs of the problem, as one change and one undo step, and the problem goes. The hint line states the result, and the focus moves to the next row. The dialog [Notes and days changed by hand](notes-and-changes#exceptions) lists these exceptions and gives a day back.

**In the compact bar:** the number of problems follows the days left, in the overdraft colour. The list is in the details.

**In the day detail:** the list {ui:detail.problems} holds the sentences of the day. Time off needed has the button {ui:needException.dismiss} there too.
