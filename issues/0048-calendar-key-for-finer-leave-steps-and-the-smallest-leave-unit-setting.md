---
status: open
priority: 3
area: UI (calendar interaction, contract dialog), range rules
branch:
created: 2026-11-08
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A calendar key for finer leave steps, and the smallest leave unit in the contract dialog

## Problem

The day detail's leave bar offers the plan's smallest leave unit (`minUnit`), but everything else sets only full and half days: clicks, Space, H, Delete, drags, Shift-click, week clicks and the selection bar. In a plan in quarters, a quarter can be booked only through the detail, one day at a time. The Plan settings dialog sets `minUnit` for an open plan.

## Context

- `docs/SPEC.md`, "Finer granularity: prepared, offered only in the leave bar": "What is still missing later is also UI: a calendar key and range actions for finer steps."
- `docs/dev/en/reference/calendar-interaction.md`, "Keyboard" (Space and H) and "Range rules"; `docs/dev/en/reference/keyboard-shortcuts.md`, "Calendar".
- `src/ui/calendar/range.ts`: `changeFor` takes the action `"full"`, `"half"` or `"remove"`; `src/ui/calendar/keyboard.svelte.ts` maps the keys.
- `src/ui/calendar/leave-switch.ts`: the leave bar's parts (`partCount`) and the guards of a press, which a finer key could share.

## Acceptance criteria

- [ ] A key, and an action of the selection bar, set leave in steps of the plan's unit through the range rules, which then take a share instead of only "full" and "half"; the hint line says the result, and a step never books leave that lies only on time without work. Decide in a design which key, from which edge, and what pressing it again does.
- [x] New offers the smallest leave unit: the New dialog's step "Deine Arbeitszeit" ("Your working time") offers "Halbe Tage" ("Half days", 240 units, chosen at the start) and "Nur ganze Tage" ("Whole days only", 480 units) (`docs/dev/en/reference/new-plan.md`, "Working time").
- [x] The Plan settings dialog offers the smallest leave unit for an open plan: "Halbe Tage" ("Half days", 240 units) and "Nur ganze Tage" ("Whole days only", 480 units), and a plan's own unit that is neither, such as ¼ day, as a third option (`docs/dev/en/reference/plan-settings.md`, "Form").
- [ ] `docs/SPEC.md` ("Finer granularity"), `docs/dev/en/reference/calendar-interaction.md` ("Keyboard", "Range rules"), `docs/dev/en/reference/keyboard-shortcuts.md` ("Calendar") and the help's keyboard chapter describe both.
- [ ] e2e tests in a plan with `minUnit` `"1/4"`, in both languages.
- [x] In parts below ½, a press on a part with work of a fully booked day that also has time without work keeps the day's other parts with work booked (those on the side of the pressed part away from the time without work), whichever edge of the day the work lies at (see the notes). In quarters on 24 December (work in the morning) with own leave over the whole day, a press on "2. Viertel" leaves own ¼ at the `"start"`; in quarters on a day with ½ of work in the afternoon (free time at the start) and own leave over the whole day, a press on "3. Viertel" leaves own ¼ at the `"end"`; in thirds on 24 December with own leave over the whole day, a press on "2. Drittel" leaves own ⅓ at the `"start"`. Unit tests show all three, and it is fixed before finer steps become reachable.

## Notes

- H already follows the unit in part: in a plan in whole days it changes nothing and the hint line says so (`e2e/min-unit.spec.ts`).
- The Plan settings dialog, the contract dialog of this issue's title, offers the unit; the key is what is left.
- New delivered its part, the smallest leave unit when a plan is created, on `wp-new-plan`; the rest stays open.
- `wp-calendar-sources` delivered the Plan settings dialog's smallest leave unit, ticked above. Its Kalenderquellen dialog follows the unit too: on the iCal import page, `mandatory` offers half days only where the unit divides a half day, and otherwise says that it counts as a full day (`docs/dev/en/reference/calendar-sources.md`, "Page"). The key, the range actions, their docs and the e2e tests in quarters stay open.
- On a fully booked day with time without work, in parts smaller than ½, a press on the last part with work removed the whole booking instead of keeping the parts before it. Case: unit ¼, 24 December (work in the 1st and 2nd quarter, the afternoon free), own leave over the whole day, press "2. Viertel" ("2nd quarter"). `press` in `src/ui/calendar/leave-switch.ts` shrank a full day from the edge nearer to the pressed part, so it asked for `changeTo(2, 4)`, the 3rd and 4th quarter; that covered only time without work, so the change took the own leave away. The mirror case failed the same way (unit ¼, ½ of work in the afternoon, press "3. Viertel"), and so did thirds on 24 December with a press on "2. Drittel". A drag along the bar had the same fault: it reached from the nearer edge too. Now the press (through `freeEdge`, the edge where the day's time without work lies) and the drag (`dragEdge`) both reach from the work side on a full day with time without work, so the parts with work on that side stay booked.
