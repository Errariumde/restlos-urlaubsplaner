<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File operations choices

restlos opens a plan file through the browser's file picker, its own Open dialog or a drop, and saves it through a File System Access handle where the browser has one, else as a download. Every picker opens inside the click or key press that asks for it. A save counts only once the page has written or downloaded the file. The facts are in [File operations](../reference/file-operations.md). The reasons for the Open dialog, the Open and Save buttons and catching every drop are in [UI principles](ui-principles.md#why). New creates a plan in the app from a dialog's answers; its facts are in [New plan](../reference/new-plan.md).

## Why

- **Pickers and permission requests inside the click:** the browser opens a file picker or a save picker, and asks for write permission, only during a user action. After the first `await` the click may be over, so the app starts each of them synchronously, before it waits for anything ([Open](../reference/file-operations.md#open), [Save](../reference/file-operations.md#save), "Inside the click").
- **A picked file that can't be read is refused:** when `getFile` fails, the click is over. A second picker, or the file input in its place, might not open then, so the app says that the file can't be read instead.
- **The early write permission is only a try:** Open asks for it right after the picker, still inside the click, so that the first Save may write without a prompt. A refusal there costs nothing, because Save asks again inside its own click.
- **The drop's handle inside the event:** the browser empties the dropped items once the `drop` event is over, so `getAsFileSystemHandle` has to be called during it.
- **No prompt for a drop during the Open dialog:** with unsaved changes, the prompt came before the dialog opened. The user has already decided about the changes.
- **The Open dialog after the prompt's Save:** a save can last longer than the click's user activation. A picker opened without one fails without a word, so the app shows the Open dialog, and its "Datei wählen…" ("Choose file…") gets a click of its own.
- **A download counts as saved at once:** the page can't know whether the browser's own save dialog was cancelled. A download that waited for a confirmation would never count.
- **The handle stays after a download:** a file with a handle downloads only when the write permission was refused or writing through the handle failed. The next Save tries that file again, so the file keeps its handle and the handle's name.
- **No handle after "Open without these parts":** saving writes only the keys restlos knows, so writing over the opened file would lose the dropped parts for good. The save picker lets the user overwrite the file on purpose, or save next to it ([Loaded with a report](../reference/file-format.md#loaded-with-a-report)).
- **The file input is cleared after each pick:** a file input reports no change when the same file is picked again. Cleared, it opens the same file a second time.
- **The commit after the write:** the worker commits a save only when the page reports the file written. A save that is cancelled or fails leaves the changes marked as unsaved, so the marker never claims a save that didn't happen.
- **New in three steps:** only the state and the allowance have no usable default. Five steps, one per topic, would make a first-time user press Next three times past screens that hold only defaults. One page would hide that the local rules depend on the state, and on a phone it would be a long scroll inside a modal. Three steps group the answers by decision: where the user works, their working time, and the period with the allowance ([New plan](../reference/new-plan.md#steps)).
- **Enter on the step heading:** the heading has the focus after every step change, and a step whose presets fit should cost one key, not a dozen Tab presses to "Weiter" ([New plan, Focus and keys](../reference/new-plan.md#focus-and-keys)).
- **"Weiter" disabled while the setup data loads:** the action row keeps its final shape, so Cancel doesn't move under the pointer when the step appears.
- **The toolbar's heading after Create:** the new plan replaces the screen, and a menu button that has closed is no place to land, so the focus goes to the heading from every button that runs New.
- **The next year from October:** planning for the next year starts in the autumn, so New suggests it from October on. Someone who sets up a plan in November for this year's Christmas would get the next year without noticing, so the year select's hint names the default, and the presets show the range they give.
- **No save at Create:** in the Firefox ESR a save there would be an empty download, and in Chromium the save picker would have to open in the click, before the file exists. Desktop apps ask for the place at the first Save. The new plan counts as unsaved until then ([Unsaved state](../reference/file-operations.md#unsaved-state)).
- **A first-save note without a close button:** until recovery copies exist, a new plan lives only in the tab, and the browser's own "Leave page?" dialog has no text of the app. The note states a fact that holds until the first save, so it stays until then. Its button saves inside the click, as Save does ([First-save note](../reference/file-operations.md#first-save-note)).
- **"Neuer Plan" in the title, no name in the status line:** the name Save as suggests, such as `restlos_2027.urlaub.json`, would look like a file that exists somewhere. It shows where it belongs: in the save picker or as the download's name.
- **"Urlaubsplan" as the heading without a contract name:** the heading is the first thing a screen reader says after Create or Open. The app's name says nothing about the plan; the period beside the heading already gives the year.
- **The first-save note before the download note:** a download note left from an earlier plan says where that file went. While a new plan was never saved, the warning that it can be lost matters more, and the first save of the new plan brings the download note back.
- **A resting text until the first change:** a new plan lands on an empty calendar, and nothing says that one click books a day or how to book several. The text follows the last input, because the user's next action will most likely use the same one, and it is announced only once so that it doesn't repeat on every layout change ([Calendar interaction, First steps](../reference/calendar-interaction.md#first-steps)).
- **All sources of a rule of several states:** the holiday data doesn't record which source belongs to which state, so the dialog can't pick the chosen state's sources and lists them all. Issue 0069 (local rule sources per state) tracks recording them per state.
- **The local rules name the municipality, and the summary the place of work:** a local holiday applies where the user works, not where they live. The wording of the rule texts is to be proofread legally once before the first publication, an item of issue 0059 (checks before the first publication); until then it ships as it is.
- **The ways in as buttons:** "Aus Regelwerk…" ("From rule set…") has to open the file picker inside its own click, which the Firefox ESR needs, and a choice followed by "Weiter" would lose that click. A button per way also costs one press, the shortest way into each ([New plan, Ways-in page](../reference/new-plan.md#ways-in-page)).
- **A plan file never opens within a New run:** the user asked to create a plan and was not asked about the plan on screen. Opening another file in its place would answer a question nobody put, so the dialog says what the file is and offers another pick ([File operations, Within a New run](../reference/file-operations.md#within-a-new-run)).
- **The held file before a left-out leave:** opening the new plan at once would leave the user without a way back to a shorter period that keeps the leave. The page holds the file and says why the leave is missing, so the user can still change the period or create the plan without it ([New plan, Create of the next period](../reference/new-plan.md#create-of-the-next-period)).
- **Any change on the page drops the held file:** the held file was built from the answers before the change. Opening it after a change would create a plan the page no longer shows ([New plan, Create of the next period](../reference/new-plan.md#create-of-the-next-period)).
- **`next` on the plan's own worker:** that worker already holds the plan and its current leave. A fresh worker would need a new request type to receive the plan, for a way that is used about once a year ([New plan, Create of the next period](../reference/new-plan.md#create-of-the-next-period)).
- **No 24 and 31 December row in a rule set's summary:** the page doesn't know the rule set's day rules, so it can't say how those days count. No box asks for them, and a row could only guess ([New plan, Summary from a rule set](../reference/new-plan.md#summary-from-a-rule-set)).

## Rejected alternatives

- **The picker straight after the prompt's Save:** it fails without a word when the save outlasted the click.
- **Writing through the handle after "Open without these parts":** the parts the app couldn't load would be gone from the file without a choice.
- **The file input after a failed `getFile`:** outside the click it might not open, and the user would see nothing happen.
- **A download counted only once confirmed:** the page has no way to learn of the confirmation.
- **New in five steps, one per topic:** three of them would hold only defaults.
- **New on one page:** the local rules would show before the state they depend on, and a phone would scroll a long form inside a modal.
- **A free-typed year:** a typo such as "2207" passes a range check and gives a plan for the wrong century. A select of five years offers only the likely ones.
- **A close button on the first-save note:** closing it would hide a fact that is still true, and the status line alone is muted and scrolls away with the toolbar.
- **The Save as name as a new plan's name:** it suggests a file that doesn't exist yet.
- **A save at Create:** the Firefox ESR would download an empty file, and Chromium would need the picker before the file exists.
