<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Start screen

The screen the app shows when it starts (`src/ui/screens/StartScreen.svelte`), and the built-in example plan it opens.

## Start screen

The start screen shows:

- the app name "restlos" as the page's level 1 heading;
- the subtitle "Vacation planner for bridge days and holidays" (`app.subtitle`);
- at the top, at the inline end, the language switch with the visible label "Sprache / Language" (`language.label`) and the icon `languages` ([Language](multilingual-support.md#language));
- three buttons in one row that wraps: **New plan** (`start.newPlan`), the primary button, which runs [New](file-operations.md#new), then **Open file** (`start.openFile`), which opens the file picker ([File operations](file-operations.md#open)), and then **View example** (`start.viewExample`), which opens the [example plan](#example-plan);
- under the buttons, in muted text, the line "„Datei öffnen“ öffnet einen gespeicherten Plan oder ein Regelwerk deines Arbeitgebers." (`start.openHint`): Open file also opens a rule set from an employer, and the open dialog's "Plan damit anlegen" ("Create a plan from it") creates a plan from it ([File operations, Rule sets](file-operations.md#rule-sets)).

Its texts are in the language the app starts in, until the language switch changes it ([Language](multilingual-support.md#language)).

When the New dialog closes without a new plan, "New plan" takes the focus back. When the dialog opened on a rule set that a plain open chose, the focus goes back to what opened it: the "Open file" button after its click, else the element that had the focus at Ctrl+O or at the drop. When the example, a plan file or a new plan opens, the main screen replaces the start screen, and the main screen's title has the focus. The focused day of the calendar is today when today lies in the plan period, otherwise the period's first day. When [Close](file-operations.md#close) brings the start screen back, its heading "restlos" takes the focus: the heading has `tabindex="-1"`. The first start screen of the page leaves the focus where the browser puts it. A second press of "View example" while the example is opening does nothing.

When the example can't be opened, an alert below the buttons says "The example couldn't be opened. Reload the page and try again." (`start.exampleFailed`).

## Example plan

**View example** opens the [plan file](files.md#use) `examples/plans/beispiel-gmbh-2027.urlaub.json`. The build embeds it in the page as a JSON data block with the id `example-plan`, which doesn't execute (`scripts/build/vite-restlos.ts`). A press of the button reads that block (`openExample` in `src/ui/state/app.svelte.ts`).

The plan is fictional. It is made from the [rule set](files.md#use) `examples/rules/beispiel-gmbh.regeln.json` and holds a copy of its contract, with `origin` on each day rule ([Rule sets](file-format.md#rule-sets)). The rule set itself is shown under [Example](file-format.md#example).

| Part | Value |
| --- | --- |
| Contract | "Beispiel GmbH (no collective agreement, as of 2026)" |
| Region | Bavaria, Germany; Assumption Day is a public holiday; not Augsburg |
| Work week | Monday to Friday, a full day each; Saturday and Sunday without work |
| Smallest leave unit | ½ day |
| Period | the calendar year 2027 |
| Allowance | 30 days |

Day rules:

- **Christmas Eve, 24 December:** the required work is at most ½, and the afternoon is free.
- **New Year's Eve, 31 December:** the same.
- **Company closure, 27 to 30 December:** Monday to Friday, mandatory leave of a full day.

Calendar sources:

- **"Project phase"** ("Projektphase"), an info source, with one entry "Release 3" from 6 September to 29 October 2027.
- **"Leave 2026"** ("Urlaub 2026"), a source of type "Leave from another plan", with the full days 4 and 5 January 2027 that a 2026 plan charged.

Own leave, full days in 2027:

- 7 and 8 January, after Epiphany;
- 30 March to 2 April, after Easter Monday;
- 7 May, after Ascension, with the note "Brückentag";
- 28 May, after Corpus Christi, with the note "Brückentag";
- 2 to 13 August, two weeks.

Changes to the example are lost when the page is closed or reloaded, until it is saved as its own file: the app stores nothing in the browser ([What is stored where](files.md#what-is-stored-where)). While the example is open, the toolbar shows the note "Example – changes are not saved" (`plan.exampleNote`).

In the example, the [Save button](controls.md#save-button) reads "Als eigene Datei speichern" ("Save as own file") and does [Save as](file-operations.md#save-as): a new `id`, revision 1 and the suggestion `ContractName_Year.urlaub.json`. After it, the plan is an own plan file, and the note goes.
