<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Glossary

The domain terms in German and English. UI texts, help, templates and code identifiers must use them.

Where space is tight, a short UI label may stand for its term. For example, the day detail labels its leave line "Urlaub" ("Leave") for "Genommen" ("Taken").

| German | English | Meaning |
| --- | --- | --- |
| Soll | Required work | share of a day that would have to be worked; see [Required work](counting-model.md#required-work) and [Units](counting-model.md#units) |
| Genommen | Taken | share of the day taken off; see [Units](counting-model.md#units) |
| Restarbeitszeit | Work left | the required work of a day that no leave covers, own, mandatory or from another plan |
| Kontingent | Allowance | available leave days of a plan; see [Plan](file-format.md#plan) |
| Resturlaub | Remaining leave | days of a period's allowance that are not planned and may carry over into the next period |
| Plan | Plan | period, allowance and selected days; see [Plan](file-format.md#plan) |
| Revision | Revision | the number in a file, which Save raises and Save as sets to 1; see [Top level](file-format.md#top-level) |
| Prüfsumme | Fingerprint | a short value computed from all of a plan file's content except its revision; what counts as the same content is under [Worker](architecture.md#worker) |
| Vertrag | Contract | rules of the employment; see [Contract](file-format.md#contract), and [Contract data](calendar-file.md#contract-data) for what a calendar file leaves out and what its spans show |
| Plandatei | Plan file | file with one plan and its rules; see [Files](files.md) |
| Kalenderdatei | Calendar file | an `.ics` file for other calendars with the leave a plan charges; see [Calendar file](calendar-file.md) |
| Urlaubsübersicht | Leave overview | a printable table of a plan's charged leave, one row per stretch of own or mandatory leave, with the allowance left after each row; see [The leave overview](print.md#the-leave-overview) |
| Regelwerk | Rule set | file with the rules of a company or collective agreement, without a plan; see [Files](files.md), [Rule sets](file-format.md#rule-sets) and [Rule sets](rule-sets.md) |
| Regelwerk von restlos | Rule set from restlos | one of the example rule sets that restlos brings and offers in New, listed in `BUNDLED_RULE_SETS`; see [New plan, Rule sets from restlos](new-plan.md#rule-sets-from-restlos) |
| Als Regelwerk speichern | Save as rule set | to write a plan's rules as a new rule set with a new `id`, and the command "Als Regelwerk speichern…" ("Save as rule set…") with its dialog; the plan stays as it is; see [Rule sets, Save as rule set](rule-sets.md#save-as-rule-set) |
| Regeln aktualisieren | Update rules | to take the differences of a rule set that the person checks into the plan, the dialog of that name and its command "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…"); see [Rule sets, The update](rule-sets.md#the-update) |
| Regelwerk bearbeiten | Edit rule set | to put a rule set on screen to change it and save it as its next revision, and the open dialog's button of that name; see [Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen) |
| Vorschaujahr | Preview year | the calendar year a rule set on screen is shown in; for viewing only, never saved and never an undo step; see [Rule sets, On the page](rule-sets.md#on-the-page) |
| Geräte-Einstellungen; short "Einstellungen" as the dialog's name | Device settings; short "Settings" | personal settings of one device, which the browser remembers: language, mode, view, calendar weeks, alignment by weekday, the switches for the single-key shortcuts and the recovery copies, and half-day times; own color schemes are planned; the [settings dialog](settings.md) changes them; see [What is stored where](files.md#what-is-stored-where) and [Kinds and versions](file-format.md#kinds-and-versions) |
| wiederherstellen | Restore | to open the plan of a recovery copy again ([Restoring a copy](file-operations.md#restoring-a-copy)) |
| verwerfen | Discard | to delete a recovery copy ([Discarding](start-screen.md#discarding)) |
| Wiederherstellungskopie | Recovery copy | the content of a plan with unsaved changes, or of one saved by download, kept in this browser |
| Halbtagszeiten | Half-day times | clock times of a morning and an afternoon half day that the iCal import and the [calendar file](calendar-file.md#times) use; the full day runs from the morning's start to the afternoon's end; the plan stores no times. The iCal import page of the Kalenderquellen dialog shows them in a fieldset of that name, suggests a full or a half day for a timed event from them, reads the file again when they change and keeps them as a device setting, which the [settings dialog](settings.md#half-day-times) changes too; the [dialog of the calendar file](calendar-file.md#the-dialog) shows and changes them too; see [Half-day times](calendar-sources.md#half-day-times) and [What is stored where](files.md#what-is-stored-where) |
| Arbeitswoche | Work week | required work per weekday, with validity; see [Work week](file-format.md#work-week) |
| Tagesregel | Day rule | own rule that lowers or fixes the required work or marks mandatory leave; see [Day rules](day-rules-format.md) |
| Notiz | Note | a plan's free text on one date, at most 2000 characters, in `plan.notes`; the day detail shows it and the dialog "Notiz für {date}" ("Note for {date}") edits it; the day cell has a mark for it; no export, print or rule set carries it; see [Day detail, Note and required work by hand](day-detail.md#note-and-required-work-by-hand) and [Plan](file-format.md#plan) |
| von Hand geändert; "(von Hand)" after the required work | Changed by hand; "(by hand)" | the required work of one date set in the plan, in `plan.overrides`, which replaces every layer and day rule of that day; "Soll ändern…" ("Change required work…") in the day detail sets and removes it; the day cell has the same mark as for a note; see [Day detail, Note and required work by hand](day-detail.md#note-and-required-work-by-hand) and [Required work](counting-model.md#required-work) |
| Kalenderquelle | Calendar source | named list of days (dates or repeating matches) with type and color; see [Calendar sources](file-format.md#calendar-sources) |
| Nur anzeigen | Show only | the type of a calendar source (`info`) whose days are only shown and change neither the required work nor the leave; see [Types](file-format.md#types) |
| Arbeitsfrei wie ein Feiertag | Day off like a holiday | the type of a calendar source (`holiday`) whose entries lower the required work of their days to at most their `required` share, as a public holiday does; see [Types](file-format.md#types) |
| Pflichturlaub | Mandatory leave | leave that charges the allowance automatically; see [Mandatory leave](counting-model.md#mandatory-leave) |
| Bezahlte Betriebsruhe | Paid closure | closure with required work 0 that costs nothing; see [Types](file-format.md#types) |
| Urlaub aus anderem Plan | Leave from another plan | leave charged in another plan, shown and not counted in this one; see [Leave from another plan](file-format.md#leave-from-another-plan) |
| Freizeit nötig | Time off needed | days or parts of days on which the user must be free, for example a Kita closure; see [Time off needed](file-format.md#time-off-needed) |
| Ausnahme | Exception | a date in the `except` of a time-off need's match entry, on which the need asks for no time off; "An diesem Tag nicht nötig" ("Not needed on this day") at a problem adds one, the dialog "Notizen und von Hand geänderte Tage" ("Notes and days changed by hand") lists and removes them; see [Time off needed](file-format.md#time-off-needed) and [Notes and days changed by hand](notes-and-changes.md) |
| Am Stück frei | Stretch | consecutive days off; see [Cost of a day](counting-model.md#cost-of-a-day) |
| Brückentag | Bridge day | working day between a holiday and the weekend |
| Sonderschalter | Local rule | regional exception, for example Augsburger Friedensfest; its UI label is "örtliche Feiertage" ("local holidays"); see [Local rules](holiday-data-format.md#local-rules) |
| Zeitraum | Period | the months of a plan, at most 36; see [Plan](file-format.md#plan) |
| Neuer Plan | New plan | a plan created in the app that was never saved, and the command that creates one; see [New plan](new-plan.md) and [Unsaved state](file-operations.md#unsaved-state) |
| Planeinstellungen | Plan settings | the terms of the plan on screen that its dialog edits: name, place of work, work week, smallest leave unit, period and allowance; also the name of that undo step; see [Plan settings](plan-settings.md) |
| Arbeitsort | Place of work | where the user works, which decides the local rules; see [New plan](new-plan.md#place) |
| Kleinste Urlaubseinheit | Smallest leave unit | the share of a day that leave is planned in, `contract.minUnit`; see [Smallest leave unit](file-format.md#smallest-leave-unit) |
| Grundlage | Reference | a document a day rule cites, such as a law or a collective agreement, in `contract.references`; see [References](file-format.md#references) |
| Vorlage | Template | an own Typst template stored in a plan file or rule set, from which Typst on the person's computer makes the PDF; restlos makes no PDF from it; see [Templates](file-format.md#templates) and [Own templates](typst-export.md#own-templates). The "Vorlage" ("Template") select also offers each sheet's built-in Typst template, and the starter is the "Startvorlage" ("starter template"); see [The templates](typst-export.md#the-templates) |
| Leiste; in full "Leiste am unteren Rand" | Bottom sheet | a modal panel at the bottom of the window, as wide as the window: the day detail, the menus and the allowance details take this form under their own conditions; see [Dialogs and popovers](controls.md#dialogs-and-popovers). Not a "Blatt" ("Sheet"), which is printed |
| Auswahlleiste | Selection bar | the bar at the bottom of the window in the selection mode, with the hint line and the actions for the selected days; its accessible name is "Auswahl" ("Selection", `selection.label`); see [Calendar interaction, Touch](calendar-interaction.md#touch) and [Always in view](screen-sizes.md#always-in-view). Not a "Leiste" (bottom sheet): it is not modal |
| Kompakte Leiste | Compact bar | the form of the allowance panel at the top of a narrow main screen, with the days left, the problem count, "Details" and the allowance bar; named "Kontingent" ("Allowance", `allowance.label`) like the sidebar; see [Allowance display](allowance-display.md) and [Breakpoints](screen-sizes.md#breakpoints). Not a "Leiste" (bottom sheet), which its details become on the narrowest screens |
| Kompakte Werkzeugleiste | Compact toolbar | the form of the toolbar on a main screen narrower than 32.5rem, with the More menu; see [Screen sizes](screen-sizes.md) and [More menu](controls.md#more-menu). Not the "Kompakte Leiste" ("Compact bar") of the allowance panel, and not "schmale Werkzeugleiste" |
| Kennung (a plan's, an event's); ID (a day rule's, a calendar source's or another entry's) | ID | the identifier of a plan file (its `id`, [Plan files and rule sets](file-format.md)), of an event in a calendar file (`UID`) or of an entry of a file, such as a day rule or a calendar source. The German UI says "Kennung" for a plan's and an event's (`settings.revisions`, `ics.unsaved`) and "ID" for an entry's (`open.entry.duplicateId`); English says "ID" for all |
| Blatt | Sheet | what the print dialog prints or downloads: the leave overview, the year band or the month tiles; see [The print dialog](print.md#the-print-dialog) |
