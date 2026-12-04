<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: New's calendar step (plan 5, `calendar-sources-new`)

Reviewed: call 14 "New's calendar step" in `2026-11-22-calendar-sources-design.md`, the three options under "Approaches" → "New's calendar step", the flow "User flows" → "New's calendar step", and the carry task under "Plan 4 result" → "For the next plans". The basis is what is built today:
- `new-plan.md` (ways in, steps, Create, kept answers);
- `calendar-sources.md` (opening, focus, live line, the close and the hint line, Adding);
- `calendar-interaction.md`, "First steps";
- `file-operations.md` (New, Unsaved state, First-save note);
- the code where a page leaves a question open: `NewDialog.svelte`, `HintLine.svelte`, `app.svelte.ts` (`#created`, `edit`, `sourceResult`, `undo`, `redo`), `MainScreen.svelte` (the `createdPlans` effect), `controls/Dialog.svelte` (`restoreFocus`), `plan/commands.svelte.ts`, `SourcesDialog.svelte` and `ics-page.svelte.ts` (`add`).

The flows were walked at 375 px and at 1280 × 800, with the keyboard and as a screen reader hears them, on paper. A click-through comes later. The R18 reason (the earlier UX review's checkbox in place of a second Create button) is taken as given and not repeated.

## Sources

- **Microsoft, wizards and check boxes.** A wizard ends on its commit button, and the commit page is "usually the last page of choices". "Follow-Up pages" are for "related tasks that users are likely to perform as follow-up", and "Congratulations pages that do nothing but end the wizard" should go ([Microsoft: Wizards](https://learn.microsoft.com/en-us/windows/win32/uxguide/win-wizards)). The same page asks to "preserve user selections through navigation", Back and Next included. The check box guide says not to use a check box's selection to "display other windows" at once, and to set "the most likely or convenient value" by default when safety isn't a factor ([Microsoft: Check boxes](https://learn.microsoft.com/en-us/windows/win32/uxguide/ctrl-check-boxes)). The older wizard guide allows one exception on the closing page: a check box for an action that starts once the wizard closes ([Microsoft: Wizard pages, previous versions](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/bb246410(v=vs.85))). This supports a box that acts at Create rather than when it is ticked (call 14), and it supports the box being unchecked by default (P6).
- **Calendars: create first, then fill.** Google Calendar creates a calendar from a name and a description only. Importing an `.ics` file and subscribing by URL are separate commands, run on the calendar after it exists ([Google: Create a new calendar](https://support.google.com/calendar/answer/37095?hl=en), [addcal: add an ICS file to Google Calendar](https://addcal.co/blog/how-to-add-an-ics-file-to-google-calendar), [Gingr: subscribe to an .ics calendar](https://support.gingrapp.com/hc/en-us/articles/31264509254413)). This matches the design's choice to import into a real plan (option 1) rather than inside New (option 3).
- **Onboarding checklists.** Checklists that come after sign-up work when they are short, name what the user gets rather than "set up your account", can be revisited and stop showing once done ([Chameleon: checklists](https://www-east-12.chameleon.io/patterns/checklists), [saasui: checklist patterns](https://www.saasui.design/blog/saas-onboarding-checklist-ux-patterns), [Userflow: product onboarding checklist](https://www.userflow.com/blog/the-ultimate-product-onboarding-checklist)). Appcues advises showing a follow-up task in context, after setup, rather than all at once ([Appcues: onboarding UX patterns](https://www.appcues.com/blog/user-onboarding-ui-ux-patterns)). restlos has one optional follow-up, so a single box plus the existing "later" sentence is in proportion. It must still say plainly that the main task is done (P4), and its help text, the resting text, must still arrive (P1, P2).
- **Dialog focus.** The APG asks that the focus go into the dialog on open and back to a sensible element on close, normally the invoking element. When that element is gone, the focus goes to a logical place in the flow ([WAI-ARIA APG: Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialogmodal/)). In this flow the invoking element, "Plan anlegen", is gone with New, so the toolbar's heading is that place (P3).

## Problems

### P1 – The resting text is spent while Kalenderquellen is open, so the close announces nothing (high)

- **Where:** call 14, "only then is the resting text announced"; `HintLine.svelte` (the effect that sets `app.restingAnnounced`), "First steps" in `calendar-interaction.md`.
- **What goes wrong:** this hits a screen reader user who checks the box and adds nothing.
  1. On Empty's last step, check the box and press "Plan anlegen".
  2. `#created` sets `isNew` and raises `createdPlans`. The main screen mounts or updates, and its width becomes known, so `resting` is defined. `restingText` is not empty, because there is no status and nothing to undo.
  3. One frame later the effect puts the text into the hint line's live region and sets `app.restingAnnounced = true`. Kalenderquellen is open by then, or opens in the same update, as a modal `<dialog>`. Everything outside it is inert, and screen readers don't read a live region in inert content. So the announcement is lost, but the flag says it was made.
  4. Press Escape. The focus goes to the toolbar's heading (P3). The live region already holds the text, so nothing changes and nothing is announced. The resting text now shows, but nobody hears it.
- **Fix:** the announcement waits until no modal dialog is open: Kalenderquellen, Plan settings, New, the open dialog and the prompt. The text goes into the live region one frame after the last of them closes, and `restingAnnounced` is set only then. For this the app needs one reactive "a modal dialog is open" value (for example a count that `Dialog.svelte` raises and lowers), which the effect reads. The rule for Create without the box doesn't change: no dialog is open then.

### P2 – Two rules for one line: after the close the hint line shows the source result, not the resting text, and undo and redo end the resting text for good (high)

- **Where:** call 14, "The resting text shows while the plan has no leave change to undo or redo. Source and settings edits don't end it". Against it: `calendar-sources.md`, "The action" (the hint line shows the last result the live line stated); `calendar-interaction.md`, "First steps" ("while it has no change to undo or redo"); `file-operations.md`, "Unsaved state" ("until the first change"); and `HintLine.svelte`'s `restingText`, which needs `!state.canUndo && !state.canRedo` and no status at all. The comment on `app.edit` ("after a source edit there is no status, so the line shows its resting text") is already wrong today, because a source edit makes `canUndo` true.
- **What goes wrong:** three cases, all with the box checked on Empty.
  - **A source was added, then the dialog closed.** `close()` calls `app.sourceResult(last)`, so `app.status` is `{ kind: "source" }`. `announces` is false, so the live region stays empty. The `<span>` beside it shows "„Schulferien Bayern“ hinzugefügt. 30 Tage übrig." `restingText` is "", both because a status exists and because `canUndo` is true. The heading takes the focus, and the screen reader hears only the heading. The resting text, the plan's first-step help ("Mit Tab kommst du in den Kalender…"), never shows and is never announced for this plan, although call 14 says the add doesn't end it.
  - **Nothing was added.** No result, no status, `canUndo` false: the resting text shows. With P1's fix it is announced now, as call 14 wants. This is the only case that matches call 14 today.
  - **Undo and redo of the add.** Ctrl+Z announces "Rückgängig: Hinzufügen von „Schulferien Bayern“. 30 Tage übrig." That is right. Now `canRedo` is true, so the resting text stays off, although the plan has no leave change. Ctrl+Y announces "Wiederholt: …", and `canUndo` keeps it off. Under call 14 the resting text should still be in force in both states. Under the reference it is gone for good.
- **Fix, one rule:** on a new plan, until its first leave step, the hint line shows a preview, else an announced status, else the resting text. A quiet status, which is a calendar source result, doesn't displace the resting text. The first leave step is one that is made, undone or redone.
  - **State:** `app.leaveChanged`, a sticky flag that `#accept` clears. A successful `apply` sets it, and so does an undo or redo of a step without a source or settings label. `restingText` reads this flag instead of `canUndo || canRedo`, and it ignores a status for which `announces` is false.
  - **The three cases then:**
    - after an add, the close leaves the resting text on the line and announces it (P1), with the focus on the heading. The add was already announced by the dialog's live line. A sighted user saw it there, and the legend now lists the source;
    - after nothing added, the same;
    - an undo or redo of a source step is announced and shows in place of the resting text until the next action, as every announced status does. The resting text was already announced once, so it isn't announced again when it comes back.
  - **Plan settings:** "Planeinstellungen geändert." is announced and shows the same way. It doesn't end the resting state.
  - **Plans that aren't new:** unchanged. After the close, the hint line shows the last result quietly, as `calendar-sources.md` says.
  - **The docs** change in the same commit:
    - `calendar-interaction.md`, "First steps": "until its first leave change";
    - `file-operations.md`, "Unsaved state", the bullet on a new plan;
    - `new-plan.md`, Create "Success";
    - `calendar-sources.md`, "The action": except on a new plan before its first leave change;
    - the comment on `app.edit`.

### P3 – The focus after the close has no defined target, and the heading's focus races the dialog's open (medium)

- **Where:** call 14, "Closing it gives the focus to the toolbar's heading"; `MainScreen.svelte`'s `createdPlans` effect, `Dialog.svelte`'s `restoreFocus` (`opener`, else `previous`), and `planCommands.opener`, which keeps the opener of the last opening.
- **What goes wrong:**
  - The `createdPlans` effect focuses the heading after a `tick()`. If Kalenderquellen opens first, the page is inert and that focus call does nothing. If it opens later, `previous` is the heading.
  - `opener` is whatever `planCommands.opener` still holds: undefined, or an element of an earlier opening such as "Plan" or the legend's button, which is still on the page. Steps: open Kalenderquellen from "Plan", close it, run New with the box, and press Escape in Kalenderquellen. The focus lands on "Plan", not on the heading. The hint line's resting text then refers to a focus the user doesn't have.
  - From the start screen ("Neuer Plan") the main screen mounts in the same update, so the heading may not exist yet when the dialog opens.
- **Fix:** the hand-over is one step of the main screen.
  - Create with the box sets `app.sourcesAfterCreate`.
  - The `createdPlans` effect focuses the heading after its tick. When the flag is set, it clears it and calls `planCommands.openSources(heading)`, so the heading is both the opener and `previous`.
  - Kalenderquellen's `initialFocus` is "Aus iCal-Datei…" for this opening only. It falls back to the title when the button is disabled, at 50 sources from a rule set.
  - Escape and "Schließen" then return the focus to the heading from every way in: the start screen, File, More.

### P4 – Nothing in the hand-over says the plan now exists (medium)

- **Where:** call 14, "Create opens Kalenderquellen on the new plan, with the focus on 'Aus iCal-Datei…'"; `calendar-sources.md`, "Opening" and "No sources".
- **What goes wrong:**
  - **A screen reader user** hears "Kalenderquellen, Dialog. Aus iCal-Datei…, Schaltfläche. Noch keine Kalenderquellen. Schulferien gibt es als iCal-Datei (.ics), … Du kannst das auch später über „Plan“ → „Kalenderquellen…“ tun." Nothing says that Create succeeded or that the plan isn't saved. Escape could just as well mean "back to New's summary". The first-save note and "Noch nicht gespeichert" sit behind the modal and are inert.
  - **A sighted user at 375 px** sees a dialog that fills the screen. The toolbar and the first-save note are hidden behind it. At 1280 px they show dimmed behind the backdrop, which helps a little.
  - **From a rule set that brings calendar sources,** the dialog shows their rows below the add buttons. The focus on "Aus iCal-Datei…" skips the line that would tell the user they are there, and no empty paragraph replaces it.
- **Fix:**
  - **A paragraph** under the live line, only in the opening that Create started, until the dialog closes: "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist." ("Plan created. It isn't saved yet; save it when you're done.", `sources.created`).
  - **From a rule set with sources,** one more sentence follows: "{count, plural, one {Eine Kalenderquelle kommt} other {# Kalenderquellen kommen}} aus dem Regelwerk." ("{count, plural, one {One calendar source comes} other {# calendar sources come}} from the rule set.").
  - **The paragraph comes first** in the `aria-describedby` of "Aus iCal-Datei…", before the empty paragraph. The screen reader then hears that Create succeeded, then what to do.
  - **It isn't a live region:** the focus move reads it. It doesn't show on the import pages, since a change of page starts them afresh.

### P5 – The next period gets no box, though its copied iCal sources stop at the old period (medium)

- **Where:** call 14, "The next period's page doesn't get the box, because that plan copies the sources"; R18's last bullet; `calendar-sources.md`, "First read" (the read window is the plan period with 60 days on either side) and "Months and zone" ("Verlängerst du den Plan später, importiere die Datei noch einmal.").
- **What goes wrong:** this hits the returning user, whose most likely way in is the next period.
  1. The 2026 plan has "Schulferien Bayern" from an `.ics` file of single events. Its entries run from November 2025 to February 2027.
  2. In December, "Plan für den nächsten Zeitraum" creates the 2027 plan, which copies the source. The ways-in hint says "Übernimmt … Kalenderquellen".
  3. In 2027 the source shows only January and February. Easter, the summer and the autumn holidays are missing, and the legend still lists the source as if it were complete.

  The copy is exactly the case where an import is needed again. The page offers no box, and no line says so. Only regular repeats (`match`) continue. Issue 0010 (iCal import and export) still has "Update source" open, so the user has to add the new file and remove the old source.
- **Fix:**
  - **The box:** the next period's page gets it too, unchecked, above the actions, with the same label. Its hint there says: "Eine Kalenderquelle aus einer iCal-Datei hat nur die Termine der Monate, die beim Import gelesen wurden; regelmäßige Wiederholungen gehen weiter. Für den neuen Zeitraum fügst du die Datei, zum Beispiel die Schulferien, noch einmal hinzu." ("A calendar source from an iCal file holds only the events of the months read at the import; regular repeats go on. For the new period, add the file again, for example the school holidays.", `new.nextPeriod.sourcesHint`).
  - **The held file:** the box also acts on "Ohne diesen Urlaub anlegen".
  - **An issue:** a copied iCal source that has no single-event entries in the new period should say so in its row, and "Update source" (issue 0010) would replace it. Open a new issue or extend issue 0010.

### P6 – The box: its place, label, hint and default (low)

- **Where:** call 14, first bullet; `new-plan.md`, "Period and allowance" (the summary "Deine Angaben" ends the step, above the buttons).
- **What goes wrong:**
  - **Place:** call 14 gives no place. Inside the step's fieldset, the box is read as part of "Zeitraum und Kontingent". Inside the summary it looks like an answer about the plan. Outside the form, Enter on it wouldn't create, and Enter is New's one-key rule.
  - **Label:** "Kalenderquellen" is a glossary term a first-time user doesn't know. The example in the label helps. It doesn't say where the events come from, nor that the step can be done later.
  - **Default:** call 14 doesn't say whether the box starts checked. A checked box would open a second dialog for a user who just pressed Enter through the steps.
- **Fix:**
  - **Place:** after the summary, outside the step's `<fieldset>` and inside the step's `<form>`, so the form's Enter handler creates from it. It is the last control before the actions. A native `Checkbox` with the 2.5rem row on a coarse pointer.
  - **Default:** unchecked.
  - **Label:** unchanged, "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" (`new.sources.after`).
  - **A hint** that describes it: "Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (.ics). Das geht auch später über „Plan“ → „Kalenderquellen…“." ("Calendar sources show events from a file in the calendar, such as an iCal file (.ics). You can also do this later through "Plan" → "Calendar sources…".", `new.sources.afterHint`).
  - **Not in the summary:** it is no answer about the plan.

### P7 – How long the box's state lasts is undefined, and the rule set's hand-off loses it (low)

- **Where:** call 14; `new-plan.md`, "Kept answers" and "Aus Regelwerk…", which closes the dialog for the picker and opens New again.
- **What goes wrong:**
  - **Back and Next:** check the box and press "Zurück". If the box lives in the step, "Weiter" brings it back unchecked. Microsoft's "preserve user selections through navigation" asks otherwise.
  - **The rule set's hand-off:** check the box on Empty, go back to the ways-in page and choose "Aus Regelwerk…". The dialog closes and opens again on the rule set. Whether the box survives is undefined.
  - **Kept answers:** if it were kept in `newAnswers` across a Cancel, a later New would open a second dialog that this run didn't ask for.
- **Fix:**
  - **One value per New run,** in the app state next to `newRun`, shared by Empty, the rule set and the next period's page.
  - **What keeps it:** Back, Next, the ways, a failed Create, and the "Aus Regelwerk…" hand-off with its open dialog.
  - **What drops it:** Cancel, Escape and a successful Create.
  - **Not part of `newAnswers`,** and never stored in the browser. Every New starts unchecked.

### P8 – "Hinzufügen" on a page without groups moves the focus without saying why (low)

- **Where:** the carry task; `calendar-sources.md`, "Adding", check 2; `ics-page.svelte.ts` `add()`, which today asks for the meaning first.
- **What goes wrong:** the order the reference states is the right one. A page that shows no events shouldn't ask what they mean, and on a page with groups the order meaning → groups follows the page from top to bottom. But with no groups, a sighted user who presses "Hinzufügen" sees only a focus ring jump down to "Monat". Nothing is marked as wrong. A screen reader user hears "In diesen Monaten gibt es keine Termine." as the select's description, which is enough for them. A primary button that does nothing visible goes against the Microsoft guidance to explain rather than silently refuse.
- **Fix:**
  - Keep the order, and build it as the carry task says.
  - The line in the groups' place says what to do: "In diesen Monaten gibt es keine Termine. Wähle andere Monate." ("There are no events in these months. Choose other months.", `sources.ics.noneInMonths`).
  - After a press of "Hinzufügen" it shows in the error style, with `aria-invalid="true"` on the first month's "Monat", until the months change.
  - The e2e step changes with it.

### P9 – The add button that keeps the focus while a file is read: how it looks and acts (low)

- **Where:** the carry task, "The add buttons keep the focus while a pick reads, for example through `aria-disabled`"; `SourcesDialog.svelte` (`disabled={page.full || page.picking}`), `Button.svelte` (no `aria-disabled` today), and `controls.md`, "Buttons", "Disabled".
- **What goes wrong:**
  - **Today:** the focused "Aus iCal-Datei…" becomes `disabled`, and the focus drops to the `<body>` of the dialog. In this flow that hits right after the hand-over, since the focus starts on that button.
  - **With `aria-disabled`,** the button still fires `click` on Enter and Space. `icsInput.click()` would then open a second picker during the read.
  - The look has to match "Disabled" in `controls.md`, or a sighted user sees an active button that does nothing.
  - The `aria-busy="true"` of the area may keep some screen readers quiet about the button's change of state.
- **Fix:**
  - **While picking,** every add button gets `aria-disabled="true"` instead of `disabled`. The 50-source limit keeps `disabled`, because it isn't transient.
  - **The click** does nothing while `page.picking`.
  - **The look:** `control.css` styles `[aria-disabled="true"]` as `:disabled` is styled, and `Button` gains the prop.
  - **The result:** the focus stays on the pressed button, and the live line's "„{file}“ wird gelesen…" says why after 0.5 s.
  - **Orca:** add a check to issue 0085 (manual checks of the Kalenderquellen dialog): Orca, in firefox-esr, announces the focused button's change to unavailable and back, and `aria-busy` doesn't swallow the live line.

## Calls that hold

- **A checkbox, not a second Create button (R18):** it holds. "Plan anlegen" stays the one primary, and Enter creates both ways. The box acts at Create, not when it is ticked (Microsoft's check box guidance).
- **Importing into a real plan after Create (option 1),** not inside New: it holds, and matches how calendar apps do it (Google Calendar).
- **The focus on "Aus iCal-Datei…":** it holds, with P3's fallback to the title and P4's paragraph in its description.
- **A failed Create with the box checked:** it holds. The alert at the top of the last step takes the focus. Nothing opens, the box stays checked (P7), and the next "Plan anlegen" tries again and then opens the dialog. The user expects exactly this: the follow-up only comes once there is a plan.
- **Escape on the import page:** it holds. It goes back to the list, with the focus on the add button that opened the page. Escape on the list closes the dialog, with the focus on the heading (P3) and the resting text announced (P1, P2).
- **A refused pick** ("Das ist keine iCal-Datei (.ics).", too large, too many events): it holds. The refusal shows at the top of the list with the focus on it, the user can pick again, and Escape closes the dialog. With nothing added, the resting text follows.
- **A refused add on the import page:** it holds. The reason shows at the top with the focus on it, the page stays, and Escape goes back to the list.
- **Closing without adding anything:** it holds. The plan is as Create left it, the first-save note shows, and the resting text is announced (P1).
- **Undo of a source added in this flow:** it holds as the reference has it: one step, "Rückgängig: Hinzufügen von „{name}“. {tail}". P2 says what the line shows around it.

## Revised flow

```mermaid
flowchart TD
  N["New, last step (Empty, rule set) or next period's page:<br/>summary · box 'Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien' (unchecked, hint) · Abbrechen · Zurück · Plan anlegen"]
  N -->|"Zurück / Weiter / Aus Regelwerk…"| N2["Box state kept for the New run"] --> N
  N -->|"Abbrechen, Escape"| X["Closed; box dropped; plan on screen unchanged"]
  N -->|"Plan anlegen, failed"| F["Alert at the top, focus on it; box still checked"] --> N
  N -->|"Plan anlegen, box unchecked"| LD["Main screen: focus on the toolbar heading; resting text announced"]
  N -->|"Plan anlegen, box checked"| H["Main screen: heading focused, then Kalenderquellen opens with the heading as opener"]
  H --> K["Kalenderquellen: 'Plan angelegt. Er ist noch nicht gespeichert …' (+ sources from the rule set);<br/>focus on Aus iCal-Datei… (title when disabled); resting text waits"]
  K -->|"pick, reading"| R["Button keeps the focus, aria-disabled; live line: wird gelesen…"]
  R -->|refused| KR["Refusal at the top, focus on it"] --> K
  R -->|read| I["Import page"]
  I -->|"Hinzufügen, no groups"| IG["'Keine Termine. Wähle andere Monate.' as error; focus on Monat"] --> I
  I -->|"Hinzufügen, no meaning"| IT["'Wähle aus, was die Termine bedeuten.'; focus on first radio"] --> I
  I -->|"Abbrechen, Escape"| K
  I -->|"Hinzufügen, added"| KA["List, focus on the new row; live line: „…“ hinzugefügt. … übrig."] --> K
  K -->|"Schließen, Escape"| C["Focus on the toolbar heading; hint line: resting text, announced now (quiet source result doesn't displace it)"]
  C -->|"Ctrl+Z / Ctrl+Y on a source step"| U["Announced: Rückgängig / Wiederholt: Hinzufügen von „…“; resting state goes on"]
  C -->|"first leave change"| E["Resting state ends for this plan"]
```

## Decisions

- **N1** The resting text is announced only once no modal dialog is open; `restingAnnounced` is set then (P1).
- **N2** On a new plan, until its first leave step (made, undone or redone), the hint line shows a preview, else an announced status, else the resting text; a quiet source result doesn't displace it (P2).
- **N3** `app.leaveChanged`, sticky and cleared by `#accept`, replaces `canUndo || canRedo` in `restingText`; four reference pages and `app.edit`'s comment change with it (P2).
- **N4** The main screen's `createdPlans` effect focuses the heading and then opens Kalenderquellen with the heading as opener; the focus goes to "Aus iCal-Datei…", else the title (P3).
- **N5** That opening shows "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist." (`sources.created`), with the rule set's source count, first in the button's description (P4).
- **N6** The next period's page gets the box too, with the hint `new.nextPeriod.sourcesHint` on copied iCal sources; an issue covers a copied source with no days in the new period (P5).
- **N7** The box sits after the summary, outside the fieldset, inside the form; unchecked; hint `new.sources.afterHint`; not in the summary (P6).
- **N8** The box's state lasts for the New run (Back, Next, ways, failed Create, the rule set hand-off) and goes with Cancel, Escape and Create; never in `newAnswers` (P7).
- **N9** "Hinzufügen" checks groups before the meaning; with no groups, "In diesen Monaten gibt es keine Termine. Wähle andere Monate." shows as an error on the first month (P8).
- **N10** While a pick reads, add buttons are `aria-disabled` with a click guard and the disabled look; the 50-source limit stays `disabled`; Orca check added to issue 0085 (manual checks of the Kalenderquellen dialog) (P9).
