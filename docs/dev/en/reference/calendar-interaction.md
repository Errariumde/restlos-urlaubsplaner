<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar interaction

The calendar grid plans leave with the mouse, touch and the keyboard, in both [calendar views](calendar-views.md). The pointer gestures are in `src/ui/calendar/gestures.svelte.ts`, the keys in `src/ui/calendar/keyboard.svelte.ts` and `src/ui/calendar/grid-nav.ts`. Every change from the calendar grid and the selection bar goes through the [range rules](#range-rules).

While a change is being applied, the grid ignores new presses and the action keys. The movement keys still work.

## Mouse

- **Click:** a day with own leave loses it. Any other day gets a full day where the range rules allow one.
- **Shift-click:** sets full days from an anchor to the clicked day. The anchor is the keyboard selection's anchor, else the day last clicked or tapped, else the focused day. A press with the mouse ends the keyboard selection.
- **Drag:** pressing on a day and moving to another day paints a range.
  - A drag that starts on a day with own leave removes leave; any other drag sets full days.
  - While the drag goes on, the cells mark the days that would change. The hint line shows what the range would do:
    - the number of days that change ("Arbeitstage", "working days");
    - the cost;
    - the stretch off that holds the first changed day;
    - the allowance left.
  - Releasing applies the range. The hint line then states the result ([Hint line](screen-sizes.md#hint-line)).
  - Escape and a cancelled pointer end the drag without a change.
- **Edge autoscroll:** a drag held within 40 px of an edge of the visible calendar scrolls it. The closer the pointer is to the edge, the faster it scrolls; beyond the edge it scrolls at full speed. It starts once the pointer is more than 10 px from where it was pressed or over another day.
  - The top edge lies below the sticky region, the bottom edge above the selection bar.
  - Month columns that scroll sideways also scroll near their inline end, and near the day column at their inline start.
  - The range follows the day under the pointer while the calendar moves, also when the wheel scrolls it. The same holds for a drag in the selection mode.
- **Week number:** a click plans the whole week by the range rules.
- **Right-click:** opens the day's detail once the button is released. On macOS, Ctrl+click does the same.

## Touch

- **Tap:** works like a click on a day or a week number.
- **Long press:** a finger that rests on a day for 500 ms, moving at most 10 px, opens the day's detail. Lifting it then changes nothing.
- **Swipe:** a finger that moves more than 10 px scrolls the page and plans nothing.

Ranges need the selection mode. The toolbar's toggle button "Auswählen" ("Select") turns it on and off. The button shows on a touch screen (`pointer: coarse`), on a main screen narrower than 50rem and while the mode is on.

In the selection mode:

- A drag selects the days from its start to the day under the pointer. This holds for a finger, a mouse and a pen.
- A tap selects its day. A second tap makes its day the last day of that range; a third tap starts a new selection.
- A tap on a week number selects the week's days with required work in the plan period, from the first to the last.
- A long press on a day still opens its detail.
- Only the day cells take the finger (`touch-action: none`). The headers, the day column and the gaps still scroll the page.
- The hint line previews what setting full days on the selection would do.

The selection bar ([Always in view](screen-sizes.md#always-in-view)) holds (`src/ui/calendar/SelectionBar.svelte`):

- the hint line, with "Zieh über die Tage oder tippe den ersten und den letzten Tag an" ("Drag over the days, or tap the first and the last day") while it shows neither a preview nor a result;
- at the end of the hint line, the button "Auswahlmodus beenden" ("Exit selection mode"), which leaves the mode and drops the selection;
- the actions "Ganzer Tag", "Halber Tag", "Urlaub entfernen" and "Auswahl aufheben" ("Full day", "Half day", "Remove leave", "Clear selection").

Nothing changes until an action applies the selection. "Ganzer Tag", "Halber Tag" and "Urlaub entfernen" apply it through the range rules and end the selection; the mode stays on. "Auswahl aufheben" ends the selection without a change. Where "Halber Tag" is offered follows [Units](counting-model.md#units). Without a selection the actions are disabled, and the bar keeps its buttons and its height.

Escape clears the selection. With nothing selected, Escape leaves the mode. While a day detail is open, Escape goes to the detail.

## Double press

In the whole app, a press of the mouse, a finger or a pen does nothing when all of this holds (`src/ui/controls/double-press.ts`, `src/ui/App.svelte`):

- it comes at most 500 ms after the last press that counted, and at most 16 px from it, with no key pressed between them;
- since that press one of these happened:
  - another screen or another plan showed;
  - a [dialog](controls.md#dialogs-and-popovers) opened (`Dialog.svelte`), or the settings dialog went to another page;
  - the [open dialog](file-operations.md#opening) went on to a step with other buttons.

Reading and checking count as one step, since Cancel stays in place. A dialog that closes doesn't count. The press's pointer events, its click and its context menu reach nothing, it doesn't move the focus, and the browser's own menu doesn't come. A press elsewhere or later, a key, and a click that assistive technology makes without a pointer count. Two clicks on one day are two clicks.

## Keyboard

The calendar grid is one Tab stop (ARIA grid, roving tabindex). Week numbers are buttons for the pointer only and take no Tab stop.

The focused day of a newly shown plan or rule set is today when the period holds it, else the period's first day. When a change shows a period that no longer holds the focused day, a preview year, a period changed in Plan settings or the undo or redo of one, the focus moves to that initial day; a focused day the period still holds stays.

The table lists the movement keys. Left and Right follow the reading direction and swap in right-to-left text.

| Key | Month tiles | Month columns |
| --- | --- | --- |
| Left, Right | the previous or the next day | the same row in the previous or the next month |
| Up, Down | the same weekday a week earlier or later | the previous or the next day, stopping at the first and the last day of the month |
| PageUp, PageDown | the same day of the previous or the next month | the same row in the previous or the next month |
| Home, End | the first or the last day of the week, also in the neighbouring month | as in the tiles |
| Ctrl+Home, Ctrl+End | the first or the last day of the month | as in the tiles |

- Cmd, the meta key, works like Ctrl on every platform.
- The week starts on the week start of the plan's country data.
- A move to another month keeps the day of the month, clamped to the month's length. In the month columns aligned by weekday, it keeps the weekday row, clamped into the month.
- No key moves the focus out of the plan period. When there is no month in that direction inside it, PageUp and PageDown, and Left and Right in the month columns, leave the focus where it is.

Selection and actions:

- **Shift with a movement key:** grows a visible selection from its anchor. A movement key without Shift ends the selection.
- **Space:** sets full days on the selection. Without a selection, Space works on the focused day like a click: own leave goes, else a full day is set.
- **H:** sets half days on the selection, else on the focused day. In a plan without half days H changes nothing and the selection stays ([Units](counting-model.md#units)).
- **Delete or Backspace:** removes own leave on the selection, else on the focused day.
- **Enter or the context-menu key:** opens the focused day's detail.
- **Escape:** ends the selection.

Space, H, Delete and Backspace each make one undo step and end the selection; H in a plan without half days keeps it. Shift does not change Space, H, Delete or Backspace. With Ctrl, Alt or Cmd they do nothing. A held key acts once.

A week is planned with the keyboard by selecting it with Shift and the arrow keys, then pressing Space, H or Delete.

Undo and redo work everywhere on the main screen except in fields that take text input (text fields, select elements and editable content) and while a bottom sheet is open:

- Ctrl+Z undoes the last change;
- Ctrl+Y and Ctrl+Shift+Z redo it;
- a held key repeats.

What V and W do to the focused day is in [Calendar views](calendar-views.md).

## First steps

A new plan ([File operations, Unsaved state](file-operations.md#unsaved-state)) shows a resting text in the main screen's [hint line](screen-sizes.md#hint-line) until its first leave change, a booking (catalog key `hint.firstUse`, `src/ui/calendar/HintLine.svelte`). The selection bar's hint line keeps its own prompt.

- **Leave change:** a successful apply of leave (`app.leaveChanged` in `src/ui/state/app.svelte.ts`). It stays set until the next plan is opened or created. An undo or a redo is never the first one: the history starts afresh with the plan. Undoing or redoing that first booking doesn't bring the resting text back. Edits of calendar sources and of the plan settings, and their undo and redo, don't end the resting text.
- **What shows:** until then, the line shows a preview; else a status its live region announces, such as an undo, a redo or a settings edit; else the resting text (`lineContent` in `src/ui/calendar/hint-line.ts`). A calendar source's result, which the line shows unannounced ([Calendar sources, Dialog](calendar-sources.md#dialog)), doesn't replace the resting text. After the first leave change, the line shows its results as on any other plan.

| Variant | German | English |
| --- | --- | --- |
| Pointer | "Klicke auf einen Tag, um Urlaub einzutragen. Mit Shift-Klick oder Ziehen trägst du mehrere Tage ein." | "Click a day to book leave. Shift-click or drag to book several days." |
| Touch | "Tippe auf einen Tag, um Urlaub einzutragen. Für mehrere Tage schalte „Auswählen“ ein." | "Tap a day to book leave. To book several days, turn on Select." |
| Keyboard | "Mit Tab kommst du in den Kalender. Dort trägst du mit der Leertaste am markierten Tag Urlaub ein, mit Shift und den Pfeiltasten wählst du mehrere Tage aus." | "Press Tab to reach the calendar. There, Space books leave on the focused day; Shift with the arrow keys selects several days." |

- **The variant** follows the last input on the page (`app.lastInput`, set in `src/ui/App.svelte`): a key press other than a modifier alone gives the keyboard variant, a touch or a pen the touch variant, a mouse the pointer variant. Before any input, a touch screen (`pointer: coarse`, as for the selection mode's button in [Touch](#touch)) gives the touch variant, else the pointer variant.
- **Announced once:** the text goes into the hint line's live region a frame after the main screen's layout is known and no modal dialog is open, so screen readers announce it once per new plan (`app.restingAnnounced`). While a dialog opened with `showModal()` is open, the page behind it is inert and its live region isn't announced: the text waits and goes in a frame after the last such dialog closes. `Dialog` and `Sheet` count themselves in `modals` (`src/ui/controls/modals.svelte.ts`), `Dialog` until it gave the focus back. The focus stays on the toolbar's heading, which takes it after Create ([File operations, New](file-operations.md#new)). Once the live region has held anything else, a preview, a result, another variant or another language, the resting text shows beside the live region and is not announced again, also after a preview that ends without a change.

## A rule set on screen

A rule set has no leave ([Rule sets, On the page](rule-sets.md#on-the-page)). Every input that books or previews leave in a plan does something else (`src/ui/calendar/gestures.svelte.ts`, `src/ui/calendar/keyboard.svelte.ts`, the week buttons in `MonthTiles.svelte` and `MonthColumns.svelte`):

- **A click or a tap** on a day opens its [detail](day-detail.md), once the button or the finger is up; a tap opens it as a sheet. A long press, a right-click and Enter open it as in a plan.
- **Space** opens the day's detail, as Enter does.
- **H, Delete, Backspace, Shift with a movement key, a drag, a Shift-click and a week button** put "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." ("A rule set has no leave. Choose a day to see how much work it has.", `ruleSetNoLeave`, catalog key `hint.ruleSetNoLeave`) into the hint line. Shift with a movement key moves the focus as the key alone does, without a selection. A held key says it once.
- **A drag** draws no preview in the cells.
- **The selection mode** doesn't start: "Auswählen" doesn't show, and the selection bar never shows.

## Range rules

Every calendar action computes its changes with one function, `changeFor` in `src/ui/calendar/range.ts`: a click, Shift-click, a drag, a week number, the keys and the selection bar. The day detail's checkbox "Ganzer Tag" ("Full day") sets a full day with it too.

The rules change only own leave and only days in the plan period.

**Setting a full day** changes a day only if it has required work above 0 and some of its work is left free by mandatory leave and other plans' leave. Then:

- Without other leave on the work, the day gets a full day. A half day becomes a full day.
- A day with ½ required work gets a full day and costs ½, as 24 December does in the example plan ([Cost of a day](counting-model.md#cost-of-a-day)).
- Beside mandatory leave or another plan's leave, own leave covers all the work they leave free. It lies at the edge of the day that work reaches, directly or across time without work.
- Work left free on both sides of such leave leaves the day unchanged.
- A day with own leave whose work leave of any kind covers wholly counts as set. Setting a full day leaves it unchanged.

Example: 24 December has ½ of work in the morning, and mandatory leave covers its first quarter. That leaves the work from ¼ to ½ free. Space books ¾ at the end of the day and costs ¼.

**Setting a half day** follows the same conditions, with these differences:

- Without other leave on the work, half a day goes at the end of the day. When the end half has no work, it goes at the start.
- On 24 December, whose afternoon is free, H books the morning. That frees the whole day for ½.
- Beside mandatory leave or another plan's leave, own leave covers at most half a day of the work left free, from the same edge.
- A day that counts as set still gets the half day. On 24 December, H turns a full day into the morning.
- H never books half a day that frees no work.

**Removing** takes all own leave off every day of the range in the plan period, whatever its share.

A day that would not change is left alone, so the hint line counts only real changes. One range is one undo step. A gesture that changes nothing adds no undo step.

**Week number:** a click covers the seven days of the week from the country's week start, also days of the neighbouring month. It goes through the rules for setting full days. When that changes no day, it removes the week's own leave instead.

## Single-pointer alternatives

Every action that needs a drag has an alternative with a single pointer and no drag (WCAG 2.5.7, dragging movements):

- **A range painted with a drag:** Shift-click sets it, and clicks set or remove its days one at a time. In the selection mode, two taps and an action of the selection bar do the same.
- **A range selected with a drag in the selection mode:** two taps.
