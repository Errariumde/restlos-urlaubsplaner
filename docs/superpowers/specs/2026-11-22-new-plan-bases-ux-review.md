<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: plan 3 flow (ways in, From rule set, next period)

Reviewed: the first draft of "Plan 3 flow" in `2026-11-21-new-plan-design.md`, against `new-plan.md`, `file-operations.md` (New, Unsaved changes, Opening, The list, Rule sets), the design's Goals 4–5, calls 3, 4, 7, 8, 13, "UX review result" and "Revised flows", and the earlier UX review's P14–P16. The findings below build on P14–P16 and don't repeat them.

## Sources

- **Office apps, New from template.** Word's File > New shows "Blank document" first, then the templates; a "Personal" category appears only once the user has templates of their own ([Microsoft: Backstage](https://support.microsoft.com/office/start-backstage-with-the-file-tab-04610088-406c-43d0-98a0-c1999ab4ef53), [Microsoft Press: Create and manage documents](https://www.microsoftpressstore.com/articles/article.aspx?p=3178894)). LibreOffice's Templates dialog (File > New > Templates) lists the templates and can import one from a file; you pick a template, and it does not open a document by mistake ([LibreOffice Writer Guide, Working with templates](https://books.libreoffice.org/en/WG262/WG26210-WorkingWithTemplates.html)). In both, picking a template produces a new, untitled document. A template never opens for editing as itself from that path. That supports Q1.
- **Budgeting, a new period from the old one.** YNAB's "Fresh Start" keeps the categories, targets and scheduled transactions, archives the old plan under a new name, and says plainly what it keeps and what it drops ([YNAB: Plan resets and fresh starts](https://support.ynab.com/en_us/plan-resets-and-fresh-starts-HkXYR_c0q.md), [YNAB: Creating a new plan](https://support.ynab.com/en_us/creating-a-new-plan-Hyl4uc5Cq.md)). Users who expected the categories to carry over and found they hadn't were confused ([r/ynab thread](https://lr.in.psf.lt/r/ynab/comments/1e489qy/started_new_budget_categories_didnt_transfer)). So a carry-over has to say what it carried and what it didn't (Q2, Q12).
- **HR tools, a new leave year.** BambooHR carries balances over by policy (none, up to a cap, unlimited) on a carryover date. Requests that span the new year are split in the history, and admins are told to check the balances report after the carryover runs ([BambooHR: Preparing for the new year](https://bamboohr.screenstepslive.com/m/61969/l/799911-preparing-your-account-for-the-new-year), [Create a time off policy](https://bamboohr.screenstepslive.com/m/53906/l/587603-create-a-time-off-policy), [Requests spanning the new year](https://www.bamboohr.com/product-updates/improved-time-off-history-for-requests-spanning-the-new-year)). The tool separates the base entitlement from the carried-over days. In Germany the carry-over also depends on the contract and on rules such as the 31 March deadline ([DATEV: Resturlaub](https://www.datev.de/web/de/unternehmen/loesungen/themen-im-fokus/aktuelle-themen-fuer-unternehmen/resturlaub-uebertragung-verfall-auszahlung)). So restlos is right not to prefill the allowance, but the hint must not mix the base with last year's carry-over (Q3).
- **Tax software, taking over last year.** WISO offers the takeover from the previous year as a button of its own when a new return is created, and the user chooses which data to take over ([Buhl: WISO Datenübernahme](https://www.buhl.de/steuer/steuer-import/), [PC-Welt on WISO](https://www.pcwelt.de/article/1167911/wiso-steuererklaerung-ganz-ohne-papier.html)). Lexware puts it under File and lets the user pick the previous file, with "Andere Daten suchen" when it isn't listed ([Lexware FAQ](https://www.lexware.de/support/faq/faq-beitrag/000020310/)). A returning user expects "take over last year" as the first offer (Q13).
- **Pickers and dialogs opened from inside a dialog.** Carbon: "One modal should never trigger another modal". Infor: at most two levels, with focus traps and accessibility breaking beyond that ([Carbon dialog pattern](https://carbondesignsystem.com/patterns/dialog-pattern), [Infor dialog](https://design.infor.com/patterns/interactions/dialog/), [Smart Interface Design Patterns: the case against nested modals](https://smart-interface-design-patterns.com/articles/the-case-against-nested-modals/)). The APG asks that the focus return to the element that invoked the dialog ([WAI-ARIA APG, Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/)). The file input's `cancel` event works since Firefox 91, so it works in the current ESR ([MDN: HTMLInputElement cancel event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/cancel_event), [caniuse](https://caniuse.com/mdn-api_htmlinputelement_cancel_event)). `showPicker` in `src/ui/files/picker.ts` already maps `AbortError` to `undefined`, so the draft's cancel detection holds.

## Problems

### Q1 – A plan file picked from "Aus Regelwerk…" replaces the plan on screen, and its unsaved changes are lost (high)

- **Where:** "From rule set", "A plan file picked here", and the node `OD -->|a plan file| OP`.
- **What goes wrong:** this hits a returning user who keeps the employer's `.regeln.json` next to their own plan files.
  1. Edit the 2026 plan without saving.
  2. Run New. The prompt comes, and the user presses "Nicht speichern". The reference says it discards nothing until Create.
  3. On the ways-in page, press "Aus Regelwerk…" and pick `Muster_2026.urlaub.json` by mistake. The two files sit side by side in the picker, which shows every `.json`.
  4. A plan file with an empty list opens without the dialog (Opening, "An empty list"). The 2026 plan and its changes are gone. Nothing asked, and the user never chose Create.

  The prompt the user answered said the changes are lost "when a new plan is created" (`prompt.unsaved.text`, case `new`). Opening another file is a different action. Office apps never open a document for editing from their New from template path either (Sources). For a keyboard or screen reader user it is worse: the list doesn't show, so they hear only the toolbar of another plan.
- **Fix:** within a New run, a plan file never opens. The open dialog shows the file's kind and offers a way back:
  - Text: "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Datei öffnen“." ("This file is a plan file, not a rule set. To open it, choose "Open file".")
  - Buttons: "Zurück" ("Back"), which returns to the ways-in page, and "Andere Datei wählen…" ("Choose another file…", primary, with the focus), which opens the picker inside its click.
  - Escape works as "Zurück".
  - The worker that read the file stops. The plan on screen stays as it was.
  - Plain Open is unchanged.

### Q2 – Left-out leave is reported only in the landing's hint line, after Create, when the user can no longer act on it (medium)

- **Where:** "The next period", "A left-out leave", node `L`.
- **What goes wrong:** this hits a user in December with a 13-month plan (2026 and January 2027).
  1. Choose "Plan für den nächsten Zeitraum" and change the period to a custom 24 months.
  2. Press "Plan anlegen". `next` answers `left: "sourceDays"`.
  3. The landing opens. The hint line, which is the place for the first action, now says the January leave isn't there. It is announced once, and the first click on a day replaces it.

  The user who misses the message plans January 2027 without seeing the days already booked there. The one who reads it can't shorten the period any more: the dialog is closed, and the new plan replaces the old one only once it is accepted. They would have to close without saving and start again. The user also loses the resting text's first-action help. Budgeting tools say what was and wasn't carried before the user commits (Sources).
- **Fix:** when `left` is set, the dialog doesn't open the text yet. It stays on the page with a warning alert above the buttons, which takes the focus. The page keeps the text it got.
  - Text per reason (`new.next.left.<reason>`):
    - `sources`: "Der Urlaub aus {name} kann nicht gezeigt werden: Der Plan hat schon 50 Kalenderquellen." ("The leave from {name} can't be shown: the plan already has 50 calendar sources.")
    - `sourceDays`: "Der Urlaub aus {name} kann nicht gezeigt werden: Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Mit einem kürzeren Zeitraum geht es." ("The leave from {name} can't be shown: for this period the calendar sources would hold too many days. A shorter period works.")
    - `tooLarge`: "Der Urlaub aus {name} kann nicht gezeigt werden: Die Datei würde damit zu groß." ("The leave from {name} can't be shown: the file would get too large.")
    - `refused`: "Der Urlaub aus {name} kann nicht gezeigt werden: restlos kann diesen Plan nicht als Kalenderquelle lesen." ("The leave from {name} can't be shown: restlos can't read this plan as a calendar source.")
  - Buttons: Cancel · "Zurück" (to the form, answers kept, focus on the field the reason points at: the period for `sourceDays`, else the include box) · "Ohne diesen Urlaub anlegen" ("Create without this leave", primary).
  - The landing then shows the normal resting text. The hint line carries no left-out message.
  - Any change to the period or the include box drops the held text, and "Plan anlegen" sends `next` again.

### Q3 – The allowance hint invites counting the carry-over twice, and breaks on an overdrawn plan (medium)

- **Where:** "The allowance", the P15 hint.
- **What goes wrong:** this hits a returning user whose contract gives 30 days.
  1. The 2026 plan's allowance is 35 because they included 5 days from 2025, and 3 are left.
  2. The hint reads "Im Plan 2026: 35 Tage Kontingent, davon 3 übrig. Rechne deinen Resturlaub dazu".
  3. The obvious sum is 35 + 3 = 38. The right value is 30 + 3 = 33.

  The plan has no field for the base entitlement, so the app can't split it. HR tools always show the base and the carry-over separately (Sources). Two more cases break the template:
  - With leave planned beyond the allowance, the hint reads "davon -2 übrig".
  - "Resturlaub … wenn er übertragen wird" doesn't say that the 3 days are what would carry over.
- **Fix:** name the parts and say which number is the basis.
  - Remaining 0 or more: "Im Plan {period} hattest du {allowance} Tage, {remaining} davon sind noch nicht verplant. Gib dein Kontingent für den neuen Zeitraum ein: deinen Jahresurlaub, plus Resttage, wenn sie übertragen werden." ("In the plan {period} you had {allowance} days, {remaining} of them not yet planned. Enter your allowance for the new period: your yearly leave, plus remaining days if they carry over.")
  - Remaining below 0: "Im Plan {period} hattest du {allowance} Tage und hast {over} Tage mehr verplant. Gib dein Kontingent für den neuen Zeitraum ein." ("In the plan {period} you had {allowance} days and planned {over} days more. Enter your allowance for the new period.")
  - Use ICU `plural` for "Tag/Tage", and format the numbers as the allowance panel does.

### Q4 – Changing one weekday silently drops the rule set's later week changes (medium)

- **Where:** "Deine Arbeitszeit", "The week preset" and "No change". The rule is call 3: once a weekday changes, the plan keeps one entry and the rule set's entries go.
- **What goes wrong:** this hits a user whose collective agreement moves to a 4.5-day week on 1 July 2027.
  1. The employer's rule set has two week entries: from 2020, and from 2027-07-01 with Friday at ½.
  2. On "Deine Arbeitszeit" the user sees only the first entry's week. They change Wednesday to "halb" because they work part time.
  3. The plan gets one entry for the whole period, and Friday stays "ganz" after July. Nothing on the screen said a change was coming or that it would be dropped.
- **Fix:**
  - When the rule set has a week entry that starts after the preset's day and no later than the default period's last day, the step shows a line above the week: "Das Regelwerk ändert die Arbeitswoche am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." ("The rule set changes the work week on {date}. If you change a day here, your week applies to the whole period.")
  - Once a day changes, the summary's "Arbeitswoche" row adds "(eigene Woche, ersetzt die des Regelwerks)" ("(own week, replaces the rule set's)").
  - The date uses the default period. The line is a static hint and needs no live region.

### Q5 – Empty's step 1 has no way back to the ways-in page, and the kept answers open the wrong page (medium)

- **Where:** "The ways-in page" against `new-plan.md`: "Step 1 has no Back", and "The next New starts from them on step 1".
- **What goes wrong:**
  1. A first-time user presses "Leerer Plan" to see what it asks, then wants "Aus Regelwerk…" after all. Step 1 offers only Cancel and Weiter. The way back is Cancel, then New again, and the prompt again if the plan has unsaved changes.
  2. A user cancels at step 3. Kept answers say the next New "starts on step 1", while the draft says New always opens on the ways-in page. Which one wins is undefined.
  3. When the ways-in page wins, "Leerer Plan" ("Du gibst … selbst an") gives no sign that the earlier answers are waiting.
- **Fix:**
  - Empty's step 1 gets "Zurück" to the ways-in page, which keeps Empty's answers.
  - New always opens on the ways-in page. While Empty's answers are kept, the hint of "Leerer Plan" reads "Deine Angaben vom letzten Mal sind noch da." ("Your answers from last time are still there.").
  - Change `new-plan.md`, "Buttons" and "Kept answers", in the same commit.

### Q6 – The P14 note: its wording contradicts the prompt, and its focus and failure are undefined (medium)

- **Where:** "The ways-in page", "P14".
- **What goes wrong:**
  1. The user has just pressed "Nicht speichern", and the next screen tells them "Speichere diesen Plan zuerst". It reads like the app ignored their answer. It doesn't say what goes wrong otherwise.
  2. On a successful save "the note goes". The "Speichern" button had the focus, so the focus drops to the `<dialog>` or the body. A keyboard user has to tab to find their place, and a screen reader says nothing.
  3. A failed or cancelled save: the status line sits behind the modal dialog, so nothing visible says what happened.
  4. Firefox ESR saves by download, so a download note would appear behind the dialog.
- **Fix:**
  - Text: "Dieser Plan hat ungespeicherte Änderungen. Der neue Plan übernimmt sie, die Datei dieses Plans aber nicht. Speichere zuerst, wenn beide übereinstimmen sollen." ("This plan has unsaved changes. The new plan takes them over, but this plan's file doesn't. Save first if both should agree.") The button stays "Speichern".
  - After a successful save, the focus moves to the "Plan für den nächsten Zeitraum" button, and a polite live region in the dialog says "Gespeichert." ("Saved."). A cancelled save picker keeps the note and the focus on its button.
  - A failed save shows its message inside the note, as `role="alert"`, and keeps the button.
  - The download note waits until the dialog closes.

### Q7 – A failed `setupData` on the ways-in page is undefined (medium)

- **Where:** "The worker".
- **What goes wrong:** today a failed `setupData` replaces the dialog with "Neu konnte nicht starten" and Cancel only. That happens even though "Aus Regelwerk…" uses another worker and "Plan für den nächsten Zeitraum" uses the plan's worker. If the ways-in page shows that alert at once, the next-period way, the one a December user wants, becomes a dead end for no reason.
- **Fix:**
  - While the ways-in page shows, a failure of `setupData` changes nothing on it.
  - Choosing "Leerer Plan" then shows the alert on the step page, with "Zurück" and Cancel. `new.setupFailed` stays as it is.
  - Ways 2 and 3 stay usable.

### Q8 – The rule set's notice gives the focus to Cancel, so Enter cancels, and its German is awkward (medium)

- **Where:** "The open flow", "A rule set". The rule is "The first button takes the focus" in `file-operations.md`, The list.
- **What goes wrong:** a keyboard user picks a clean `.regeln.json` through "Aus Regelwerk…". The notice shows Cancel and "Plan damit anlegen", and Cancel has the focus. Enter, the obvious key, returns them to the ways-in page, and they have to pick the file again. "bearbeiten kann restlos es noch nicht" is also hard to parse. With an Error, the notice doesn't say what "these parts" are.
- **Fix:**
  - Focus: a rule set without an Error gives the focus to "Plan damit anlegen". A rule set with an Error gives it to Cancel, as a plan file with an Error does now. The button order stays the same.
  - Text: "Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen. Regelwerke bearbeiten kann restlos noch nicht." ("This file is a rule set. You can create a plan from it. restlos can't edit rule sets yet.")
  - With an Error, put this first: "Die Teile mit einem Fehler werden nicht übernommen." ("The parts with an Error aren't taken over.")
  - Within a New run, the open dialog's title stays "{name} öffnen". Changing it is not needed.

### Q9 – "Regelwerk: {name}" is never announced (low)

- **Where:** "Plan damit anlegen", the source line above the steps.
- **What goes wrong:** the focus goes to the step heading, "Schritt 1 von 2: Deine Arbeitszeit". A screen reader user never hears which rule set the plan uses, or that the steps differ from Empty's.
- **Fix:** give the dialog's `aria-describedby` the source line, so it is read when the dialog opens. The heading's accessible name stays as it is.

### Q10 – The summary hides what the rule set fixed (low)

- **Where:** "Zeitraum und Kontingent", "The summary starts with the rule set's name".
- **What goes wrong:** a rule set with a state skips "Wo arbeitest du?". An employee who works in a branch in another state never sees the state the plan uses, and gets the wrong holidays. The summary is the last place to see it.
- **Fix:**
  - The summary lists every row Empty lists, so the place of work, the local holidays and the smallest leave unit are there too.
  - Each fixed row adds "(aus dem Regelwerk)" ("(from the rule set)").
  - No edit link is needed: the employer decides those parts.

### Q11 – Cancel while `next` runs leaves the plan on screen slow (low)

- **Where:** "Create", "Cancel while `next` runs".
- **What goes wrong:** `next` on a plan near its limits runs on the plan's own worker. After Cancel, the user's first clicks in the plan wait in that worker's queue until the dropped `next` finishes, and the plan looks frozen.
- **Fix:**
  - The plan's worker only writes the current file (`writeFile`), which is the cheap part.
  - A fresh worker gets that text and the setup, runs `importOtherPlan` and `nextPlanFile`, and keeps the result as the new session.
  - Cancel at any point terminates the fresh worker, and the plan's worker is free at once.
  - The user sees the same flow. Only the worker split changes.

### Q12 – Way 3's hint goes against the glossary and doesn't say what is left behind (low)

- **Where:** "The ways", way 3.
- **What goes wrong:**
  - "Regeln" and "Kalender" aren't glossary terms. The glossary has "Tagesregeln" and "Kalenderquellen".
  - "aus Neuer Plan" is ungrammatical German.
  - The hint doesn't say that the days, the overrides and the notes are not taken over. YNAB users who weren't told what carries over were confused (Sources).
- **Fix:** "Übernimmt Arbeitswoche, Tagesregeln und Kalenderquellen aus „{name}“. Zeitraum und Kontingent gibst du neu an; die verplanten Tage bleiben im alten Plan." ("Keeps the work week, day rules and calendar sources of "{name}". You enter the period and allowance anew; the planned days stay in the old plan.")

### Q13 – A returning user's likely way is last (low)

- **Where:** "The ways", the order.
- **What goes wrong:** from the editor in the autumn, "Plan für den nächsten Zeitraum" is the likely choice, but it sits third, under the longest hint. Tax software offers "take over last year" first when a previous year exists (Sources).
- **Fix:** while way 3 shows, put it first. It never shows on the start screen, so the start screen's order stays the same.

### Q14 – The include box without an overlap (low)

- **Where:** "The include box".
- **What goes wrong:** for calendar year to calendar year, the box is unchecked and its hint says "zum Beispiel im Januar". Checking it changes nothing visible in the new plan, and the user can't tell why.
- **Fix:** without an overlap, the hint reads "Die Zeiträume überschneiden sich nicht, der neue Plan zeigt damit keine Tage." ("The periods don't overlap; the new plan shows no days from it."). The box stays, so the layout doesn't jump when the period changes.

### Q15 – The unit line has no label for other units (low)

- **Where:** "Deine Arbeitszeit", "The smallest leave unit".
- **What goes wrong:** a rule set may set any unit down to 1/32, for example ¼. The draft gives only "Halbe Tage".
- **Fix:**
  - 480 units: "Ganze Tage" ("Whole days").
  - 240 units: "Halbe Tage" ("Half days").
  - Any other unit: "{fraction} Tag" ("{fraction} day"), with the fraction as the day detail writes it.
  - Always add "(aus dem Regelwerk)".

### Q16 – Way 3 on the built-in example (low)

- **Where:** "The ways", way 3, "shows only while a plan is open".
- **What goes wrong:** the example counts as an open plan. A next period from a demo has a made-up contract and makes little sense. P14's "Speichern" there is "Save as own file", which confuses.
- **Fix:** way 3 doesn't show while the example is on screen.

### Q17 – The focus on a return to the ways-in page (low)

- **Where:** a cancelled picker, Cancel in the open dialog, the refusal's OK, and Back from the first rule set step or Empty's step 1.
- **What goes wrong:** each return puts the focus on the heading. A user who wanted to try again has to Tab back to the way they used. The APG asks for the focus to return to the element that invoked the dialog.
- **Fix:**
  - The first open still focuses the heading.
  - Every return focuses the button of the way the user left. The dialog's name and the button's hint give the context.
  - When a dialog opened from the rule set's notice is cancelled, the focus goes back to the button that started the New run, such as "Neuer Plan" or "Datei".

### Q18 – Back from the next-period page loses the typed allowance (low)

- **Where:** the node `N -->|Zurück| W`.
- **What goes wrong:** the user types 33, goes Back to check the save note, presses way 3 again, and the field is empty.
- **Fix:** keep the next-period answers while the dialog is open. Cancel drops them: they belong to the plan on screen, and the plan may change.

### Q19 – "Plan damit anlegen" from plain Open goes Back to a page the user never saw (low)

- **Where:** "Plain Open", together with "Back on the first rule set step".
- **What goes wrong:** this hits a user who came through "Datei öffnen".
  1. Pick a rule set and press "Plan damit anlegen".
  2. Press "Zurück" on the first step.
  3. The ways-in page appears, which this user never saw. It is a sensible page, but nothing on it says the rule set is gone and must be picked again.
- **Fix:** on that return, the hint of "Aus Regelwerk…" reads "Wähle das Regelwerk noch einmal, um damit weiterzumachen." ("Choose the rule set again to go on with it.") until the dialog closes.

## Calls that hold

- **Buttons, not a radio group,** on the ways-in page: they hold. Each button's hint is tied to it with `aria-describedby`, and the buttons sit in a group named by the heading.
- **The page shows at once** while `setupData` loads: it holds, together with Q7's failure rule.
- **"Aus Regelwerk…" closes the dialog before the picker:** it holds. It avoids nested modals and keeps the picker inside the click (Carbon, Infor).
- **Cancel in the open dialog returns to the ways-in page:** it holds. So do Escape and the refusal's OK.
- **A plan file picked from "Aus Regelwerk…" opens for planning:** change it, see Q1.
- **The fixed country as text:** it holds. Add it to the summary (Q10).
- **The week preset, and `undefined` while unchanged:** it holds. Add Q4's line for later entries.
- **The unit as a static line:** it holds, with Q15's labels.
- **The rule set's answers not kept on Cancel:** it holds. The file has to be picked again anyway, and Empty's answers stay apart from them.
- **The include box follows the period until touched:** it holds. It comes after the period in reading order, so its state is read once the period is set. Add Q14's hint.
- **The left-out leave in the landing's hint line:** change it, see Q2.
- **Cancel while `next` runs:** the user-facing behaviour holds. Change the worker split, see Q11.
- **The step line counts only the steps shown, fixed from the first step:** it holds.
- **The P14 note instead of a second prompt:** it holds, with Q6's wording and focus.
- **The 9999 error under the period:** it holds.
- **`previousName` from the file name without `.revN`:** it holds.

## Revised diagrams

```mermaid
flowchart TD
  W["Ways-in page (way 3 first when shown; focus on the heading on open, on the way's button on return)"] -->|"Aus Regelwerk…: the dialog closes, the picker opens in the click"| PK[File picker]
  PK -->|cancelled| W
  PK -->|a file| OD["Open dialog: reading, checking, list"]
  OD -->|"a plan file (New run)"| PF["'Diese Datei ist eine Plandatei, kein Regelwerk.' Zurück · Andere Datei wählen… (focus)"]
  PF -->|"Zurück, Escape"| W
  PF -->|"Andere Datei wählen… (picker in the click)"| PK
  OD -->|refused| RF["Refusal; OK returns to the ways-in page"]
  OD -->|"rule set without an Error: focus on Plan damit anlegen"| L["New dialog, loading; dialog described by 'Regelwerk: {name}'"]
  OD -->|"rule set with an Error: focus on Cancel; Plan ohne diese Teile anlegen"| L
  OD -->|"Cancel, Escape"| W
  L --> Q{Rule set has a state?}
  Q -->|no| P1["Schritt 1 von 3: Wo arbeitest du? Country as text"]
  Q -->|yes| P2
  P1 --> P2["Deine Arbeitszeit: week preset; line on later week entries; unit line"]
  P2 --> P3["Zeitraum und Kontingent; summary with every row, fixed ones marked 'aus dem Regelwerk'"]
  P3 -->|Plan anlegen| C["planFromRuleSet → landing"]
  P1 -->|"Zurück on the first rule set step"| W2["Ways-in page, focus on Aus Regelwerk…; the rule set's worker stops"]
  P2 -->|"Zurück on the first rule set step"| W2
```

```mermaid
flowchart TD
  W[Ways-in page] -->|"Plan für den nächsten Zeitraum"| N["One page: period shifted; allowance empty, hint with last plan's numbers (Q3); include box by overlap"]
  N -->|"Zurück: answers kept while the dialog is open"| W
  N -->|"Cancel, Escape"| X["Closed; the plan on screen unchanged"]
  N -->|Plan anlegen| B["busy: the plan's worker writes the text; a fresh worker builds next"]
  B -->|"ok, nothing left out"| L["Landing as for Empty, resting text"]
  B -->|"ok, leave left out"| LW["Warning alert on the page, focus on it: reason text. Cancel · Zurück · Ohne diesen Urlaub anlegen"]
  LW -->|Ohne diesen Urlaub anlegen| L
  LW -->|"Zurück: focus on the period or the include box"| N
  B -->|failed| AL["Alert at the top of the page, focus on it; answers kept"]
  B -->|"Cancel while busy: the fresh worker stops"| X
```
