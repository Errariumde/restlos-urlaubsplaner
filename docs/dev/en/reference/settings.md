<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings

The settings dialog changes the [device settings](files.md#what-is-stored-where), exports them to a [settings file](file-format.md#device-settings) and imports one. It is `src/ui/settings/SettingsDialog.svelte`, with its import page in `src/ui/settings/ImportPage.svelte`, its confirmation page in `src/ui/settings/RecoveryOffPage.svelte`, its state in `src/ui/settings/dialog.svelte.ts`, which `src/ui/settings/page.svelte.ts` makes for the page, the settings in words in `src/ui/settings/labels.ts` and its open state and opener in `src/ui/settings/commands.svelte.ts`.

## Entries

"Einstellungen…" ("Settings…", `settings.open`) opens the dialog from three places:

| Place | Position | Opener |
| --- | --- | --- |
| [Start screen](start-screen.md#start-screen) | after the language switch | the button |
| [File menu](controls.md#file-menu) | last, set apart | "Datei" ("File") |
| [More menu](controls.md#more-menu) | last, set apart | "Mehr" ("More") |

## Dialog

The dialog is a [Dialog](controls.md#dialogs-and-popovers) titled "Einstellungen" ("Settings", `settings.title`) with the id `settings` and a scroll cue.

- **Opening:** the title takes the focus (`titleFocus`). Every opening starts afresh, on the page of the [controls](#controls), with an empty [live line](#live-line) and no [refusal](#refusals).
- **Description:** "Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort." ("Applies on this device, not in the plan file. Changes apply at once.", `settings.intro`). [Without the storage](#without-the-storage), that paragraph follows it. The [import page](#import-page) and the [confirmation page](#confirmation-page) have none.
- **Closing:** "Schließen" ("Close") and Escape close the dialog. There is no primary button and no Cancel. On the [import page](#import-page) and the [confirmation page](#confirmation-page), Escape goes back, unless the browser closes the dialog itself on a repeated Escape ([Dialogs and popovers](controls.md#dialogs-and-popovers)).
- **Help:** the dialog has the help target `settings` ([Help, Entry points](help.md#entry-points)), at the anchor of the page that shows: none on the controls, so the topic opens at its title, `import` on the [import page](#import-page) and `recovery` on the [confirmation page](#confirmation-page). Its "?" sits at the end of the title row; the actions stay "Schließen", "Zurück" and "Übernehmen", or Cancel and "Löschen und ausschalten".
- **Focus on close:** the opener takes the focus. When the toolbar changed its form meanwhile and the opener is gone, the screen's level-1 heading takes it ([Dialogs and popovers](controls.md#dialogs-and-popovers)).

## Controls

Four fieldsets and the fieldset of the [export and import](#export-and-import), in one column at every width. Each `<legend>` holds a level-3 heading.

| Fieldset | Control | Field |
| --- | --- | --- |
| "Anzeige" ("Display", `settings.display`) | the labelled [language switch](multilingual-support.md#language) | `language` |
| | "Darstellung" ("Color mode", `toolbar.mode`): "Hell", "Dunkel", "Automatisch" ("Light", "Dark", "Auto") | `mode` |
| | "Farbschema" ("Color scheme", `settings.scheme`): the [colour schemes](colors.md#colour-schemes) "Standard", "Hoher Kontrast", "Farbenblind-freundlich" ("Standard", "High contrast", "Colorblind-friendly") | `scheme` |
| | "Ansicht" ("View", `toolbar.view`): "Kacheln", "Spalten" ("Tiles", "Columns") | `view` |
| | the checkbox "Kalenderwochen" ("Calendar weeks", `toolbar.weeks`) | `weeks` |
| | the checkbox "Nach Wochentag ausrichten" ("Align by weekday", `toolbar.align`) | `align` |
| "Tastatur" ("Keyboard", `settings.keyboard`) | the checkbox "Tastenkürzel mit einer Taste" ("Single-key shortcuts", `settings.shortcuts`) | `shortcuts` |
| "Halbtagszeiten" ("Half-day times", `sources.ics.halves`) | the [half-day times](#half-day-times) | `halves` |
| "Wiederherstellung" ("Recovery", `settings.recovery`) | the checkbox "Wiederherstellungskopien behalten" ("Keep recovery copies", `settings.recoveryCopies`) and what the browser keeps of plans ([Recovery](#recovery)) | `recovery` |

- **Switches:** the mode and view switches have no icons. Each switch has its visible label above it, which names its group (`aria-labelledby`). The segments of a switch wrap in this dialog only.
- **Colour scheme:** a radio group (`src/ui/controls/RadioGroup.svelte`), each option with its description below it, always shown, which describes its radio: "Ruhige Farben mit hellen Flächen für die Tagesarten." (`settings.scheme.standard.description`), "Wenn du schlecht siehst: kräftige Ränder, dunkle Muster auf den Tagesarten und Schrift mit stärkstem Kontrast." (`settings.scheme.contrast.description`), "Wenn du Rot und Grün oder Blau und Gelb schwer unterscheidest: Farben, die dabei unterscheidbar bleiben." (`settings.scheme.cvd.description`); the English texts are in `src/ui/i18n/en.json`. The hint "Gilt hell und dunkel." ("Applies in light and dark mode.", `settings.schemeHint`) describes the group. While `(forced-colors: active)` matches, a second hint follows it and describes the group too (`settings.schemeForced`): it says that the system's contrast theme replaces the scheme's colours. It comes and goes with the media query. The arrow keys choose a scheme, which applies at once, and the focus stays on its radio. Below the group, a [More about this button](controls.md#more-about-this-button) with the subject "Farbschema" (`settings.scheme`) opens the help topic `colors` at its section `schemes`.
- **Alignment:** its checkbox shows in both views. The hint "Wirkt nur in der Ansicht „Spalten“." ("Only has an effect in the “Columns” view.", `settings.alignHint`) describes it.
- **Shortcuts:** a text below the checkbox describes it. It names the keys V, W, K and `?`, when to turn them off, and the keys that stay (`settings.shortcutsHint`; [Views](keyboard-shortcuts.md#views), [Help](keyboard-shortcuts.md#help)).

## Changes

- **At once:** a change applies to the app behind the dialog and is stored at once. The focus stays where it is. Only the [recovery copies' switch](#recovery) is stored first, and turning it off asks first when there are copies.
- **Language:** the dialog's texts follow a change of the language, and the title isn't focused again.
- **Other tabs:** the controls show the settings as they are. A change that [another tab](files.md#what-is-stored-where) makes to the language, the mode, the colour scheme, the single-key shortcuts, the recovery copies' switch or the half-day times therefore shows in the open dialog, unannounced; the other settings reach it at the next start (`isFollowed` in `src/ui/state/settings.svelte.ts`).

## Half-day times

The fieldset has the time fields, the errors and the button "Standardzeiten" ("Default times") of the [iCal import page](calendar-sources.md#half-day-times): both use `src/ui/half-days/HalfDayTimes.svelte` and `HalfTimesState`.

- **Valid times:** once all four are valid on a field's `change`, they apply and are stored.
- **An invalid time:** its field shows the error, and nothing is stored. Nothing is blocked.
- **Another tab's times** show in the fields, unless a field has an error; the line shows them in any case.
- **The line** says which times apply: "Ganzer Tag: {from}–{to}" ("Full day: {from}–{to}", `sources.ics.fullDay`). While a field has an error, it is "Noch nicht alle Zeiten stimmen. Bis dahin gelten {times}." ("Not all times are valid yet. Until then, {times} apply.", `settings.halvesKept`), with all four times (`settings.halvesValue`).
- **The hint** is "Gelten für den nächsten iCal-Import und für Kalenderdateien. Schon importierte Tage ändern sich nicht." ("Used for the next iCal import and for calendar files. Days already imported don't change.", `settings.halvesHint`). The line and the hint describe the fieldset.
- **The import page** leaves an entry as it is. After "Übernehmen" ("Apply"), the fields show the times that apply.
- **Closing** drops an invalid entry. The next opening shows the times that apply, in new fields.
- **"Standardzeiten"** shows while a field differs from the default times. It sets and stores them and moves the focus to "Vormittag von" ("Morning from").

## Export and import

The last fieldset is "Einstellungen sichern" ("Back up settings", `settings.backup`). Its hint comes before its buttons and describes the fieldset (`settings.backupHint`; the English texts are in `src/ui/i18n/en.json`):

| Storage | Hint |
| --- | --- |
| any other | "Sichere sie, bevor du restlos aktualisierst oder die HTML-Datei von restlos verschiebst." |
| `"none"` | "Exportiere sie, um sie nach dem Neuladen wieder zu importieren." |

- **"Exportieren"** ("Export", `settings.export`) downloads `restlos.einstellungen.json` with the values that apply ([Device settings](file-format.md#device-settings)), and the [live line](#live-line) says so. It has all nine fields, or all but `recovery` while no recovery copies are [possible](#recovery). With an invalid half-day time, the message names the times in the file. The export isn't one of the plan's downloads, so no [download note](file-operations.md#download-note) follows.
- **"Importieren…"** ("Import…", `settings.import`) opens the browser's file picker, from a file input inside the dialog. A cancelled picker changes nothing.
- **While the file is read,** "Importieren…" is unavailable and keeps the focus (`ariaDisabled`). An answer that comes after a close, a new opening or another pick changes nothing.
- **Then** the [import page](#import-page) shows, or a [refusal](#refusals).

## Recovery

The checkbox turns the [recovery copies](file-operations.md#recovery-copies) on and off. Copies are possible while the storage is there and the switch was read and isn't of a newer version (`recovery.available`, `recovery.switchState`; `recovery.openFailed` when there is no storage or the switch couldn't be read). Only `Copies` stores the switch, with `on` and `off`, or with `onWith` and `offWith` together with an import's fields; `set` and `setAll` of the settings leave it out. A failed write of another setting changes nothing about that.

- **Hint:** it shows while copies are possible and describes the checkbox (`settings.recoveryHint`, the English texts are in `src/ui/i18n/en.json`): "restlos behält Änderungen in diesem Browser, bis sie in einer Datei gespeichert sind oder du sie verwirfst. Nach einem Download bleibt die Kopie auch beim Schließen, bis du die heruntergeladene Datei öffnest. Der Browser kann Kopien löschen, und in einem privaten Fenster gehen sie mit dem Fenster verloren; sicher ist nur die Datei."
- **The browser's line:** on a `file:` page, a paragraph of its own follows, which describes nothing. Chromium, known by its file picker: "In Chrome und Edge können andere HTML-Dateien, die du von deinem Computer öffnest, diese Kopien lesen." (`settings.recoveryChromium`). Firefox, known by the property `-moz-appearance`: "Einstellungen und Kopien gehören in Firefox zu dieser Datei an diesem Ort. Nach dem Umbenennen oder Verschieben fängt restlos leer an." (`settings.recoveryFirefox`). Any other browser has none (`fileBrowser` in `src/ui/files/file-browser.ts`).
- **A failed copy:** while the last write of the copy of the plan on screen failed (`recovery.failed`), a notice with the icon `warning` says "Die letzte Kopie konnte nicht geschrieben werden. Speichere den Plan als Datei." (`settings.recoveryFailed`). It describes the checkbox too.
- **On:** the switch is stored, then the box and the other tabs follow, and the plan on screen gets its copy at once when one is due.
- **Off, without copies:** the switch is stored in the transaction that would delete copies, then the box follows.
- **Off, with copies,** or when one comes meanwhile: the [confirmation page](#confirmation-page).
- **When that fails,** also because the copies can't be counted while they are possible, an [alert](#refusals) says so, and the switch stays as it was. There is no alert when another tab has changed it to the wanted value meanwhile.
- **A switch of a newer version** stays. The checkbox is then unchecked and unavailable, and a text below it shows and describes it in place of the hint: "Eine neuere Version von restlos hat diese Einstellung gespeichert. Diese Version behält keine Kopien." ("A newer version of restlos stored this setting. This version keeps no copies.", `settings.recoveryNewer`). Found while the dialog is open, the [live line](#live-line) says the same, once. The other settings are stored as always.
- **Without the storage for copies** (there is none, it is lost, or the switch couldn't be read) the checkbox is unchecked and unavailable, and it keeps its Tab stop (`ariaDisabled`). The [storage paragraph](#without-the-storage) describes it, and there is no hint. While the storage hasn't answered, no text does.

### Confirmation page

The page takes the place of the controls, with the content at its top. The dialog keeps its title.

- **Heading:** "Wiederherstellungskopien löschen?" ("Delete recovery copies?", `settings.recoveryOff`), a level-3 heading with `tabindex="-1"`.
- **Text** (`settings.recoveryOff.text`, the English texts are in `src/ui/i18n/en.json`), for several: "restlos hat in diesem Browser {number} Wiederherstellungskopien. Sie werden gelöscht, und es werden keine neuen angelegt. Änderungen, die nur in ihnen stehen, gehen endgültig verloren. Offene Pläne und gespeicherte Dateien bleiben, wie sie sind." It counts every copy of the browser, also those of other tabs, damaged ones and those of a newer version.
- **"Abbrechen"** ("Cancel", `dialog.cancel`) takes the focus. It and Escape change nothing. They lead back to the controls with the focus on the checkbox.
- **"Löschen und ausschalten"** ("Delete and turn off", `settings.recoveryOff.confirm`) stores the switch and deletes all copies in one transaction. Then the box and the other tabs follow, and the controls show with the focus on the checkbox. One frame later the [live line](#live-line) says so. Neither button is primary; the heading and the text describe both.
- **More copies by then:** nothing is changed. The text counts them too, the live line says so, and the focus stays on the button. A press of it counts again 1 s later, and while a key is held that went down before, not until its release.
- **A failure** changes nothing. An [alert](#refusals) takes the focus.
- **While the transaction runs,** the buttons are unavailable (`ariaDisabled`), and Escape does nothing. A dialog that the browser closes meanwhile shows no result. What is stored applies.
- **Another tab** that turns the copies off leads back to the controls, with the focus on the checkbox and nothing announced.
- **No copies possible any more,** as with a lost storage or a switch of a newer version found meanwhile: the same, and one frame later the [live line](#live-line) says why. No alert says anything about the copies.

The start screen asks the same in a [dialog of its own](start-screen.md#turning-the-copies-off), with the same state.

### Revision record

The last paragraph of the fieldset says what the browser keeps of plans for the [revision record](files.md#revision-record): "Für die Warnung vor älteren Dateien merkt sich restlos in diesem Browser von gespeicherten und geöffneten Plänen Kennung, Revision, Datum und eine Prüfsumme, nicht den Inhalt. Löschen kannst du das in den Einstellungen des Browsers." (`settings.revisions`, in English in `src/ui/i18n/en.json`). It shows only while `settings.storage` is `"ready"`.

## Refusals

A file that isn't read changes nothing. The alert (`settings.refused`, the English texts in `src/ui/i18n/en.json`) is a paragraph with the role `alert` and `tabindex="-1"` in the dialog's footer, below the live line. It takes the focus, and the control that tries again is scrolled into view: "Importieren…", or the recovery copies' checkbox. It and the live line empty each other.

| Reason | When | Text |
| --- | --- | --- |
| `plan` | a plan file or rule set | "Das ist keine Datei mit Einstellungen, sondern eine Plandatei oder ein Regelwerk. Öffne sie mit „Datei öffnen“." |
| `tooLarge` | larger than 64 KiB; a file larger than that plus a byte-order mark isn't read at all | "Diese Datei ist zu groß für Einstellungen. Eine Plandatei oder ein Regelwerk öffnest du mit „Datei öffnen“." |
| `newer` | a settings file with a higher schema | "Diese Datei stammt von einer neueren Version von restlos. Aktualisiere restlos, um sie zu importieren." |
| `unreadable` | the browser can't read the file | "Diese Datei ließ sich nicht lesen." |
| `other` | anything else | "Das ist keine restlos-Datei mit Einstellungen." |

With a plan on screen, the first two name "„Öffnen“" (“Open”) instead. Their order is that of `readSettings` ([Device settings](file-format.md#device-settings)).

The same paragraph says that turning the recovery copies off failed (`settings.recoveryOff.failed`: "Das Ausschalten hat nicht geklappt. Es wurde nichts geändert, und die Wiederherstellungskopien sind noch da."), that turning them on failed (`settings.recoveryOn.failed`: "Die Wiederherstellungskopien ließen sich nicht einschalten.") and that an import that sets the switch failed (`settings.import.failed`: "Der Import hat nicht geklappt. Es wurde nichts geändert.").

The refusal goes at the next press of "Importieren…", "Exportieren", the recovery copies' checkbox or the button that failed, with a message of the live line, with a change of the page and with an opening. The same refusal is inserted again. A refusal that goes while it has the focus gives it to the control that tries again.

## Import page

The page takes the place of the controls. The dialog keeps its title, and nothing is announced but the focus on the page's heading.

- **Heading:** "Einstellungen importieren" ("Import settings", `settings.import.title`), a level-3 heading with `tabindex="-1"`. It takes the focus, with the content at its top.
- **Intro** (`settings.import.intro`, the English texts in `src/ui/i18n/en.json`): "Aus „{file}“. Deine bisherigen Werte werden ersetzt; exportiere sie vorher, wenn du sie behalten willst.", or without a change "Aus „{file}“. Diese Datei ändert nichts.". `shownNames` prepares the file's name ([Device settings](file-format.md#device-settings)).
- **Changes:** a list with one row per field that differs, in the fields' order: "{name}: jetzt {from}, danach {to}." (`settings.import.change`). The name is the label of the field's control. The language is "Sprache" ("Language").
- **Values:** the language is "Deutsch" or "Englisch" ("German", "English"), a checkbox "an" or "aus" ("on", "off"). The mode and the view have their segments' labels, the colour scheme its option's label, and the half-day times are one text (`settings.halvesValue`).
- **Not taken over:** unknown fields and invalid values are named in the notice style with the icon `warning` (`settings.import.unknown`, `settings.import.invalid`). Unknown fields are quoted, the first five and the number of the others, or all six of six. The notice shows only when there are any.
- **Recovery copies:** a file that turns them off, while they are possible and there are any, has a warning after that notice, in the same style with the text of the [confirmation page](#confirmation-page). It describes the button, which is then "Übernehmen und Kopien löschen" ("Apply and delete copies", `settings.import.applyDelete`). The copies are counted before the page shows. The warning goes when another tab turns the copies off. While no copies are possible, the file's `recovery` is left out: it has no row and isn't set. A page that warned keeps its row, and its button fails then.
- **Another tab's change:** the rows and their values follow the settings while the page shows. A row goes once its value is the file's.
- **"Übernehmen"** ("Apply", `settings.import.apply`), the primary button, is there when the file changes something as the page opens, and stays. The list, the notice and the warning describe it, each while it is there. The notice and the warning have no background, which would hide the scroll cue.
- **"Zurück"** ("Back", `dialog.back`) and Escape change nothing. They lead back to the controls with the focus on "Importieren…".

"Übernehmen" sets every valid field of the file at once, also those without a row ([What is written](files.md#what-is-stored-where)). A field missing from the file isn't changed. A language of the file counts as the user's choice. The controls then show, with the content at its top and the focus on the title. One frame later the live line says that the settings were imported, and the copies deleted, in the new language.

A file with `recovery` is stored first while copies are possible: its fields, the switch and, when it turns the copies off, the deletion in one transaction, all or none. A switch of a newer version stays all the same, and the live line says so in place of the import. Only then do the values apply and the other tabs follow. While it runs, the buttons are unavailable and Escape does nothing, as on the [confirmation page](#confirmation-page). With more copies than the page showed, nothing is changed: the warning counts them too, the button is renamed, the live line says so, the focus stays on the button, and its next press counts as on the confirmation page. A failure changes nothing, and an [alert](#refusals) takes the focus.

## Live line

A `div` with `aria-live="polite"` and `aria-atomic="true"` in the dialog's footer, above the actions. It is there, at first empty, for as long as the dialog is open. While empty, it takes no space. It and the [refusal](#refusals) are together at most 25 % of the window's height (`25dvh`) and scroll beyond that. When a message shows in view, the focused element is scrolled into view. It holds one of seven messages, in the language of the UI:

| Message | When | Shown |
| --- | --- | --- |
| `settings.halvesKept` | the focus leaves the half-day times while a field has an error, each time; not while the export's message names the same times | to screen readers only |
| `settings.noStorage` | the storage of the settings is lost while the dialog is open, once; and once when copies are no longer possible either | in view |
| `settings.exported`: "Einstellungen als „{file}“ heruntergeladen." ("Settings downloaded as “{file}”."), with an invalid time "…, mit den Halbtagszeiten {times}." ("…, with the half-day times {times}.") | an export | in view |
| `settings.imported`: "Einstellungen importiert." ("Settings imported."), with a deletion "Einstellungen importiert und Wiederherstellungskopien gelöscht." ("Settings imported and recovery copies deleted.") | an import, a frame after the focus moved to the title; not when its write lost the storage first | in view |
| `settings.recoveryOff.done`: "Wiederherstellungskopien gelöscht und ausgeschaltet." ("Recovery copies deleted and turned off.") | the confirmation page turned the copies off, a frame after the focus moved to the checkbox | in view |
| `settings.recoveryNewer` | a switch of a newer version is found while the dialog is open, once | in view |
| `settings.recoveryOff.more`: "Inzwischen gibt es eine weitere Wiederherstellungskopie. Es wurde nichts geändert." (in English in `src/ui/i18n/en.json`), or for several "Inzwischen gibt es weitere Wiederherstellungskopien. …" | copies that weren't shown kept the switch on | in view |

Every change of a control, pick of a file, [refusal](#refusals), change of the page and opening empties it. It is there on all pages. The refusal takes the place of `settings.halvesKept` when it takes the focus from the half-day times. `settings.halvesKept` stands in the fieldset already. In the live line it is therefore a clipped box of 1 px out of the flow, which takes no space and never moves the actions. A switch to another window or tab with the focus in the half-day times isn't a leave: the document's active element stays there. A message twice in a row is a change of the text ([Live regions](accessibility.md#live-regions)).

## Without the storage

While `settings.storage` is `"none"`, and when the [recovery copies' switch](#recovery) couldn't be read, a paragraph with the icon `warning` follows the intro, without a role (`settings.noStorage`). All controls but the recovery copies' checkbox work, also the export and the import. Its text depends on `settings.unavailable` and on whether there is storage for recovery copies (`"missing"` while `settings.unavailable` is `undefined`; the English texts are in `src/ui/i18n/en.json`):

| Reason | Storage for copies | Text |
| --- | --- | --- |
| `"newer"` | no | "Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. Diese Version kann sie nicht lesen. Einstellungen gelten bis zum Neuladen, und es werden keine Wiederherstellungskopien geschrieben. Speichere deinen Plan als Datei." |
| `"missing"` | no | "Dieser Browser lässt restlos hier nichts speichern. Einstellungen gelten bis zum Neuladen, und es werden keine Wiederherstellungskopien geschrieben. Speichere deinen Plan als Datei." |
| `"missing"`, after a failed read or write of the settings | yes | "Die Einstellungen ließen sich nicht speichern. Einstellungen gelten bis zum Neuladen." |

While the storage hasn't answered, there is no paragraph. When the storage is lost while the dialog is open, the paragraph appears, and the live line says its text. A change whose write fails keeps its value.
