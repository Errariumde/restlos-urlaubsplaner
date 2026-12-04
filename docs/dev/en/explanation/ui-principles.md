<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UI principles

restlos has one screen with a switchable calendar view and an allowance display that is always visible. Every action shows its cost at once. Nothing is blocked, and overdraft is only marked.

Two more principles:

- Nothing that doesn't look like a button is one, and no control shows only on hover ([Buttons](../reference/controls.md#buttons)).
- A feature that isn't built yet is left out, not shown as a control that doesn't work ([Controls, icons and fonts](../reference/controls.md)). The start screen offers only "View example" while Open file and New are not built. The overdraft line has no disabled placeholder for "Change allowance", which is planned.

On time without work, the leave bar of the day detail draws mandatory leave and another plan's leave as fixed blocks of their own, not as "frei".

The month columns can align their rows by weekday.

Blue fills are reserved for leave. The primary action colour is a navy, darker and greyer than the leave blue. The focus and selection rings are blue lines, not fills.

The live regions are plain `div` elements.

Font sizes, spacing, boxes that hold text and breakpoints follow the browser's text size: they are in rem, not px.

## Why

- **One screen with the allowance always in view:** the core task is planning leave while seeing the allowance live. [Goals and scope](goals-and-scope.md) names it: restlos plans leave with a click and shows the allowance live.
- **The cost of every action at once:** the user sees what each change costs before making the next one. It serves the same goal, the allowance seen live.
- **Overdraft marked, not blocked:** an overdraft is resolved by changing the allowance, not prevented. The overdraft line is planned to offer "Change allowance" for it. The allowance includes the previous year's remaining days, which the user enters by hand ([Plan](../reference/file-format.md#plan)).
- **Controls that look like controls, none only on hover:** leave is planned in the calendar by touch as well as with the mouse ([Touch](../reference/calendar-interaction.md#touch)), and a touch screen has no hover. Issue 0026 (UI groundwork decisions) chose the buttons' look as D5 (look of controls). That look stays clear in dark mode and in forced colours, and it works on touch without hover. A hover tooltip that holds actions fails WCAG 1.4.13 and can't be reached reliably by keyboard (D7 of the same issue, the day detail on desktop).
- **Fixed blocks for leave on time without work:** the day cell draws the leave there, so the bar agrees with the cell.
- **Month columns aligned by weekday:** every weekday sits at the same height in every month, so bridge days can be compared across months ([Align by weekday](../reference/calendar-views.md#align-by-weekday)).
- **Blue fills reserved for leave:** a filled button never looks like a leave day ([Primary action colour](../reference/colors.md#primary-action-colour)).
- **Live regions as divs:** Firefox reports a `div` as a section. Orca 50 lets a live region's text change past its filter, for changes that come many at once, only from a section. Every change updates many texts at the same time ([Live regions](../reference/accessibility.md#live-regions)).
- **Sizes that follow the text size:** users who raise the browser's text size need the boxes and breakpoints to grow with it, or text overflows fixed boxes. The ["Sizes" hard rule](../../../../AGENTS.md#hard-rules) states which sizes are in rem and which in px.
