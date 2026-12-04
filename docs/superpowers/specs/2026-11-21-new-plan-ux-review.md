<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: the New flow and the New dialog

Reviewed: the design `docs/superpowers/specs/2026-11-21-new-plan-design.md` (Goals, calls 10 to 17, "User flows", open questions), the plan `docs/superpowers/plans/2026-11-21-new-plan-dialog.md` ("Decisions this plan makes"), the reference pages `start-screen.md`, `file-operations.md`, `controls.md`, `screen-sizes.md`, `calendar-interaction.md`, the explanation `ui-principles.md`, the spec section "First start", and issue 0024 (UX proposals for the UI branch). I also read the code the dialog will sit on: `src/ui/controls/Dialog.svelte`, `src/ui/controls/Segmented.svelte`, `src/ui/screens/StartScreen.svelte`, `src/ui/screens/Toolbar.svelte`, `src/ui/files/new-setup.ts`, and the local rule texts in `src/data/holidays/i18n/de.json`.

Facts from the code that the findings below depend on:

- `Dialog.svelte` puts the focus on the **first enabled action button** when it opens. In the New dialog that is Cancel (or Back).
- `Segmented.svelte` has no arrow-key handling: every segment is its own button and its own Tab stop.
- The toolbar's `<h1>` shows the contract name, else "restlos". Empty creates no contract name, so a new plan's title is "restlos".
- The hint line is empty on a fresh plan outside the selection mode. Only the touch selection mode has a resting text.
- The start screen has no language switch.
- Recovery copies are not built yet. A new plan exists only in memory until its first save, and only the browser's generic `beforeunload` dialog protects it.

---

## 1. Research findings

### Multi-step forms and wizards

- **GOV.UK Design System, Question pages** – https://design-system.service.gov.uk/patterns/question-pages
  Start with one question per page. Use the legend or label **as the page heading**, so screen readers hear it once. Every page gets a Back link. The button is "Continue", not "Next". Test without a progress indicator first. If you need one, use a simple caption such as "Question 3 of 9", and show a total only when you can count the questions reliably.
- **GOV.UK Service Manual, Structuring forms** – https://www.gov.uk/service-manual/design/form-structure
  One thing per page means one piece of information, **one decision** or one question. Pages can be merged where research shows they belong together.
- **GDS blog, "One thing per page"** – https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/
  The original argument for splitting forms up. Its comments name the cost: more page turns and more navigation on mobile.
- **GOV.UK Design System, Recover from validation errors** – https://design-system.service.gov.uk/patterns/validation/
  Validate when the user tries to continue, not when they leave a field. Keep what they entered, show the error next to the field, and move the focus there (to the summary on longer pages).
- **GOV.UK Design System, Check answers** – https://design-system.service.gov.uk/patterns/check-answers
  A summary of the answers before the final action, built from a summary list.
- **Nielsen Norman Group, Wizards** – https://www.nngroup.com/articles/wizards/
  Wizards suit novice users and infrequent processes such as setup. They cost more clicks than a single form. Give each step a short, descriptive label and show where the user is. Let users leave and come back without re-entering data. Choose sensible defaults on first use, and reuse the previous answers as defaults later.
- **U.S. Web Design System, Step indicator** – https://designsystem.digital.gov/components/step-indicator/
  Use a step indicator only with three or more steps, and **not** when the number of steps changes with the user's answers. Put "Step 3 of 5" with a real heading below it. The indicator is not navigation of its own: Back and Next do that.
- **W3C WAI, Multi-page forms** – https://w3.org/WAI/tutorials/forms/multi-page/
  Show the step in the title and the main heading ("Shipping address (Step 2 of 4)"). Let users go back to completed steps without losing what the current step holds.
- **ESDC accessibility course, Multi-step forms** – https://bati-itao.github.io/learning/esdc-self-paced-web-accessibility-course/module6/multi-step-forms.html
  In a single-page multi-step form, move the focus to the new step's first field or to its heading (with `tabindex="-1"`), and validate the current step before showing the next one. Don't change the document title for a single-page form.
- **W3C WCAG 3 draft, Current step indicated** – https://www.w3.org/WAI/WCAG3/informative/layout/user-orientation/current-step-indicated/
  The current step of a process must be identifiable, for example with `aria-current="step"`.

### Creating a document with a setup

- **LibreOffice Help, Start Center and Templates** – https://help.libreoffice.org/latest/bn/text/shared/guide/startcenter.html and https://books.libreoffice.org/en/WG262/WG26210-WorkingWithTemplates.html
  "New" is blank and immediate. "New from template" is a separate entry (the Templates button, Ctrl+Shift+N) that picks a template and then opens a document. Neither asks where to save.
- **draw.io, Create a new diagram** – https://drawio.com/doc/faq/new-diagram
  File > New offers Blank or a template from a library, then Create. The storage location comes up separately and can be chosen later through Save as (https://www.drawio.com/docs/manual/storage-location-select/).
- **YNAB, Creating a new plan / Fresh Start** – https://support.ynab.com/en_us/creating-a-new-plan-Hyl4uc5Cq.md and https://www.ynab.com/the-logic-art-of-a-ynab-fresh-start/
  A yearly restart keeps the categories and the setup and drops the transactions, which is the same idea as "Based on the current file". After creation the app shows a short **first-steps checklist** on its home screen instead of more setup screens.

### When to ask for the save location

- **Apple Human Interface Guidelines, File management** – https://developer.apple.com/design/human-interface-guidelines/file-management
  A new document is "Untitled" until the person names it. The save interface (name, place) comes at the first explicit Save, not at creation. An "Edited" marker in the title shows unsaved state.
- **Apple, Document-based app behaviors (archive)** – https://developer.apple.com/library/archive/documentation/DataManagement/Conceptual/DocBasedAppProgrammingGuideForOSX/StandardBehaviors/StandardBehaviors.html
  Untitled documents are kept safe automatically, and Save on an untitled document opens the save panel.
- **web.dev, Excalidraw and Fugu** – https://web.dev/articles/excalidraw-and-fugu
  With File System Access, the **first save** asks for the place and later saves overwrite silently. Without it, every save is a download, and repeated saves pile up numbered files in Downloads.
- **Chrome Developers, browser-fs-access** – https://developer.chrome.com/docs/capabilities/browser-fs-access
  The download fallback is the complete path for browsers without the API. Apps should design for both.
- **caniuse, showSaveFilePicker** – https://caniuse.com/mdn-api_window_showsavefilepicker
  Firefox does not support it in any version, and Mozilla's position on the API is negative (https://web-platform-dx.github.io/web-features-explorer/features/file-system-access). In the Firefox ESR, a "save at creation" step can only be a download.
- **Mozilla Support, How file downloads are handled in Firefox** – https://support.mozilla.org/en-US/kb/manage-downloads-preferences-using-downloads-menu
  By default Firefox doesn't ask where to save: the Downloads panel opens, and the file goes into the downloads folder.
- **TiddlyWiki, Getting started / Saving with Firefox** – https://tiddlywiki.com/static/GettingStarted.html and https://tiddlywiki.com/static/Saving%2520with%2520FireFox.html
  New users of a download-saving app get lost in `file(1).html` copies and open the wrong one. The forum advice is Firefox's "always ask where to save" setting, which restlos's download note already names.

### The empty state after creation

- **Nielsen Norman Group, Empty states in complex applications** – https://nngroup.com/articles/empty-state-interface-design and the video https://www.nngroup.com/videos/empty-states-in-application-design-guidelines/
  An empty state should show the system status, teach how the interface works, and give a **direct path to the key task**. First use is a teachable moment.
- **Smashing Magazine, The role of empty states in onboarding** – https://smashingmagazine.com/2017/02/user-onboarding-empty-states-mobile-apps
  Say what will appear in the empty area and offer one clear first action. Don't just decorate it.

**What this means for restlos:** the research supports a **short** wizard. Few steps, each one decision, headed by its question, with the focus on that heading, validation on Continue, and answers kept on Back. Ask for the save location at the **first Save**, not at Create. Spend the effort saved on a landing that says "this plan isn't saved yet" and shows how to book the first day.

---

## 2. Answers to the open questions

### 2.1 Steps or one page

**Recommendation: keep steps, but three, not five.** Group by decision:

1. **"Wo arbeitest du?" ("Where do you work?")**: country, state, and, below the state once it is chosen, that state's local rules.
2. **"Deine Arbeitszeit" ("Your working time")**: the work week, the 24 and 31 December box, and the smallest leave unit.
3. **"Zeitraum und Kontingent" ("Period and allowance")**: the period, the allowance, and a short summary of the earlier answers above Create.

Take the language out of the steps (see 2.6 below and problem P9).

**Reason:**
- In Empty only two answers have no usable default: the state and the allowance. Five steps make a first-time user press Next three times past screens that are all defaults.
- One scrolling page would hide that a choice depends on another. The local rules exist only after a state is picked.
- On a 375 px dialog at 85 % height, a ten-field page becomes a long scroll inside a modal. The scroll box is a Tab stop and the actions sit below it, a known weak spot on phones with the keyboard up.
- Three steps match "one decision per page" (GOV.UK Service Manual) and keep the wizard benefit for infrequent setup (NN/g).
- The USWDS threshold is three steps, so "Schritt 2 von 3" still makes sense.
- **Based on the current file** becomes exactly step 3 of this shape: one page, with no step line.
- **From rule set** shows step 1 only when the rule set has no state, then steps 2 and 3. Its count is known once the rule set has been read, so it no longer changes mid-flow.

### 2.2 The first save as part of creating

**Recommendation: don't ask where to save at Create, in any browser.** Make the unsaved state impossible to miss after Create instead (problem P2).

**Reason:**
- **Firefox ESR:** without `showSaveFilePicker`, a save at Create can only be a download. That drops an empty `restlos_2027.urlaub.json` into Downloads. The first real save then becomes `restlos_2027.rev2.urlaub.json`, or `restlos_2027(1).urlaub.json` in some setups. That is the numbered-copy confusion the TiddlyWiki forums show, and it would start before the user has booked anything.
- **Chromium:** the picker would have to open synchronously inside the Create click, before the worker has built the file, as `file-operations.md` requires ("Inside the click"). A cancel in that picker then needs its own state: was the plan created or not? Two browsers would get two different Create flows.
- **Desktop precedent:** Apple's HIG, LibreOffice and draw.io all ask at the first Save, not at New.
- **Proposal 1 of issue 0024 (UX proposals for the UI branch)** is really about not losing work. A persistent note with a Save button meets that goal in both browsers without these costs (see P2).

**Record:** proposal 1 of issue 0024 is "changed": the first save is not part of Create, and a first-save note stands in for it.

### 2.3 The local rules step for a state without local rules

**Recommendation: dissolve the step.**
- The local rules move into step 1, directly below the state. They show only when the chosen state has some (BY, SN, TH), and a live region doesn't announce them: a short static line "Für Bayern gibt es zwei örtliche Feiertage." ("Bavaria has two local holidays.") appears with them.
- The 24 and 31 December box moves to step 2 ("Your working time"). It is a working-time rule of the employer, not a local holiday.

**Reason:**
- A step that holds a single unrelated checkbox in 13 of 16 states is a dead turn.
- "Gilt an meinem Arbeitsort" ("applies at my place of work") reads naturally right after "Bundesland" ("State"): it is the same question, made more precise.
- The eve rule is about how much work a day needs, which is what step 2 is about.

### 2.4 The smallest leave unit

**Recommendation: keep it in the working time step, but phrase it as a question with consequences.**
- **Legend:** "Kleinste Urlaubseinheit" ("Smallest leave unit"), the glossary term.
- **Options:**
  - "Halbe Tage – du kannst auch einen halben Tag Urlaub nehmen" ("Half days – you can also take half a day off");
  - "Nur ganze Tage – Urlaub gibt es nur tageweise" ("Whole days only – leave comes in whole days").
- **Order:** half days first, as the default.
- **A hint below the group:** "Steht meist im Arbeitsvertrag oder Tarifvertrag. Du kannst es später ändern." ("Usually in your employment contract or collective agreement.") Write "später ändern" only once the contract dialog of issue 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog) exists. Until then, write nothing about changing it.

**Reason:**
- The bare words "Ganze Tage / Halbe Tage" directly under seven weekday rows that also say "½" read as a second work week setting, not as a rule about booking leave. The hint saying what each option allows removes that misreading.
- It belongs with the working-time rules because, like the week, it comes from the contract.
- The default of half days is right: it is the reader's default, the example's value, and the more permissive choice. Booking a half day where the contract allows only whole days shows up immediately in the calendar.

### 2.5 The landing

**Recommendation:** the landing gets three things. Each one is defined in P2 and P3.

1. **A first-save note under the toolbar.** It uses the same place and form as the download note: "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht." ("This plan isn't saved yet. Save it as a file so it isn't lost."), with a "Speichern…" ("Save…") button. It goes after the first save, and it doesn't come back.
2. **A resting text in the hint line until the first change:** "Klicke auf einen Tag, um Urlaub einzutragen. Mit Shift-Klick oder Ziehen trägst du mehrere Tage ein." ("Click a day to book leave. Shift-click or drag to book several days."). Touch and keyboard get variants: "Tippe auf einen Tag …" ("Tap a day …"), and "Leertaste trägt den markierten Tag ein" ("Space books the focused day"). Announce it once, through the hint line's live region, right after the landing.
3. **The allowance panel** already says "30 Tage übrig" ("30 days left"). That confirms the allowance arrived.

**Reason:** NN/g's empty-state guidelines say to show the status and the key task. Today the user lands on a calendar with an empty hint line and a title that says "restlos". Nothing says that the plan exists only in this tab, or how to book the first day.

### 2.6 One more open point: the language

**Recommendation:**
- Put the toolbar's language switch on the **start screen** as well, top right. That is where a first-time user meets the language.
- In the dialog, keep the switch at the top of step 1, outside the fieldset, labelled by its icon and "Sprache / Language".
- Drop "Language" from the step's legend.

**Reason:**
- The language is a device setting, not part of the plan. Putting it inside a step called "Language and region" mixes the two.
- A user whose browser language is wrong otherwise reads the start screen and the first step in the wrong language before they can change it.

---

## 3. Flow problems, ranked

Each problem gives where it is, what goes wrong for the user, and the fix.

### P1 – The dialog opens with the focus on Cancel (high; plan 2, Task 4)

- **Where:** `Dialog.svelte` focuses the first enabled action button on open.
- **What goes wrong:**
  - Keyboard and screen reader users land on "Abbrechen" ("Cancel"). They hear "Neue Plandatei, dialog, Abbrechen, button" and have to Shift-Tab back through the actions to reach the first field.
  - Enter right after opening cancels the dialog.
  - The same thing happens after each step change, unless the new focus rule covers the opening too.
- **Fix:**
  - Give `Dialog` an optional `initialFocus` element.
  - On open, and on each step change, focus the step's heading (`tabindex="-1"`), which holds the step line and the question (see P5). Then Tab reaches the first field.
  - While `setupData` loads, the focus is on that heading as well, and the fields appear below it. Don't move the focus when they arrive.

### P2 – A new plan's unsaved state is quiet, and nothing guards it but `beforeunload` (high; plan 2, Task 3)

- **Where:** Goal 6 and call 15: the status line says "noch nicht gespeichert" ("not saved yet") in muted text, and the toolbar scrolls away (`screen-sizes.md`, "Status line").
- **What goes wrong:**
  - Recovery copies don't exist yet. A first-time user books leave for twenty minutes and closes the tab. They get the browser's generic "Leave page?" dialog, which has no app text, and lose everything.
  - The window title "• restlos_2027.urlaub.json – restlos" looks as if a file of that name exists somewhere.
- **Fix:**
  - **A first-save note**, placed and built like the download note (`role="note"`, in the flow under the toolbar): "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht." with the button "Speichern…" ("Save…"), which runs Save as inside its click.
  - **When it goes:** at the first successful save, and only then. It has no close button: it states a fact that is true until the save. If a close button is wanted, closing hides the note for the page session, and the status line keeps the state.
  - **Its place:** a new row under "Download note" in `screen-sizes.md`. It never shows together with the download note: the first download is the first save.
  - **The window title:** "• Neuer Plan – restlos" ("• New plan – restlos") while the plan has never been saved.
  - **The status line:** "Noch nicht gespeichert" ("Not saved yet") alone. The suggestion `restlos_2027.urlaub.json` shows up in the save picker or as the download's name. Showing it earlier suggests a file that doesn't exist.
  - **Restore later:** the recovery package's restore page keeps the Save as suggestion as the plan's name, as the spec says. It adds the time, so two new plans can be told apart (see P18).

### P3 – The landing gives no first action (high; plan 2, Task 3 or Task 4)

- **Where:** after Create, the main screen title has the focus, the hint line is empty, and the calendar shows today or the period's first day.
- **What goes wrong:** the user doesn't know that a single click books a full day, that Shift-click and drag book ranges, or that right-click and long press open the day detail. Many will look for a "Book leave" button.
- **Fix:**
  - Give the hint line a **resting text** (a new catalog key such as `hint.firstUse`, with pointer, touch and keyboard variants chosen as the touch selection mode chooses today) while the plan is new and has had no change yet. The first change replaces it, as every result does.
  - After the landing, the focus stays on the title, as for every open (`start-screen.md`). The hint line announces the resting text once.
  - The same text helps after "View example", but limit it to new plans for now.

### P4 – Enter doesn't move on, and the button labels are generic (high; plan 2, Task 4)

- **Where:** call 13. Each step is a `fieldset`, and nothing says that a step is a `<form>`.
- **What goes wrong:**
  - Enter in the allowance field, the year field or a radio does nothing. Users expect Enter to continue, and on the last step to create.
  - Without a form there is no implicit submit.
- **Fix:**
  - Wrap each step in a `<form>` whose `submit` (with `preventDefault`) runs Next, or Create on the last step.
  - Order the actions Cancel · Back · Next/Create, with the primary last, as in the unsaved changes prompt. The primary is the form's submit button.
  - On step 1, leave Back out rather than disabling it.
  - Labels:
    - "Weiter" ("Continue"), as GOV.UK does;
    - "Zurück" ("Back");
    - on the last step "Plan anlegen" ("Create plan"), not the bare "Anlegen";
    - for Based on the current file, also "Plan anlegen".
  - Check that Enter inside an open native `<select>` list only closes the list (see section 5).

### P5 – The focus lands on a `<legend>`, and the step line is separate from it (medium-high; plan 2, Task 4)

- **Where:** call 13: "Next moves the focus to the next step's legend", and the step line "Schritt 2 von 5" is a separate line.
- **What goes wrong:**
  - A legend is not focusable. With `tabindex="-1"`, Orca and NVDA read its text, but often not the group's role or the step position.
  - The step line, if it is a plain paragraph above the fieldset, goes unheard.
- **Fix:**
  - Make each step's legend contain a heading, as GOV.UK does (`<legend><h3 tabindex="-1">…</h3></legend>`). Its text holds both parts: "Schritt 2 von 3: Deine Arbeitszeit" ("Step 2 of 3: Your working time"), with "Schritt 2 von 3" shown as a small caption line inside the heading.
  - Focus that heading.
  - Skip `aria-current` lists and `<progress>`: three steps don't need a visual indicator.
  - Based on the current file has one page, so no step text.
  - This is a manual Orca check; park it with the existing Orca checks.

### P6 – The work week is 21 Tab stops (medium-high; plan 2, Task 4)

- **Where:** the plan's decision "Each weekday gets a `Segmented`". `Segmented` has no arrow-key roving: each segment is a button and a Tab stop.
- **What goes wrong:** a keyboard user Tabs 21 times through the week, plus the language switch, before reaching the smallest leave unit. Screen reader users hear 21 toggle buttons with "pressed" states instead of seven one-of-three choices.
- **Fix:**
  - Make each weekday a **`RadioGroup`** (a native radio group: one Tab stop, the arrow keys choose). The legend is the weekday, and the options are "frei", "halb" and "ganz" ("free", "half" and "full"). Lay them out as a compact table-like grid: a weekday per row, three radios across, the column labels shown once on wide screens and repeated per row on narrow ones.
  - That gives seven Tab stops, native semantics, and works in the Firefox ESR. It also leaves room for the fourth choice of From rule set ("¼", labelled with its value).
  - Spell out "halb" ("half"), not "½". The glyph reads as "one half" or is skipped in some voices, and the "½" box under the 24 and 31 December rule then means something else.

### P7 – The period: a cryptic preset, a free-typed year, and an autumn default that can surprise (medium; plan 2, Task 4)

- **Where:** call 12 and the plan's period decisions.
- **What goes wrong:**
  - "Jahr + Januar" ("Year + January") means nothing until it is explained.
  - A free-typed year field (1583 to 9998) invites typos ("2207") that pass the check and give a plan for the wrong century.
  - From October the default jumps to next year. Someone setting up in November to plan their **Christmas leave this year** gets 2027 without noticing.
  - The custom period puts two selects and two year fields in a row.
- **Fix:**
  - **Labels with the resulting range:**
    - "Kalenderjahr" ("Calendar year") – "Januar bis Dezember 2027";
    - "Kalenderjahr mit Januar danach" ("Calendar year and the next January") – "Januar 2027 bis Januar 2028 – so siehst du die Brückentage um Neujahr" ("so you see the bridge days around New Year");
    - "Eigener Zeitraum" ("Custom period").
    Each range updates with the year.
  - **The year is a `Select`** of this year −1 to this year +3, preset by `setupYear`. The custom period uses month and year selects too, with the same years plus enough later ones to reach 36 months. The 1583 to 9998 range stays a reader rule for hand-written files, and the dialog never needs the "years" error.
  - **From October**, name the default in the year select's hint: "Ab Oktober schlägt restlos das nächste Jahr vor." ("From October restlos suggests the next year.").
  - **Based on the current file** shows the shifted period with its range in the same way.

### P8 – Escape and Cancel throw away every answer (medium; plan 2, Task 4)

- **Where:** call 13: "Escape and Cancel close it without asking."
- **What goes wrong:** an Escape meant for a native `<select>` list, or Chromium's second Escape, closes the dialog on step 3. All answers are gone, and the user starts again.
- **Fix:**
  - Don't add a confirmation, since nothing was created.
  - **Keep the answers in memory for the page session.** The next New of the same way in starts from the last answers, on step 1. They go after a successful Create, and they are never stored in the browser.
  - This follows NN/g's "let users leave and come back" at almost no cost.

### P9 – The language as a step, and no language switch on the start screen (medium; plan 2, Tasks 4 and 5)

- **Where:** Goal 3.1, the plan's language decision, and `StartScreen.svelte`.
- **What goes wrong:** see 2.6. Also, switching the language re-sorts the state list only if the code sorts it per language. Otherwise the German order stays under English names.
- **Fix:**
  - Put the language switch on the start screen.
  - In the dialog, keep the switch at the top of step 1, outside every fieldset.
  - Sort the states by `localeCompare` in the UI language, and keep the chosen value when the language changes.

### P10 – A failed `setupData` has no defined state (medium; plan 2, Task 3)

- **Where:** call 7 and Task 3 define only `newFailed` for `create`.
- **What goes wrong:** if the dialog's worker dies or answers with an error before `setupData`, the dialog shows "Wird geladen …" ("Loading…") forever.
- **Fix:**
  - On a failed `setupData`, replace the progress text with an alert: "Neu konnte nicht starten. Lade die Seite neu und versuche es noch einmal." ("New couldn't start. Reload the page and try again."). Cancel stays the only button.
  - Show the progress text only after about 300 ms, so a fast start doesn't flash it.
  - Add a unit test with the `FakeWorker`.

### P11 – Source links sit inside the checkbox label (medium; plan 2, Task 4)

- **Where:** call 16: "Each checkbox shows the rule's name, its explanation and a link to each of its sources."
- **What goes wrong:**
  - If the links are inside the `<label>`, the HTML is invalid (interactive content inside a label).
  - Clicking a link can toggle the box.
  - The accessible name of the checkbox includes every link title.
- **Fix:**
  - The label holds the rule's name only.
  - The explanation sits below, tied to the box with `aria-describedby`.
  - The links follow as a list after the explanation, each with "(Webseite, öffnet einen neuen Tab)" ("(web page, opens a new tab)") as visible or visually hidden text. Offline, the link won't load, and the text should not promise it does.

### P12 – Create while it runs, and a failed Create (medium; plan 2, Task 4)

- **Where:** call 13, Task 3's `newStage: "creating"`, and the alert line.
- **What goes wrong:**
  - Nothing says that Create disables itself.
  - A double click can send twice.
  - The alert line's text for `setup` ("an answer restlos can't use") gives the user nothing to do.
- **Fix:**
  - While creating, "Plan anlegen" shows "Wird angelegt …" ("Creating…") and is disabled. Back is disabled too. Cancel stays and stops the worker.
  - The alert goes at the top of the last step, with the focus on it.
  - **Texts:**
    - `setup`: "Der Plan konnte mit diesen Angaben nicht angelegt werden. Prüfe die Angaben oder lade die Seite neu." ("The plan couldn't be created with these answers. Check them or reload the page.");
    - `sourceDays` (plan 3): "Der Zeitraum ist zu lang für die Kalender dieser Datei. Wähle einen kürzeren Zeitraum." ("The period is too long for this file's calendars. Choose a shorter period."), with the focus on the period field instead of the alert;
    - `tooLarge`: "Die neue Datei wäre zu groß." ("The new file would be too large.");
    - `other`: "Etwas ist schiefgegangen. Versuche es noch einmal." ("Something went wrong. Try again.").

### P13 – "Don't save", then Cancel in New (medium; plan 2, Task 3)

- **Where:** the entry-point flow: Prompt → "Don't save" → New dialog → Cancel.
- **What goes wrong:**
  - The flow returns to the editor with the old plan and its unsaved changes still there. That is the right outcome, but nothing defines it.
  - Once recovery copies exist, the spec deletes the copy on "Don't save" (spec, "Restore"). Then the plan on screen has unsaved changes and no copy.
- **Fix:**
  - State in `file-operations.md` that "Don't save" before New discards nothing until Create accepts the new plan, and that Cancel in New keeps the plan on screen as it was, with its changes.
  - For the recovery package, note in its issue that a "Don't save" is final only when the next plan is accepted.

### P14 – Based on the current file after "Don't save" (medium; plan 3)

- **Where:** the prompt before New, and call 7 (`next` builds from the plan as it is on screen).
- **What goes wrong:** with "Include this file as leave from another plan", the new plan carries this year's unsaved leave as a source. The user chose "Don't save", so this year's file never gets that leave. The new year then shows January leave that the old file doesn't have.
- **Fix:**
  - When Based on the current file is chosen and the plan has unsaved changes, the ways-in page shows a short note above the choice: "Speichere diesen Plan zuerst, damit die Datei dieses Jahres und der neue Plan übereinstimmen." ("Save this plan first, so this year's file and the new plan agree."), with a "Speichern" ("Save") button.
  - Alternatively, order the prompt for this way in after the choice. The note is simpler.

### P15 – Based on the current file: the allowance and the include box need context (medium; plan 3)

- **Where:** Goal 5: the allowance starts empty, and the include checkbox has no default.
- **What goes wrong:**
  - The user must work out "contract allowance + remaining days" without seeing this year's numbers. The app knows the remaining days of the plan on screen.
  - When the old period doesn't overlap the new one (calendar year to calendar year), the included source shows nothing in the new plan, so the box confuses.
- **Fix:**
  - **The allowance hint:** "Im Plan {Zeitraum}: {allowance} Tage Kontingent, davon {remaining} übrig. Rechne deinen Resturlaub dazu, wenn er übertragen wird." ("In the plan {period}: {allowance} days of allowance, {remaining} left. Add your remaining days if they carry over."). Keep the field empty, as designed.
  - **The include box:** checked by default when the current period overlaps the new period's months, otherwise unchecked. Its hint: "So siehst du im neuen Plan die Tage, die dieser Plan schon verbucht, zum Beispiel im Januar." ("So the new plan shows the days this plan already books, for example in January.").
  - **Its label:** "Urlaub aus diesem Plan im neuen Plan zeigen" ("Show this plan's leave in the new plan"). It names the effect instead of the file-format term.
  - **The way-in label:** "Plan für den nächsten Zeitraum" ("Plan for the next period"), with the hint "Übernimmt Arbeitswoche, Regeln und Kalender aus {name}." ("Keeps the work week, rules and calendars of {name}.").

### P16 – From rule set: stacked modals, Back, and rule sets with Errors (medium; plan 3)

- **Where:** Goal 4 and the "New dialog" flow: New dialog → picker → open dialog → list → "Plan damit anlegen" ("Create a plan from it") → steps.
- **What goes wrong:**
  - It is undefined whether the New dialog stays open under the open dialog. Two stacked modals give two Escape levels and confusing focus return.
  - Back from the first rule set step has no defined target.
  - It is undefined whether a rule set with an Error can become a plan.
- **Fix:**
  - "Aus Regelwerk…" ("From rule set…") is a button on the ways-in page that closes the New dialog and opens the picker inside its click, which the Firefox ESR needs.
  - The open flow runs exactly as today.
  - "Plan damit anlegen" opens the New dialog at its first remaining step. A line above the steps names the source: "Regelwerk: {name}" ("Rule set: {name}").
  - Back from the first step returns to the ways-in page and stops the rule set's worker.
  - For a rule set with an Error, the list offers "Plan ohne diese Teile anlegen" ("Create a plan without these parts"), with the same text as "Open without these parts".
  - Cancel in the picker returns to the ways-in page.

### P17 – Start screen wording and order (low-medium; plan 2, Task 5)

- **Where:** call 14: "Neu" (primary), "Datei öffnen", "Beispiel ansehen".
- **What goes wrong:**
  - "Neu" alone is terse on a page that has no context yet.
  - A user who got a `.regeln.json` from their employer has no hint that "Datei öffnen" ("Open file") is the way for it.
- **Fix:**
  - **The buttons:** "Neuer Plan" ("New plan", primary), "Datei öffnen" ("Open file") and "Beispiel ansehen" ("View example").
  - **One line under them:** "„Datei öffnen“ öffnet einen gespeicherten Plan oder ein Regelwerk deines Arbeitgebers." ("'Open file' opens a saved plan or your employer's rule set.").
  - **The File menu entry:** "Neuer Plan…" ("New plan…"). The button names the object as well as the action.
  - **Keep:** one primary button per area, now New. `controls.md` ("One primary button per area") and `ui-principles.md` (the start screen sentence) change with it.

### P18 – A new plan's title is "restlos" (low; plan 2, Task 3)

- **Where:** the toolbar's `<h1>` falls back to the app name without a contract name, and Empty sets none.
- **What goes wrong:** the main heading, and the first thing a screen reader hears after Create, is "restlos", the app's name, not the plan.
- **Fix:**
  - Without a contract name, the toolbar's title is "Urlaubsplan" ("Leave plan"). The period beside it already gives the year.
  - Keep "no name field" as a non-goal. The file name base `restlos` can stay.

### P19 – Touch and 375 px (low-medium; plan 2, Task 4)

- **Where:** `screen-sizes.md`: a dialog at most 85 % high, the actions at the end, radios 1.125rem.
- **What goes wrong:**
  - The on-screen keyboard can cover the allowance field and the actions. On iOS the layout viewport doesn't shrink.
  - Radio rows that are only as tall as the radio miss the 2.5rem tap target.
- **Fix:**
  - On `pointer: coarse`, every radio and checkbox `<label>` row is at least 2.5rem tall.
  - The actions stay visible at the end of the dialog box, as `Dialog` already lays them out.
  - The focused field is scrolled into view (`scrollIntoView({ block: "nearest" })`) after the keyboard opens.
  - Check it on a real phone (park the phone check like the others).

### P20 – Later: the calendar step and the restore page (low now; later packages)

- **Calendar step (iCal school holidays):**
  - Don't make it a fourth wizard step. It needs a file picker in a click, a preview with checkboxes and its own errors, and most first-time users have no `.ics` at hand. It would turn the shortest path into the longest.
  - Offer it **after** the landing instead. A second line of the first-save note, or a button in the calendar sources area: "Schulferien oder andere Kalender hinzufügen …" ("Add school holidays or other calendars…").
  - If it becomes a step anyway, it is optional: "Überspringen" ("Skip") is the primary button, and the step line counts it.
- **Restore page:**
  - Keep New, Open and the example reachable on it, below the list of copies. A user with an unwanted copy should not have to Discard before they can start.
  - Name each never-saved copy "Neuer Plan {period} – {time}" ("New plan {period} – {time}") rather than only `restlos_2027`, so that two never-saved plans can be told apart.

---

## 4. A revised flow

### Entry points

```mermaid
flowchart TD
  S["Start screen: language switch · Neuer Plan (primary) · Datei öffnen · Beispiel ansehen"] -->|Neuer Plan| ND[New dialog]
  S -->|Datei öffnen| PK[File picker] --> OD[Open dialog]
  OD -->|plan file| E
  OD -->|rule set: Plan damit anlegen| NDR[New dialog at the first rule set step]
  S -->|Beispiel ansehen| E[Editor]
  S -.->|later, with recovery copies| R["Restore page: copies, and below them New · Open · Example"] --> E
  E -->|File menu / More: Neuer Plan…| G{Unsaved changes?}
  G -->|no| ND
  G -->|yes| P[Prompt: Cancel / Don't save / Save]
  P -->|Cancel, Escape| E
  P -->|Don't save: nothing is discarded yet| ND
  P -->|Save succeeds| ND
  P -->|Save cancelled or fails| E
  ND -->|Plan anlegen| L[Landing]
  ND -->|"Cancel, Escape: answers kept in memory"| BACK["Back where New came from, plan on screen unchanged"]
  L --> L1["Editor: title 'Urlaubsplan', first-save note with Speichern…, hint line: Klicke auf einen Tag …"]
  L1 -->|first save| L2[Note goes; status line: saved at / downloaded at]
```

### The New dialog

```mermaid
flowchart TD
  O["Dialog opens; focus on the step heading; fields after setupData"] -->|setupData fails| F0["Alert: New couldn't start; Cancel only"]
  O --> W{"Ways in (plan 3)"}
  W -->|Leer| A1
  W -->|"Aus Regelwerk… (closes the dialog, picker in the click)"| RS["Picker → open dialog → list → Plan damit anlegen"]
  RS --> RQ{Rule set has a state?}
  RQ -->|no| A1R[Step: Where do you work]
  RQ -->|yes| A2R
  A1R --> A2R[Step: Your working time, preset from the rule set]
  A2R --> A3R[Step: Period and allowance]
  W -->|"Plan für den nächsten Zeitraum (only with a plan open; save note if unsaved)"| N1["One page: period shifted, allowance with last year's numbers, include box preset by overlap"]

  subgraph Empty
    A1["1 Where do you work: country, state, local rules of that state"] --> A2["2 Your working time: week as 7 radio groups, 24/31 Dec, smallest leave unit"] --> A3["3 Period and allowance, with a summary"]
  end

  A3 --> C[Plan anlegen]
  A3R --> C
  N1 --> C
  C -->|busy: Wird angelegt …, Back disabled| C2{Result}
  C2 -->|ok| ED[Landing]
  C2 -->|failed| AL["Alert at the top of the last step, focus on it or on the period field; answers kept"]
  AL --> C
```

### Inside a step

```mermaid
flowchart LR
  F["Step form: heading 'Schritt n von 3: question' has the focus"] -->|"Weiter or Enter (form submit)"| V{Step valid?}
  V -->|yes| NX[Next step, focus on its heading]
  V -->|no| ER["Errors below the fields; focus on the first invalid field"]
  ER --> F
  F -->|Zurück| PR[Previous step, answers kept, focus on its heading]
  F -->|Escape in an open select| F
  F -->|Escape, Cancel| X[Dialog closes; answers kept for the next New in this page session]
```

---

## 5. What to check in the click-through, once built

These are for a later agent with a headless browser: Chromium, Firefox (BiDi with `remote.prefs.recommended` off) and WebKit, at 1280 × 800 and at 375 × 740, the latter with `hasTouch` and `isMobile` where the browser supports them.

**Entry points**

1. Start screen: three buttons in the order New, Open file, View example, and exactly one primary. A language switch shows, and switching it changes the button texts.
2. New from the start screen → Cancel: the start screen shows, and the focus is on the New button.
3. With the example open and untouched, File menu → New…: no prompt.
4. With a booked day, File menu → New…: the prompt shows with the `new` text, and Cancel keeps the day.
   - "Don't save" → dialog → Cancel: the editor shows, the day is still booked, and the title still has `•`.
   - "Save" → save picker (Chromium) or download (Firefox) → the dialog opens.
   - Save cancelled: no dialog.
5. At 375 px: More → New… comes before Open. A click closes the menu and opens the dialog. Cancel returns the focus to More.
6. Ctrl+N does nothing in the app.
7. While a file opens, or while the prompt shows, New does nothing.

**Opening, loading and focus**

8. When the dialog opens, `document.activeElement` is the step heading (not Cancel), and its text includes "Schritt 1 von 3" ("Step 1 of 3").
9. Stall `setupData`: a progress text appears only after about 300 ms. Cancel stops the worker: no worker message arrives later, and the screen is unchanged.
10. Make `setupData` fail: an alert shows, and only Cancel is offered.

**Step 1 (Where do you work)**

11. The country is preset to Germany. The state select shows its placeholder, and Next without a state shows the error under the state, moves the focus to the select, and sets `aria-invalid="true"`.
12. Choose Berlin: no local rules show. Choose Bayern: two local rules show with a static count line. Choose Sachsen: Corpus Christi shows.
13. Each local rule's `<label>` contains no `<a>`. Its links have `target="_blank"` and `rel="noreferrer"`, and the explanation is in the checkbox's `aria-describedby`.
14. Switch the language on step 1: every text changes, the chosen state stays selected, and the state list is sorted in the new language.

**Step 2 (Your working time)**

15. Count the Tab stops from the step heading to the step's last control. It should be 7 for the week, plus 1 for the eve box and 1 for the unit, not 21 or more. The arrow keys change a weekday's choice.
16. The default week is Monday to Friday full, Saturday and Sunday free. The smallest leave unit defaults to half days, and its hint text is present.
17. The 24 and 31 December box is here, unchecked.

**Step 3 (Period and allowance)**

18. The default year: with a fake today in September 2026 it is 2026, in October 2026 it is 2027, and the October hint shows.
19. Each preset label shows its resulting range, and the range updates when the year changes.
20. Custom 2027-05 to 2027-04 shows the order error. 2027-01 to 2030-01 shows the 36 months error. Each error takes the focus.
21. Allowance: "27,5" (de) and "27.5" (en) are accepted. "abc", "-1", "401", "27,555" and "" each show their error under the field, with the focus moved there.
22. Enter in the allowance field submits the step (Create on the last step).
23. A summary of the earlier answers shows above "Plan anlegen" ("Create plan").

**Navigation and recovery**

24. Back from step 3 to step 1 and forward again: every answer is kept, and the focus is on each step's heading.
25. Escape on step 3 closes the dialog. New again: the answers are back, starting on step 1.
26. Open a native select's list and press Escape: the list closes, the dialog stays.
27. Type V, W, K and Ctrl+Z in the allowance field: the field changes, the calendar behind doesn't, and no toolbar action runs.
28. Make `create` fail with each reason: the alert shows at the top of the step with the right text, the answers are kept, and a second Create goes out. Double-click Create: one `create` message.
29. Cancel while `create` is pending: nothing opens, and the plan on screen stays.

**Landing**

30. After Create with BY, Assumption Day and the eve rules:
    - the title reads "• Neuer Plan – restlos";
    - the toolbar `<h1>` reads "Urlaubsplan", not "restlos";
    - the status line says "Noch nicht gespeichert";
    - the allowance panel shows 30 days;
    - 15 August is a holiday;
    - 24 December needs ½.
31. The first-save note shows under the toolbar with "Speichern…". The hint line holds the first-use text and announces it once.
32. Click a day: the hint line shows the usual result and the first-use text goes.
33. "Speichern…" in the note: Save as, with the suggestion `restlos_2027.urlaub.json` (Chromium picker) or a download (Firefox). Afterwards the note goes, and the status line shows saved at or downloaded at. In Firefox the download note shows, but never together with the first-save note.
34. Reload before saving: `beforeunload` is armed.

**Drops**

35. Drop text "30" on the allowance field: the field holds it, no refusal shows, and the URL is unchanged. Drop a file on the dialog: it is ignored while the modal is open, as `file-operations.md` "Ignored drops" says.

**Narrow and touch (375 px, coarse pointer)**

36. No horizontal scroll on any step. Every radio and checkbox row is at least 40 px tall. Cancel, Back and Continue are visible without scrolling the page. The content box scrolls if needed.
37. Focus the allowance field: it stays in view (check `getBoundingClientRect` against `visualViewport`).

**Accessibility**

38. axe on every step, in the loading state and in the failed state: no violation.
39. Each step is a `fieldset` whose `legend` contains the focused heading. Every field has a visible label. `aria-describedby` names the hint and the error ids in that order.
40. Park for a human: Orca reading of the focused step heading and of an error on Next, the Firefox ESR Enter behaviour on radios and selects, and a real phone with its on-screen keyboard.

**Plan 3 additions**

41. With a plan open, the ways-in page shows three choices. Without one, two.
42. "Aus Regelwerk…" closes the New dialog and opens the picker in the click. Cancel in the picker returns to the ways-in page.
43. A rule set without a state shows step 1, and one with a state starts at step 2. The step line's total is fixed from the first step on.
44. Back from the first rule set step returns to the ways-in page, and its worker stops.
45. A rule set with an Error offers "Plan ohne diese Teile anlegen" ("Create a plan without these parts").
46. Based on the current file with unsaved changes shows the save note. The allowance hint names last period's allowance and remaining days. The include box is checked for an overlapping period and unchecked otherwise.
47. Cancel at each point leaves the plan on screen, with its title and changes unchanged.
