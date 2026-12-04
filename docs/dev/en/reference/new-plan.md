<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan

New creates a plan in the app from the answers of a dialog. "Neuer Plan" ("New plan") on the [start screen](start-screen.md#start-screen) and "Neuer Plan…" ("New plan…") in the File and More menus open it; with unsaved changes the prompt comes first ([File operations, New](file-operations.md#new)). "Plan damit anlegen" in the open dialog opens it on a rule set ([From rule set](#from-rule-set)), and "Plan für den nächsten Zeitraum" on its ways-in page builds the next period's plan from the plan on screen ([Next period](#next-period)). "Regelwerk von restlos" on that page lists the rule sets that come with restlos ([Rule sets from restlos](#rule-sets-from-restlos)). The dialog is `src/ui/files/NewDialog.svelte`. Its ways-in page, its steps, the list of the rule sets from restlos and the next period's page are in `src/ui/files/new/`, and the answers become the worker's setup in `src/ui/files/new-setup.ts`, or for a rule set and the next period in `src/ui/files/new-bases.ts`. The worker builds the plan file from that setup and opens it. The reasons are in [File operations choices](../explanation/file-operations-choices.md#why).

## Dialog

The New dialog is a [Dialog](controls.md#dialogs-and-popovers) titled "Neuer Plan" ("New plan", `new.title`).

- **Opening:** New always opens on the [ways-in page](#ways-in-page), from every entry point and after the prompt. A fresh worker starts at the same time and sends the setup data of the empty plan: the countries with their states, standard work week and local rules. The page imports no holiday data.
- **Loading:** after 300 ms without the setup data, step 1 shows "Wird geladen …" ("Loading…", `new.loading`) in a `status` region. Meanwhile the actions already have their final shape: "Weiter" shows, disabled, so Cancel doesn't move sideways when the step appears.
- **A failed start:** when the setup data fails or the worker dies while loading, the ways-in page stays as it is. "Leerer Plan" then shows an alert on the step page: "„Neuer Plan“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal." ("“New plan” couldn't start. Reload the page and try again.", `new.setupFailed`). The heading then shows the question without the step line, since no step follows. Cancel and Back to the ways-in page are the only buttons besides the language switch and the dialog's "?".
- **Buttons of the steps:** "Abbrechen" ("Cancel"), "Zurück" ("Back", `new.back`) and the primary button, "Weiter" ("Continue", `new.next`) or on the last step "Plan anlegen" ("Create plan", `new.create`). Back on step 1 returns to the ways-in page; it needs no setup data, so it works while the data loads.
- **Scroll cue:** while the content box scrolls, a shadow at its top or bottom edge shows that more content lies beyond it (`scrollCue` of the [Dialog](controls.md#dialogs-and-popovers)).
- **Help:** the dialog has the help target `new-plan` ([Help, Entry points](help.md#entry-points)), at the anchor of the page that shows: `ways` on the ways-in page, `place`, `working-time` and `period` on Empty's steps, `rule-set` on every step of a rule set, `bundled` on the list of the rule sets from restlos, and `next-period` on the next period's page.
- **Language switch:** the language switch with the visible label "Sprache / Language" ([Language](multilingual-support.md#language)) sits at the top of the ways-in page and of Empty's step 1, outside their fieldsets. A change switches the UI language at once, and the answers stay.

## Ways-in page

The page before any step (`src/ui/files/new/WaysPage.svelte`) is a `<form>` with one `<fieldset>`, whose `<legend>` holds the level-3 heading "Wie willst du anfangen?" (`new.ways.question`) with `tabindex="-1"` and without a step line. It needs nothing from the worker, so it shows at once.

- **The ways** are buttons in a list, in this order (`waysIn` in `src/ui/files/new/ways.ts`). Each one acts at once. Its name is its label, and the hint under the label is its description (`aria-describedby`).

| Way | Shows | Hint |
| --- | --- | --- |
| "Plan für den nächsten Zeitraum" ("Plan for the next period", `new.ways.next`) | only while a plan other than the example is on screen (`app.nextBasis`), never with a rule set on screen, then first | "Übernimmt Arbeitswoche, Tagesregeln und Kalenderquellen aus „{name}“. Zeitraum und Kontingent gibst du neu an; die verplanten Tage bleiben im alten Plan." (`new.ways.nextHint`) |
| "Leerer Plan" ("Empty plan", `new.ways.empty`) | always | "Du gibst Arbeitsort, Arbeitszeit, Zeitraum und Kontingent selbst an." (`new.ways.emptyHint`); while answers of an earlier New are [kept](#kept-answers) (`app.newAnswers`), "Deine Angaben vom letzten Mal sind noch da." (`new.ways.emptyKept`); not after Back within the same dialog |
| "Regelwerk von restlos" ("Rule set from restlos", `new.ways.bundled`) | only while the page carries rule sets from restlos ([Rule sets from restlos](#rule-sets-from-restlos)) | "Regeln für einige Tarifverträge und Branchen, etwa den öffentlichen Dienst, Banken und das Baugewerbe, mit ihren Quellen." ("Rules for some collective agreements and trades, such as the public sector, banks and construction, with their sources.", `new.ways.bundledHint`) |
| "Aus Regelwerk-Datei…" ("From rule set file…", `new.ways.ruleSet`) | always | "Hat dein Arbeitgeber ein Regelwerk (.regeln.json), übernimmt der Plan dessen Regeln." (`new.ways.ruleSetHint`); after Back from a rule set's first step, until the dialog closes, "Wähle das Regelwerk noch einmal, um damit weiterzumachen." ("Choose the rule set again to go on with it.", `new.ways.ruleSetAgain`) |

- **{name}** is the plan's contract name in the UI language, else its file name without `.revN` and the extension, else "Neuer Plan" ("New plan").
- **"Plan für den nächsten Zeitraum"** shows the [next period's page](#next-period).
- **"Leerer Plan"** shows step 1 of the [steps](#steps).
- **"Regelwerk von restlos"** shows the [list of the rule sets from restlos](#the-list-page).
- **"Aus Regelwerk-Datei…"** closes the dialog and opens the file picker inside its click; the kept answers are handed on as by Cancel. A cancelled picker opens New again on this page. A picked file goes through the open dialog, which offers a plan from a rule set and never opens a plan file ([File operations, Within a New run](file-operations.md#within-a-new-run)).
- **The actions:** "Abbrechen" ("Cancel") only.
- **Unsaved changes:** while the plan on screen has unsaved changes, which happens only after "Nicht speichern" in the [prompt](file-operations.md#unsaved-changes), a note (`role="note"`) sits above way 1: "Dieser Plan hat ungespeicherte Änderungen. Speichere ihn zuerst, wenn du sie behalten willst; der neue Plan ersetzt ihn auf dem Bildschirm." (in English: the plan has unsaved changes, saving it first keeps them, and the new plan replaces it on screen; `new.unsaved.text`). Its button "Speichern" ("Save", `new.unsaved.save`) runs [Save](file-operations.md#save) inside its click. After a prompt that promised to put a [restored](file-operations.md#restoring-a-copy) plan's copy back (`recovery.promised`), the note says that instead: the plan isn't saved to a file, the new plan replaces it on screen, without saving the copy stays as it was restored, and later changes are lost.
  - **While the save runs:** the ways are [disabled](controls.md#buttons), and their hints stay as they are.
  - **A save that succeeds:** the note goes, the focus moves to way 1, and a polite live region (`role="status"`) below the ways says "Gespeichert." ("Saved.", `new.unsaved.saved`).
  - **A cancelled save picker:** the note and the focus stay.
  - **A save that fails:** the engine's failure text shows inside the note as `role="alert"`, with the warning icon, and the button stays.
  - The save's result starts afresh on each opening of the dialog.

## Steps

Each step is a `<form>` with one `<fieldset>`. Its `<legend>` holds a level-3 heading with `tabindex="-1"`. The heading shows the step line "Schritt n von m" ("Step n of m", `new.stepLine`) above the question, and its accessible name is "Schritt n von m: question" (`new.heading`). Empty has three steps; a rule set has the ones it leaves open ([From rule set](#from-rule-set)).

| Step | Question | Fields |
| --- | --- | --- |
| `place` | "Wo arbeitest du?" (`new.place.question`) | country, state, the state's local rules |
| `workingTime` | "Deine Arbeitszeit" (`new.workingTime.question`) | work week, the 24 and 31 December box, smallest leave unit |
| `periodAndAllowance` | "Zeitraum und Kontingent" ("Period and allowance") | period, allowance, summary |

### Place

- **Country:** a `Select` "Land" ("Country"), as wide as the state's select, preset to the first country of the setup data, also when there is only one. Another country starts from its own work week, without a state and without local rules.
- **State:** a `Select` "Bundesland" ("State") with the placeholder "Bitte wählen" ("Please choose"). The states are sorted by their names in the UI language. The chosen state stays when the language changes.
- **Local rules:** below the state, the local rules of the chosen state, in a fieldset whose legend names their number: "Für Bayern gibt es zwei örtliche Feiertage." ("Bavaria has two local holidays.", `new.place.localRules`).
  - Each rule is a checkbox named by the rule's name. Its explanation follows below it and describes the box (`aria-describedby`).
  - The rule's sources follow as a list of links outside the label, with a marker before each and a gap between them. Each link shows the source's title and "(Webseite, öffnet einen neuen Tab)" ("(web page, opens a new tab)"), has the data's URL as `href`, `target="_blank"` and `rel="noreferrer"`. A rule of several states lists all its sources.
  - The plan gets the local rules that are on and apply to the chosen state.

### Working time

- **Work week:** a fieldset "Arbeitswoche" ("Work week") with a `RadioGroup` for each weekday, Monday to Sunday, in the row layout. The options are "frei", "halb" and "ganz" ("free", "half" and "full"), 0, 240 and 480 units. They start from the country's standard work week. A weekday whose standard value is none of these gets that value as a fourth option, labelled with the value as a day amount. Once any weekday has a fourth option, every weekday's row shares four option columns, "frei", "halb", the fourth value and "ganz", and a row without a fourth option leaves that column empty, so that "ganz" lines up in every row (`RadioGroup`'s `columns`).
- **24 and 31 December:** the checkbox "Am 24. und 31. Dezember nur einen halben Tag arbeiten" ("On 24 and 31 December, work only half a day"), off at the start. Its hint says "Heiligabend und Silvester kosten dann höchstens einen halben Urlaubstag." ("Christmas Eve and New Year's Eve then cost at most half a day of leave."). When it is on, the plan gets the day rules `christmas-eve` and `new-years-eve`: the required work at most ½, the free half at the end of the day. Their names in the file come from `new.eves.christmasEve` and `new.eves.newYearsEve`, in German and English.
- **Smallest leave unit:** a `RadioGroup` "Kleinste Urlaubseinheit" ("Smallest leave unit") with two options, each with a line on what it allows:
  - "Halbe Tage" ("Half days"), "Du kannst auch einen halben Tag Urlaub nehmen." (`new.workingTime.halfDaysHint`), 240 units, chosen at the start;
  - "Nur ganze Tage" ("Whole days only"), "Urlaub gibt es nur tageweise." ("Leave comes in whole days."), 480 units.

  The group's hint says "Steht meist im Arbeitsvertrag oder Tarifvertrag." (`new.workingTime.minUnitHint`).

### Period and allowance

The period controls are `src/ui/files/new/PeriodFields.svelte`, which the [next period's page](#next-period) and the [Plan settings](plan-settings.md#form) dialog use too.

- **Period:** a `RadioGroup` "Zeitraum" ("Period") whose options show the range they give:
  - "Kalenderjahr" ("Calendar year"), "Januar bis Dezember 2027" ("January to December 2027");
  - "Kalenderjahr mit Januar danach" ("Calendar year and the next January"), "Januar 2027 bis Januar 2028 – so siehst du die Brückentage um Neujahr" (`new.period.yearAndJanuaryRange`);
  - "Eigener Zeitraum" ("Custom period").
- **Year:** for the first two options, a `Select` "Jahr" ("Year") with the years from this year −1 to this year +3 (`yearChoices`), and the chosen year when it lies outside them. The ranges in the options follow it.
  - It starts at this year from January to September and at the next year from October on (`setupYear`).
  - From October its hint says "Ab Oktober schlägt restlos das nächste Jahr vor." ("From October restlos suggests the next year.").
- **Custom period:** two fieldsets, "Erster Monat" ("First month") and "Letzter Monat" ("Last month"), one below the other, each with a `Select` "Monat" ("Month") and a `Select` "Jahr" ("Year") in two fixed, equal columns, so an error below one select doesn't move the other.
  - The custom period starts as January to December of the year chosen before. A preset chosen after it takes the first month's year.
  - The first month's years are those of `yearChoices`. The last month's years run from the same first year to the year of the 36th month after December of the last one (`endYearChoices`). Each select adds the chosen year when it lies outside them.
- **Allowance:** a `TextField` "Kontingent in Tagen" ("Allowance in days") with a decimal keyboard and the hint "Rechne Resturlaub aus dem Vorjahr hier mit ein." ("Include remaining leave from the previous year here."). It starts empty. It takes digits with a decimal comma or point and at most two decimal places, from 0 to 400 days. The value is rounded to the nearest unit (`parseAllowance`). No other answer, such as the work week, fills or changes it.
- **Summary:** at the end of the step, above the buttons, a region "Deine Angaben" (`new.summary.title`) lists the answers in two columns, the labels and their values. In a window narrower than 32.5rem ([Screen sizes](screen-sizes.md#breakpoints)) each row stacks: the label on its own line in the muted style, the value below it. The rows:
  - "Arbeitsort" ("Place of work"): the state and the country;
  - "Örtliche Feiertage" ("Local holidays"), when the state has local rules: the chosen ones, or "keine" ("none");
  - "Arbeitswoche" ("Work week"): the sum of the weekdays as working days;
  - "24. und 31. Dezember" ("24 and 31 December"): "halber Arbeitstag" ("half a working day") or "wie die Arbeitswoche" ("as the work week");
  - "Kleinste Urlaubseinheit" ("Smallest leave unit");
  - "Zeitraum" ("Period"), when the period is valid: its first and last month;
  - "Kontingent" ("Allowance"), when the allowance is valid.

  Day counts show up to two decimal places with the UI language's decimal separator.

- **The box for calendar sources:** after the step's `<fieldset>`, inside its `<form>`, so it is the last control before the buttons and Enter in it submits the step, a `Checkbox` "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" ("Then add calendar sources, for example school holidays", `new.sources.after`). It is not part of the summary. It starts unchecked (`app.newSources`). Its hint describes it (`aria-describedby`): "Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (.ics). Das geht auch später über „Plan“ → „Kalenderquellen…“." (in English: calendar sources show events from a file in the calendar, such as an iCal file, and can also be added later through “Plan” → “Calendar sources…”; `new.sources.afterHint`). What Create does with it: [Create](#create).

## From rule set

"Plan damit anlegen" ("Create a plan from it") and "Plan ohne diese Teile anlegen" ("Create a plan without these parts") in the open dialog ([File operations, Rule sets](file-operations.md#rule-sets)) open the New dialog on the rule set (`app.newMode.kind === "ruleSet"`), and so does "Weiter" on the list of the [rule sets from restlos](#rule-sets-from-restlos), with the differences listed there. The rule set's worker keeps the rule set and sends the setup data; until it is in, the step shows the [loading](#dialog) state. The plan takes the rule set's country, its state and local rules when it has a state, its day rules, calendar sources, templates and theme, and its smallest leave unit. The steps ask only for the rest.

- **The source line:** "Regelwerk: {name}" ("Rule set: {name}", `new.ruleSet.source`) sits above the steps on every step. The dialog's `aria-describedby` names it, so it is read when the dialog opens. {name} is the rule set's contract name in the UI language, else its file name without the extension.
- **The steps** are Empty's, without those the rule set answers (`ruleSetSteps`): with a state, "Deine Arbeitszeit" and "Zeitraum und Kontingent", so the step line reads "Schritt 1 von 2"; without one, all three. The total is fixed from the first step on. The first step's heading takes the focus when the dialog opens. The language switch doesn't show.
- **Back** on the first step of a picked rule set returns to the [ways-in page](#ways-in-page), with the focus on "Aus Regelwerk-Datei…" and its hint "Wähle das Regelwerk noch einmal, um damit weiterzumachen." The rule set's worker stops, and a fresh worker sends Empty's setup data. Back on a later step shows the step before.
- **Cancel and Escape** close the dialog, and the plan on screen stays as it was. The rule set's answers are not kept, because they belong to a file that is closed then. Empty's kept answers stay as they were.

### Place from a rule set

The step shows only when the rule set has no state.

- **Country:** fixed by the rule set, shown as the text "Land: Deutschland" ("Country: Germany", `new.place.countryFixed`) in place of the select.
- **State and local rules:** as in [Place](#place), with the same check.

### Working time from a rule set

- **The preset:** each weekday starts from the rule set's week entry on the first day of the default period (`weekOn`): the newest entry whose `from` is not after that day, else the first entry. A weight that is none of 0, 240 and 480 units is a fourth option, labelled with the value as the day detail writes it, such as "¾".
- **A later week entry:** when the rule set has a week entry that starts after that day and no later than the default period's last day (`laterWeekChange`), a line above the week says "Das Regelwerk ändert die Arbeitswoche am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." (in English: the rule set changes the work week on {date}, and a day changed here makes the week on this step apply to the whole period; `new.workingTime.weekChange`). {date} is the entry's first day in the day detail's long form. The line describes the week's fieldset (`aria-describedby`).
- **No 24 and 31 December box:** the rule set brings its own day rules.
- **Smallest leave unit:** not asked. In place of the group a line says "Kleinste Urlaubseinheit: Halbe Tage (aus dem Regelwerk)" ("Smallest leave unit: Half days (from the rule set)", `new.workingTime.minUnitFixed`), with the rule set's unit:
  - 480 units: "Ganze Tage" ("Whole days");
  - 240 units: "Halbe Tage" ("Half days");
  - any other unit: "{fraction} Tag" ("{fraction} day"), the fraction written as the day detail writes it, such as "¼ Tag".

### Summary from a rule set

The [summary](#period-and-allowance) lists Empty's rows, with these changes:

- **First row:** "Regelwerk" ("Rule set", `new.summary.ruleSet`) with the rule set's name, as in the source line.
- **The mark:** a row the rule set fixes or replaces carries a mark on a line of its own below the value, without parentheses, in the muted style and the small size of a hint.
- **Place of work and local holidays:** when the rule set has a state, both rows have the mark "aus dem Regelwerk" ("from the rule set", `new.summary.fromRuleSet`).
- **Work week:** once any weekday differs from the preset, the row has the mark "eigene Woche, ersetzt die des Regelwerks" ("own week, replaces the rule set's", `new.summary.ownWeek`).
- **24 and 31 December:** no row, since no box asks for it.
- **Smallest leave unit:** the rule set's unit as in the working time's line (`new.summary.minUnitFixed`), with the mark "aus dem Regelwerk". The working time's line itself keeps "(aus dem Regelwerk)".

The [box for calendar sources](#period-and-allowance) follows the summary on the rule set's last step, as on Empty's.

### Create from a rule set

"Plan anlegen" checks the steps as [Checks](#checks) says and sends `plan { setup: PersonalSetup }` to the rule set's worker (`personalSetupOf`, `app.createFromRuleSet`).

- **The setup:** the period and the allowance; the state and the local rules that are on and apply to it, when the place step showed; and the week, only when a weekday differs from the preset.
- **The week in the file:** without a changed weekday the plan keeps every week entry of the rule set. With one, the plan has one entry, the answers' week from the period's first day.
- **Success and failure** are as for [Create](#create), the box for calendar sources included. The plan's contract name is the rule set's, so the toolbar's heading shows it. With the box checked, the Kalenderquellen dialog's paragraph after the Create also counts the sources that came from the rule set ([Calendar sources, Dialog](calendar-sources.md#dialog)).
- **After a failure** the worker answered, with a reason or without, the rule set stays for another Create, and the alert names the reason, or reads "Etwas ist schiefgegangen. Versuche es noch einmal." without one.
- **When the worker dies** during Create, or before it, no worker holds the rule set any more: the step shows "„Neuer Plan“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal." (`new.setupFailed`) in place of its fields, and only "Abbrechen" and "Zurück" are left. "Zurück" returns to the ways-in page, as from the first step. A failure in the page itself, such as an answer that isn't a plan, ends the same way.

## Rule sets from restlos

"Regelwerk von restlos" ("Rule set from restlos") on the [ways-in page](#ways-in-page) shows a list of the rule sets that come with restlos (`src/ui/files/new/BundledPage.svelte`, `app.newMode.kind === "bundled"`). A rule set chosen there opens into the steps of [From rule set](#from-rule-set). The reasons are in [File operations choices, The list of the rule sets from restlos](../explanation/file-operations-choices.md#the-list-of-the-rule-sets-from-restlos).

- **The data:** the page's JSON data block `rule-sets` ([Architecture, Single-file build](architecture.md#single-file-build)), which `bundledRuleSets` in `src/ui/files/new/bundled.ts` reads on first use and keeps. An entry counts only with a non-empty key and a file whose contract has a name and a description that are texts (a string, or a map from language code to string), a `region.state` that is a string or missing, and at least one reference. Every reference of the contract must have a title and a version that are texts, a URL that starts with `https://` and a `checked` that is a valid ISO date. Any other entry is left out with a console error. A missing or empty block, invalid JSON and a value that isn't a list give no rule sets and a console error.
- **The way** sits after "Leerer Plan" and before "Aus Regelwerk-Datei…". It is hidden when the page carries no rule sets from restlos, and `app.chooseWay("bundled")` then does nothing.

### The list page

- **The page** is a `<form>` with one `<fieldset>`, whose `<legend>` holds the level-3 heading "Welches Regelwerk passt zu dir?" (in English: which rule set fits; `new.bundled.question`) with `tabindex="-1"` and without a step line. The heading takes the focus when the way shows the page. The language switch doesn't show.
- **The warning:** first in the fieldset, in the hint style, and the fieldset's description (`aria-describedby`): "Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist." (in English: check the rule set against one's own employment contract and collective agreement, with no guarantee that it is correct, complete or up to date; `new.bundled.warning`).
- **The group:** a `RadioGroup` "Regelwerk" ("Rule set", `new.bundled.legend`) with one option per rule set from restlos. Each option is labelled with the rule set's contract name in the UI language, and the options are sorted by these names in the UI language's collation (`sortedBundled`). No option is chosen at the start.
  - **An option's description:** "Zuletzt geprüft am {date}" ("Last checked on {date}", `new.bundled.checked`), or for a rule set with a state "Zuletzt geprüft am {date} · Gilt in {state}" ("Last checked on {date} · Applies in {state}", `new.bundled.checkedState`). {date} is the oldest `checked` of the rule set's references, in the long date form without the weekday (`longNoWeekday` of `formatDate`). {state} is the state's name from Empty's setup data, and its code until that data is in.
  - **The group's hint:** "Unter der Liste stehen die Grundlagen des gewählten Regelwerks. Passt keines, gehe zurück und wähle „Leerer Plan“." (in English: the chosen rule set's basis shows below the list, and without a fitting one, Back leads to "Leerer Plan"; `new.bundled.groupHint`).
- **The details:** only with a choice, a section below the group, named by its level-4 heading with the chosen rule set's name. It is neither a live region nor part of the options' description. Below the heading it holds:
  - the place: "Gilt in {state}; das Bundesland ist damit festgelegt." ("Applies in {state}; this sets the state.", `new.bundled.placeFixed`) for a rule set with a state, else "Das Bundesland wählst du im nächsten Schritt." (in English: the state is chosen in the next step; `new.bundled.placeAsked`);
  - the rule set's description in the UI language;
  - the level-5 heading "Grundlagen" ("Basis", `new.bundled.basis`) and a list with one entry per reference, in the file's order. Each entry shows, on lines of their own, the title as a link with the place step's text "{title} (Webseite, öffnet einen neuen Tab)" (`new.place.source`), `target="_blank"` and `rel="noreferrer"`; the version text in the UI language, as the file writes it, without a label; and "Zuletzt geprüft am {date}" with the reference's own `checked`.
- **The scroll after a choice:** a choice made with a pointer (mouse, touch or pen) scrolls the details' heading into view, nearest, once the details are rendered. A choice made with the keyboard doesn't scroll.
- **The actions:** "Abbrechen" ("Cancel"), "Zurück" ("Back") and "Weiter" ("Continue"), the primary button, which submits the page's form. Enter on a radio and on the heading submits it too.
- **"Weiter" without a choice:** the group shows the field error "Wähle ein Regelwerk." ("Choose a rule set.", `new.bundled.required`), and the focus moves to the group's radio that Tab reaches, the first one, without scrolling. Then the group's fieldset scrolls into view, nearest, and after it the error, nearest. The next choice removes the error.
- **"Weiter" with a choice** stops the ways-in page's worker and starts a fresh one, which opens the rule set's text as a picked file is opened, under the file name `<key>.regeln.json` (`app.chooseBundled`).
  - **While it reads:** "Weiter" is [unavailable for a moment](controls.md#buttons). After 300 ms, "Wird geladen …" ("Loading…", `new.loading`) shows in a `status` region in the dialog's footer, beside the buttons.
  - **Another choice or Back while it reads** stops that worker and drops its answer, and a fresh worker loads Empty's setup data.
  - **Success:** a rule set without report entries opens into its first step, as after "Plan damit anlegen", and that step's heading takes the focus.
  - **Failure:** any other answer, such as a refusal or a report entry, is an error in restlos. An alert (`role="alert"`) with the warning icon shows in the footer: "„{name}“ lässt sich wegen eines Fehlers in restlos nicht öffnen. Wähle ein anderes Regelwerk oder gehe zurück." ("“{name}” can't be opened because of an error in restlos. Choose another rule set or go back.", `new.bundled.openFailed`), {name} the rule set's contract name in the UI language. When the worker dies, the alert reads "„Neuer Plan“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal." (`new.setupFailed`). The choice stays, and a fresh worker loads Empty's setup data, which Back and "Leerer Plan" then use. The next choice and the next "Weiter" remove the alert.
- **Back** returns to the ways-in page, with the focus on "Regelwerk von restlos", and removes the alert of a failed open.
- **Cancel and Escape** close the dialog, and the plan on screen stays as it was.
- **The choice** (`app.newBundled`) stays while the dialog is open, through the rule set's steps, Back to the ways-in page and the way again. It goes when the dialog closes, and it is never part of `app.newAnswers`.

### Steps of a rule set from restlos

The steps are those of [From rule set](#from-rule-set): the source line, the steps the rule set leaves open, the summary with its marks, the box for calendar sources and [Create from a rule set](#create-from-a-rule-set). The plan records the rule set as a picked one does. These are all the differences from a picked rule set:

- **Back on the first step** returns to the list, with the choice kept and the focus on the chosen radio. The rule set's worker stops, and a fresh one loads Empty's setup data. The ways-in page's hint "Wähle das Regelwerk noch einmal, um damit weiterzumachen." is not set.
- **A dead worker** during or before Create: the step shows `new.setupFailed` as for a picked rule set, and its "Zurück" returns to the list, as Back from the first step does.
- **The summary's mark:** the "Regelwerk" row has the mark "von restlos, zuletzt geprüft am {date} – prüfe es an deinem Vertrag" (in English: from restlos, last checked on {date}, to be checked against the contract; `new.summary.bundledMark`), with {date} as in the list's option. A picked rule set's row has no mark.
- **A failed open** shows on the list, not in the open dialog.
- **Cancel and Escape** forget the list's choice with the dialog.

## Next period

"Plan für den nächsten Zeitraum" ("Plan for the next period") on the [ways-in page](#ways-in-page) shows one page (`src/ui/files/new/NextPage.svelte`, `app.newMode.kind === "next"`) that builds the next period's plan from the plan on screen (`app.nextBasis`). The new plan keeps the plan's contract, calendar sources, templates and theme as they are on screen, also before a save, and starts with no leave, no manual changes and no notes ([File operations, New](file-operations.md#new)). The page asks for the period and the allowance, and whether the plan's own leave shows in the new plan.

- **The page** is a `<form>` with one `<fieldset>`, whose `<legend>` holds the level-3 heading "Plan für den nächsten Zeitraum" (`new.nextPeriod.question`) with `tabindex="-1"` and without a step line. The heading takes the focus when the way shows the page. The language switch doesn't show.
- **The box for calendar sources:** after the `<fieldset>`, inside the `<form>`, the box of [Period and allowance](#period-and-allowance), with the same label and state (`app.newSources`), unchecked at the start. Its own hint describes it (`aria-describedby`): "Eine Kalenderquelle aus einer iCal-Datei hat nur die Termine der Monate, die beim Import gelesen wurden; regelmäßige Wiederholungen gehen weiter. Für den neuen Zeitraum fügst du die Datei, zum Beispiel die Schulferien, noch einmal hinzu." ("A calendar source from an iCal file holds only the events of the months read at the import; regular repeats go on. For the new period, add the file again, for example the school holidays.", `new.nextPeriod.sourcesHint`). A change of the box keeps a held file: the file doesn't depend on it.
- **The actions:** "Abbrechen" ("Cancel"), "Zurück" ("Back") and "Plan anlegen" ("Create plan"). The page needs nothing from the setup data, so it works while that loads and after it failed.
- **Back** returns to the ways-in page, with the focus on "Plan für den nächsten Zeitraum".
- **Cancel and Escape** close the dialog, and the plan on screen stays as it was.

### Period and allowance of the next period

- **The period:** the [period controls](#period-and-allowance) of Empty's third step, without the year's October hint. They start at the plan's period a year later, of the same kind (`nextChoice`): a calendar year gives the next calendar year, a calendar year with the next January the next one, and any other period the same months a year later as a custom period.
- **Past the last year:** when the period a year later would start after 9998, the year select's last year, or end after 9999, the controls start at the plan's own period. The period's field shows the year error "Wähle ein Jahr von 1583 bis 9998." with `aria-invalid="true"` until the period changes, and "Plan anlegen" moves the focus to that field and sends nothing.
- **The allowance:** the `TextField` "Kontingent in Tagen" ("Allowance in days"), which starts empty, with the checks of [Checks](#checks). Its hint names the plan's numbers as the [allowance panel](allowance-display.md) shows them: the allowance and what remains, as day amounts with the panel's formatter and the plural by `pluralCount`. {period} is the plan's period as the toolbar writes it (`planPeriodText` in `src/ui/screens/period.ts`), such as "Jan – Dez 2027".
  - **Nothing overdrawn:** "Im Plan {period} hattest du {allowance} Tage, davon sind {remaining} übrig. Gib dein Kontingent für den neuen Zeitraum ein: deinen Jahresurlaub, plus Resturlaub, wenn er übertragen wird." ("In the plan {period} the allowance was {allowance} days, {remaining} of them left; then the request for the new period's allowance: the yearly leave, plus remaining leave if it carries over.", `new.nextPeriod.allowanceHint`). "übrig" is the allowance panel's word, and "Resturlaub" the word of Empty's allowance hint.
  - **Overdrawn,** when what remains is below 0: "Im Plan {period} hattest du {allowance} Tage und hast {over} Tage mehr verplant. Gib dein Kontingent für den neuen Zeitraum ein." (`new.nextPeriod.allowanceOverdrawn`), {over} the overdrawn amount.

### The plan's leave in the new plan

- **The box for the plan's own leave:** a checkbox "Urlaub aus diesem Plan im neuen Plan zeigen" ("Show this plan's leave in the new plan", `new.nextPeriod.include`).
- **Checked or not:** checked when the chosen period shares a month with the plan's (`periodsOverlap`). Without a shared month it is unchecked and disabled, and "Plan anlegen" sends `include: false`. It follows each change of the period until the user changes it; from then on it keeps the user's value while the dialog is open, and shows it again once the periods share a month.
- **Its hint** describes the box for the plan's own leave (`aria-describedby`) and follows the chosen period (`new.nextPeriod.includeHint`):
  - with a shared month, "So siehst du im neuen Plan die Tage, die dieser Plan schon verbucht, zum Beispiel im Januar." ("So the new plan shows the days this plan already books, for example in January.");
  - without one, "Die Zeiträume überschneiden sich nicht, der neue Plan zeigt damit keine Tage." ("The periods don't overlap; the new plan shows no days from it.").
- **Checked,** the new plan gets the plan on screen, with its current leave, as a calendar source of leave from another plan ([Architecture, Worker](architecture.md#worker)). The source is named "Urlaub {period}" ("Leave {period}", `new.nextPeriod.sourceName`), with the plan's period as the toolbar writes it (`planPeriodText`), in German and English. The page always sends it as `previousName`, which the worker prefers over the contract name.

### Create of the next period

"Plan anlegen" checks the period and the allowance (`nextSetupOf`), with the errors and the focus of [Checks](#checks), and sends `next { setup, include }` to the worker of the plan on screen (`app.createNext`). That worker's plan, its changes and its undo history stay as they are.

- **While it runs:** the primary button reads "Wird angelegt …" ("Creating…") and is disabled, and so is "Zurück". "Abbrechen" stays.
- **Success:** the answer's text opens in a fresh worker as unsaved, and the new plan lands as after [Create](#create): the dialog closes, the toolbar's heading takes the focus, the first-save note and the resting text show, and with the box for calendar sources checked the Kalenderquellen dialog opens. "Ohne diesen Urlaub anlegen" lands the same way, the box for calendar sources included.
- **A left-out leave:** when the worker leaves the plan's leave out (`left`), the new file is held, not opened (`app.heldNext`). A warning alert (`role="alert"`) with the warning icon sits at the end of the page's fieldset, above the box for calendar sources and the actions, and takes the focus. It has the style of the ways-in page's note, a bordered box in the normal text colour, not the red of an error, since the plan can still be created. The primary button becomes "Ohne diesen Urlaub anlegen" ("Create without this leave", `new.nextPeriod.createWithout`), which opens the held file (`app.createHeld`). Any change on the page, to the period, the allowance or the box for the plan's own leave, drops the held file (`app.dropHeld`), since it was built from the answers as they were, the warning goes, and the primary button is "Plan anlegen" again. The texts (`new.nextPeriod.left`), with {name} as in way 1's hint:

| `left` | Text |
| --- | --- |
| `sources` | "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Der Plan hat schon 50 Kalenderquellen." ("The leave from “{name}” can't be shown: the plan already has 50 calendar sources.") |
| `sourceDays` | "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Mit einem kürzeren Zeitraum geht es." ("The leave from “{name}” can't be shown: for this period the calendar sources would hold too many days. A shorter period works.") |
| `tooLarge` | "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Die Datei würde damit zu groß." ("The leave from “{name}” can't be shown: the file would get too large.") |
| `refused` | "Der Urlaub aus „{name}“ kann nicht gezeigt werden: restlos kann diesen Plan nicht als Kalenderquelle lesen." ("The leave from “{name}” can't be shown: restlos can't read this plan as a calendar source.") The import's refusal code doesn't show. |

- **Failure:** a failure of `next` or of the open shows an alert at the top of the page, below the heading, which takes the focus (`app.nextFailed`). Its texts are those of [Create](#create), except for the reason `sourceDays`: "Der Zeitraum ist zu lang für die Kalenderquellen dieses Plans. Wähle einen kürzeren Zeitraum." ("The period is too long for this plan's calendar sources. Choose a shorter period.", `new.nextPeriod.sourceDays`). The answers stay, and "Plan anlegen" tries again.
- **Cancel while it runs:** the dialog closes and the plan on screen stays as it was. The answer of `next`, which still comes from the plan's worker, is dropped. Cancel while the text opens stops the fresh worker.

## Checks

"Weiter" checks the steps up to the current one; "Plan anlegen" checks every step. An error keeps the dialog on its step, shows the error below its field and moves the focus to that field, then scrolls the field's wrapper with its label, hint and error into view (`reveal` in `src/ui/controls/reveal.ts`). The field gets `aria-invalid="true"` and the error in its `aria-describedby`. The error goes once the answer it is about changes.

| Step | Error | Field | Text |
| --- | --- | --- | --- |
| `place` | no state chosen | state | "Wähle das Bundesland, in dem du arbeitest." (`new.place.noState`) |
| `periodAndAllowance` | the allowance is no number of the form above | allowance | "Gib eine Zahl ein, zum Beispiel 30 oder 27,5." ("Enter a number, such as 30 or 27.5.") |
| `periodAndAllowance` | the allowance is below 0 (a minus sign) or over 400 days | allowance | "Gib eine Zahl von 0 bis 400 ein." ("Enter a number from 0 to 400.") |
| `periodAndAllowance` | the allowance has more than two decimal places | allowance | "Gib höchstens zwei Nachkommastellen ein, zum Beispiel 27,5." ("Use at most two decimal places, such as 27.5.") |
| `periodAndAllowance` | the last month is before the first | last month | "Der letzte Monat liegt vor dem ersten." ("The last month is before the first.") |
| `periodAndAllowance` | the period has more than 36 months | last month | "Der Zeitraum darf höchstens 36 Monate lang sein." ("The period can be at most 36 months long.") |

A year outside 1583 to 9998 is refused as well (`periodOf`), with "Wähle ein Jahr von 1583 bis 9998." ("Choose a year from 1583 to 9998."). The year selects offer no such year.

## Focus and keys

- **Focus:** the ways-in page's heading takes the focus when the dialog opens; on a rule set, the first step's heading takes it. The next period's heading and the heading of the list of the rule sets from restlos take it when their way shows the page. On every return to the page, Back from step 1, Back from a picked rule set's first step, Back from the list and a cancelled picker of "Aus Regelwerk-Datei…" included, the button of the way the user left takes it (`app.newBack`). Back from the first step of a rule set from restlos gives it to the list's chosen radio. The step's heading takes the focus when a way shows step 1 and on every change of step, Back included.
- **Enter:** Enter submits the step's form, which is "Weiter", or "Plan anlegen" on the last step. In a text field the browser does this. In a select, a checkbox or a radio, and on the step's heading, the form's key handler does it, so a step whose presets fit costs one Enter. An open select list takes Enter itself.
- **Keys of the main screen:** keys typed into a field stay in the field. The main screen's shortcuts, such as V and Ctrl+Z, wait while the dialog is open ([Keyboard shortcuts](keyboard-shortcuts.md)).
- **Escape** and "Abbrechen" close the dialog without asking, and the focus goes back to the element that opened it. Each opening gives the focus back on its close, unless a Create succeeded.
- **On-screen keyboard:** when the visual viewport shrinks, the focused field scrolls into view.
- **Touch:** on a coarse pointer, every radio and checkbox row is at least 2.5rem high.

## Create

"Plan anlegen" sends the setup to the dialog's worker, which builds the plan file and opens it.

- **While it runs:** the primary button reads "Wird angelegt …" ("Creating…", `new.creating`) and is disabled, and so is Back. "Abbrechen" stays and stops the worker. The box for calendar sources stays enabled, and its state when Create ends counts.
- **Success:** the dialog closes and the new plan is the one on screen, not saved yet ([Unsaved state](file-operations.md#unsaved-state)). The toolbar's heading takes the focus ([File operations, New](file-operations.md#new)). Nothing is saved at Create. The plan shows the [first-save note](file-operations.md#first-save-note) until its first save, and the hint line its resting text until its first leave change ([Calendar interaction, First steps](calendar-interaction.md#first-steps)).
- **With the box for calendar sources checked:** after the landing the Kalenderquellen dialog opens on the new plan, with the toolbar's heading as its opener, so its close returns the focus there (`app.sourcesAfterCreate`; [Calendar sources, Dialog](calendar-sources.md#dialog)). The hint line announces its resting text once that dialog is closed. This holds for every way: Empty, a rule set and the next period.
- **Failure:** an alert at the top of the last step takes the focus. It starts with the warning icon of the field errors, and its text names the worker's reason (`new.failed`):

| Reason | Text |
| --- | --- |
| `setup` | "Der Plan konnte mit diesen Angaben nicht angelegt werden. Prüfe die Angaben oder lade die Seite neu." ("The plan couldn't be created with these answers. Check them or reload the page.") |
| `sourceDays` | "Der Zeitraum ist zu lang. Wähle einen kürzeren Zeitraum." ("The period is too long. Choose a shorter period.") |
| `tooLarge` | "Die neue Datei wäre zu groß." ("The new file would be too large.") |
| other | "Etwas ist schiefgegangen. Versuche es noch einmal." ("Something went wrong. Try again.") |

The answers stay after a failure, and "Plan anlegen" tries again.

## Kept answers

- Back keeps every answer of Empty, Back from step 1 to the ways-in page too. A rule set's answers go with Back from its first step and with Cancel ([From rule set](#from-rule-set)). The list's choice of a rule set from restlos stays while the dialog is open and is never kept with the answers ([Rule sets from restlos](#the-list-page)).
- Cancel, Escape and "Aus Regelwerk-Datei…" keep the answers in memory for the page session (`app.newAnswers`), once the steps showed in this dialog or answers were kept before. A dialog that never showed a step keeps nothing, so its presets don't count as answers.
- The next New starts on the ways-in page, whose "Leerer Plan" hint says that the answers are kept. Step 1 then starts from them. The hint shows only for answers kept from an earlier New (`app.newAnswers`), not after Back to the ways-in page within the same dialog, whose answers live in the dialog until it closes.
- A successful Create clears them.
- The next period's answers stay in the dialog while it is open: Back and the way again keep them, the setting of the box for the plan's own leave included. Cancel and Escape drop them, as they belong to the plan on screen; a held file goes with them.
- The box for calendar sources (`app.newSources`) is kept for the New run: Back, Next, the ways-in page, a failed Create, and "Aus Regelwerk-Datei…" with its picker and its open dialog keep it. Cancel, Escape, a successful Create and every New started afresh, from a menu, a button or a plain Open, drop it, so it is never kept across a Cancel. It is never kept with the answers in `app.newAnswers`.
- The answers are never written to the browser's storage.
