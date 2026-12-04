<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UI principles

restlos has one screen with a switchable calendar view and an allowance display that is always visible. Every action shows its cost at once. Nothing is blocked, and overdraft is only marked.

Two more principles:

- Nothing that doesn't look like a button is one, and no control shows only on hover ([Buttons](../reference/controls.md#buttons)).
- A feature that isn't built yet is left out, not shown as a control that doesn't work ([Controls, icons and fonts](../reference/controls.md)). The overdraft line has no disabled placeholder for "Change allowance", which is planned.

On time without work, the leave bar of the day detail draws mandatory leave and another plan's leave as fixed blocks of their own, not as "frei".

The month columns can align their rows by weekday.

Blue fills are reserved for leave. The primary action colour is a navy, darker and greyer than the leave blue. In "Standard" the focus and selection rings are blue lines, not fills; "High contrast" and "Colorblind-friendly" draw them in the text colour ([Colour choices](colour-choices.md)).

The live regions are plain `div` elements.

Ctrl+O opens an Open dialog of the app, not the browser's file picker. Open is also a button on the toolbar. A drop anywhere on the page goes to the app.

Font sizes, spacing, boxes that hold text and breakpoints follow the browser's text size: they are in rem, not px.

## Why

- **One screen with the allowance always in view:** the core task is planning leave while seeing the allowance live. [Goals and scope](goals-and-scope.md) names it: restlos plans leave with a click and shows the allowance live.
- **The cost of every action at once:** the user sees what each change costs before making the next one. It serves the same goal, the allowance seen live.
- **Overdraft marked, not blocked:** an overdraft is resolved by changing the allowance, not prevented. The overdraft line is planned to offer "Change allowance" for it. The allowance includes the previous year's remaining days, which the user enters by hand ([Plan](../reference/file-format.md#plan)).
- **Controls that look like controls, none only on hover:** leave is planned in the calendar by touch as well as with the mouse ([Touch](../reference/calendar-interaction.md#touch)), and a touch screen has no hover. Issue 0026 (UI groundwork decisions) chose the buttons' look as D5 (look of controls). That look stays clear in dark mode and in forced colours, and it works on touch without hover. A hover tooltip that holds actions fails WCAG 1.4.13 and can't be reached reliably by keyboard (D7 of the same issue, the day detail on desktop).
- **Fixed blocks for leave on time without work:** the day cell draws the leave there, so the bar agrees with the cell.
- **Month columns aligned by weekday:** every weekday sits at the same height in every month, so bridge days can be compared across months ([Align by weekday](../reference/calendar-views.md#align-by-weekday)).
- **Blue fills reserved for leave:** a filled button never looks like a leave day ([Primary action colour](../reference/colors.md#primary-action-colour)).
- **"New plan" as the start screen's primary button:** someone at the start screen without a file needs a plan of their own first, and New is the way to it. The example only shows what restlos does. One primary button per area keeps that first step clear ([Start screen](../reference/start-screen.md#start-screen), [Buttons](../reference/controls.md#buttons)).
- **The language switch on the start screen with a two-language label:** a user whose browser language is wrong would otherwise read the start screen and the first step of New in a language they may not read. "Sprache / Language" can be found in either language ([Language](../reference/multilingual-support.md#language)).
- **Ctrl+O through the app's Open dialog:** the Firefox ESR opens a file picker only for a click, not for a key press, so a button in the dialog opens it ([Open dialog](../reference/file-operations.md#open-dialog)).
- **Open and Save are buttons too:** Firefox users can stop pages from taking over shortcuts ("Override Keyboard Shortcuts" in Page Info), and then Ctrl+O and Ctrl+S never reach the app ([Open button](../reference/controls.md#open-button), [Save button](../reference/controls.md#save-button)).
- **No key for the other file commands:** Ctrl+N, Ctrl+T and Ctrl+W are reserved by the browser and don't reach the page ([Mozilla bug 1203059](https://bugzilla.mozilla.org/show_bug.cgi?id=1203059)), and Ctrl+Shift+S opens screenshots in Firefox ([Mozilla help](https://support.mozilla.org/en-US/kb/take-screenshots-firefox)). So New, Save as and Close are commands of the [File menu](../reference/controls.md#file-menu) only; Ctrl+W would close the browser's tab.
- **"Datei schließen", not "Schließen":** the own close button of a bottom sheet is called "Schließen" ("Close"), so the File menu's command says what it closes ([Close](../reference/file-operations.md#close), [Dialogs and popovers](../reference/controls.md#dialogs-and-popovers), "Sheet").
- **The focus on "Datei" before a File menu command:** the command's own button goes away with the menu, so "Datei" takes the focus and receives it back after the command ([File menu](../reference/controls.md#file-menu)).
- **No menubar:** a `role="menubar"` would collide with the browser's Alt menu, so the File menu is a button that opens plain buttons ([File menu](../reference/controls.md#file-menu)).
- **Every drop caught:** a drop the page doesn't take makes the browser show the dropped file in place of the app, and the unsaved changes are gone ([Drop](../reference/file-operations.md#drop)).
- **Live regions as divs:** Firefox reports a `div` as a section. Orca 50 lets a live region's text change past its filter, for changes that come many at once, only from a section. Every change updates many texts at the same time ([Live regions](../reference/accessibility.md#live-regions)).
- **Sizes that follow the text size:** users who raise the browser's text size need the boxes and breakpoints to grow with it, or text overflows fixed boxes. The ["Sizes" hard rule](../../../../AGENTS.md#hard-rules) states which sizes are in rem and which in px.
