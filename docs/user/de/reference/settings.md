<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Einstellungen

Der Dialog {ui:settings.title} ändert die Einstellungen dieses Geräts: die Anzeige, die Tastatur, die Halbtagszeiten und die Wiederherstellungskopien. Er exportiert sie auch in eine Einstellungsdatei und importiert eine. Die Einstellungen behält der Browser, nicht die Plandatei.

{ui:settings.open} öffnet den Dialog auf dem Startbildschirm, nach dem Sprachschalter. Der Eintrag steht auch als letzter im Menü {ui:toolbar.file} und als letzter im Menü {ui:toolbar.more} der kompakten Werkzeugleiste. Die Werkzeugleiste, der Startbildschirm, der Dialog [Neuer Plan](new-plan), die Tastenkürzel und die Seite des iCal-Imports ändern jeweils auch einige dieser Einstellungen.

- **Öffnen:** Jedes Öffnen beginnt auf der Seite mit den Bedienelementen.
- **Änderungen:** Eine Änderung gilt sofort und wird sofort gespeichert. Nur das Ausschalten der Wiederherstellungskopien fragt vorher, wenn es Kopien gibt ([Wiederherstellungskopien](#recovery)).
- **Andere Tabs:** Eine Änderung der Sprache, der Darstellung, des Farbschemas, der Tastenkürzel mit einer Taste, der Wiederherstellungskopien oder der Halbtagszeiten gilt sofort in den anderen offenen Tabs von restlos. Die übrigen Einstellungen gelten dort beim nächsten Start. In WebKit erhalten die anderen Tabs auf einer als Datei geöffneten Seite jede Einstellung erst beim nächsten Start.
- **Änderung eines anderen Tabs:** Eine Änderung einer dieser sechs Einstellungen in einem anderen Tab zeigt sich im offenen Dialog.
- **Schließen:** {ui:dialog.close} und Escape schließen den Dialog. Ein Abbrechen gibt es nicht. Auf der Seite des Imports und bei der Frage vor dem Ausschalten der Kopien geht Escape zurück. Das gilt nicht, wenn der Browser den Dialog bei wiederholtem Escape selbst schließt.

## Ohne den Speicher des Browsers

Fehlt der Speicher des Browsers, versagt er oder hält er die Daten einer neueren Version von restlos, folgt ein Hinweis auf die Beschreibung des Dialogs. Einstellungen gelten dann bis zum Neuladen der Seite, und es werden keine Wiederherstellungskopien geschrieben. Ließen sich nur die Einstellungen nicht lesen oder speichern, sagt der Hinweis, dass sie sich nicht speichern ließen, und Einstellungen gelten bis zum Neuladen.

Der Hinweis zeigt sich auch, wenn sich der Schalter der Wiederherstellungskopien nicht lesen ließ. Der Export, der Import und alle anderen Bedienelemente funktionieren. Nur das Kästchen {ui:settings.recoveryCopies} funktioniert nicht. Geht der Speicher verloren, während der Dialog offen ist, erscheint der Hinweis, und der Dialog sagt seinen Text.

## Anzeige {#display}

- **Sprache:** der Schalter zwischen Deutsch und Englisch. Die Texte des Dialogs folgen einer Änderung sofort. Solange keine Sprache gespeichert ist, gilt die Sprache des Browsers.
- **{ui:toolbar.mode}:** {ui:toolbar.mode.light}, {ui:toolbar.mode.dark} oder {ui:toolbar.mode.auto}. Vorgabe ist {ui:toolbar.mode.auto}.
- **{ui:settings.scheme}:** {ui:settings.scheme.standard}, {ui:settings.scheme.contrast} oder {ui:settings.scheme.cvd}, jedes mit einer Zeile dazu, wem es dient. Das Schema gilt sofort, hell und dunkel. Vorgabe ist {ui:settings.scheme.standard}. Solange das Kontrastdesign des Systems an ist, ersetzen seine Farben die des Schemas, und ein Hinweis unter der Auswahl sagt das. {ui:help.more} unter der Auswahl öffnet [Farben](colors#schemes).
- **{ui:toolbar.view}:** {ui:toolbar.view.tiles} oder {ui:toolbar.view.columns}. Vorgabe ist {ui:toolbar.view.tiles}.
- **{ui:toolbar.weeks}:** ein Kästchen, als Vorgabe an.
- **{ui:toolbar.align}:** ein Kästchen, als Vorgabe aus. Es zeigt sich in beiden Ansichten und wirkt nur in der Ansicht {ui:toolbar.view.columns}.

## Tastatur {#keyboard}

Das Kästchen {ui:settings.shortcuts} schaltet {shortcut:view}, {shortcut:align}, {shortcut:weeks} und {shortcut:help} ein und aus. Als Vorgabe ist es an. Der Text darunter nennt diese Tasten und die Tasten, die bleiben: die Tastenkürzel mit Strg und die Tasten des Kalenders. Die Schaltfläche {ui:help.name} öffnet die Hilfe auch bei ausgeschaltetem Schalter ([Tastenkürzel mit einer Taste](keyboard-shortcuts#single-key)).

## Halbtagszeiten

Vier Zeiten, für den Vormittag und den Nachmittag. Es sind dieselben Zeiten wie auf der Seite des iCal-Imports der [Kalenderquellen](calendar-sources#ics) und in der [Kalenderdatei](calendar-file#times).

- **Gültige Zeiten:** Sobald alle vier gültig sind, gelten sie und werden gespeichert.
- **Eine ungültige Zeit:** Ihr Feld zeigt den Fehler, und nichts wird gespeichert. Die Zeile sagt dann, dass noch nicht alle Zeiten stimmen und welche Zeiten bis dahin gelten.
- **Die Zeile:** sagt, welche Zeiten gelten, als ganzen Tag vom Beginn des Vormittags bis zum Ende des Nachmittags.
- **Der Hinweis:** Die Zeiten gelten für den nächsten iCal-Import und für Kalenderdateien. Schon importierte Tage ändern sich nicht.
- **{ui:sources.ics.defaultTimes}:** zeigt sich, solange ein Feld von den Standardzeiten abweicht, 08:00–12:00 und 12:30–16:30. Es setzt sie.
- **Die Zeiten eines anderen Tabs** zeigen sich in den Feldern, außer ein Feld hat einen Fehler. Die Zeile zeigt sie in jedem Fall.
- **Das Schließen** verwirft eine ungültige Eingabe. Das nächste Öffnen zeigt die Zeiten, die gelten.

## Wiederherstellungskopien {#recovery}

Solange ein Plan ungespeicherte Änderungen hat oder nachdem er per Download gespeichert wurde, behält der Browser eine Kopie davon ([Wiederherstellungskopien](recovery)). Das Kästchen {ui:settings.recoveryCopies} schaltet diese Kopien ein und aus. Als Vorgabe ist es an. Kopien sind möglich, solange der Speicher des Browsers da ist und der Schalter sich lesen ließ und nicht von einer neueren Version stammt.

- **Der Hinweis:** Solange Kopien möglich sind, beschreibt ein Hinweis das Kästchen. Er sagt, dass restlos Änderungen in diesem Browser behält, bis sie in einer Datei gespeichert oder verworfen sind. Nach einem Download bleibt die Kopie, bis die heruntergeladene Datei geöffnet wird, auch wenn der Plan schließt. Der Browser kann Kopien löschen, und in einem privaten Fenster gehen sie mit dem Fenster verloren.
- **Die Zeile des Browsers:** Auf einer als Datei geöffneten Seite folgt eine Zeile. In Chrome, Edge und anderen Chromium-Browsern sagt sie, dass andere vom Computer geöffnete HTML-Dateien diese Kopien lesen können. In Firefox sagt sie, dass Einstellungen und Kopien zu dieser Datei an diesem Ort gehören und dass restlos nach dem Umbenennen oder Verschieben der Datei leer anfängt.
- **Eine fehlgeschlagene Kopie:** Solange sich die letzte Kopie des Plans auf dem Bildschirm nicht schreiben ließ, sagt ein Hinweis das.
- **Ein:** Der Schalter wird gespeichert, und die anderen Tabs folgen. Der Plan auf dem Bildschirm erhält seine Kopie sofort, wenn eine fällig ist.
- **Aus:** Ohne Kopien geht der Schalter sofort aus. Mit Kopien, oder wenn inzwischen eine dazukommt, kommt zuerst eine Frage.
- **Ein Fehlschlag:** Schlägt das Ein- oder Ausschalten der Kopien fehl, sagt eine Meldung das, und der Schalter bleibt, wie er war. Keine Meldung kommt, wenn ein anderer Tab inzwischen den gewünschten Wert gesetzt hat.
- **Eine neuere Version:** Hat eine neuere Version von restlos den Schalter gespeichert, bleibt er. Das Kästchen ist dann nicht angekreuzt und nicht verfügbar, und ein Text darunter sagt, dass diese Version keine Kopien behält. Zeigt sich das, während der Dialog offen ist, sagt der Dialog dasselbe, einmal. Die anderen Einstellungen werden wie immer gespeichert.
- **Ohne den Speicher:** Das Kästchen ist nicht angekreuzt und nicht verfügbar, und der Hinweis zum Speicher beschreibt es.

### Die Frage vor dem Ausschalten

Das Ausschalten der Kopien zeigt, wenn es Kopien gibt, eine Seite an der Stelle der Bedienelemente. Ihre Überschrift ist {ui:settings.recoveryOff}. Der Text sagt, wie viele Kopien der Browser hat, dass sie gelöscht werden und dass keine neuen angelegt werden. Er fügt hinzu, dass Änderungen, die nur in ihnen stehen, endgültig verloren gehen und dass offene Pläne und gespeicherte Dateien bleiben, wie sie sind. Er zählt jede Kopie des Browsers, auch die anderer Tabs, beschädigte und die einer neueren Version.

- **{ui:dialog.cancel}:** hat den Fokus. Die Schaltfläche und Escape ändern nichts und führen zurück zu den Bedienelementen, mit dem Fokus auf dem Kästchen.
- **{ui:settings.recoveryOff.confirm}:** schaltet die Kopien aus und löscht sie alle, in einem Schritt. Dann zeigen sich die Bedienelemente, mit dem Fokus auf dem Kästchen, und der Dialog sagt, dass die Kopien gelöscht und ausgeschaltet sind.
- **Keine der beiden Schaltflächen** ist die Hauptschaltfläche.
- **Inzwischen mehr Kopien:** Nichts ändert sich. Der Text zählt sie mit, der Dialog sagt das, und der Fokus bleibt auf der Schaltfläche. Ein Druck zählt 1 Sekunde später wieder. Eine Taste, die schon vorher gedrückt war, zählt erst nach dem Loslassen.
- **Ein Fehlschlag** ändert nichts, und eine Meldung erhält den Fokus.
- **Während es läuft,** sind die Schaltflächen nicht verfügbar, und Escape tut nichts.
- **Ein anderer Tab,** der die Kopien ausschaltet, führt zurück zu den Bedienelementen, mit dem Fokus auf dem Kästchen.
- **Keine Kopien mehr möglich,** wie nach dem Verlust des Speichers oder bei einem inzwischen gefundenen Schalter einer neueren Version: dasselbe, und der Dialog sagt, warum.

Der Startbildschirm fragt dasselbe in einem eigenen Dialog ([Die Kopien ausschalten](recovery#off)).

### Was der Browser von Plänen behält

Der letzte Absatz des Teils sagt, was der Browser für die Warnung vor älteren Dateien von Plänen behält. Von gespeicherten und geöffneten Plänen sind das die Kennung, die Revision, das Datum und eine Prüfsumme, nicht der Inhalt ([Revisionen](files#revision)). Der Absatz fügt hinzu, dass sich das in den Einstellungen des Browsers löschen lässt. Er zeigt sich nur, solange der Speicher des Browsers da ist.

## Einstellungen sichern {#backup}

Der letzte Teil, {ui:settings.backup}, exportiert die Einstellungen in eine Datei und importiert eine. Sein Hinweis steht vor seinen Schaltflächen. Mit dem Speicher des Browsers sagt er, die Einstellungen vor einem Update von restlos oder dem Verschieben seiner HTML-Datei zu sichern. Ohne ihn sagt er, dass sich ein Export nach dem Neuladen wieder importieren lässt.

- **{ui:settings.export}:** lädt die Datei `restlos.einstellungen.json` mit den Werten herunter, die gelten, und der Dialog sagt das. Die Datei hat alle neun Einstellungen, oder alle außer dem Schalter der Wiederherstellungskopien, solange keine Kopien möglich sind. Mit einer ungültigen Halbtagszeit nennt die Meldung die Zeiten in der Datei. Kein Hinweis zu Downloads folgt ([Speichern](files#save)).
- **{ui:settings.import}:** öffnet die Dateiauswahl des Browsers. Ein Abbrechen in der Dateiauswahl ändert nichts. Während die Datei gelesen wird, ist die Schaltfläche nicht verfügbar. Dann zeigt sich die [Seite des Imports](#import), oder eine Meldung lehnt die Datei ab.
- **In Firefox:** Jeder Dateipfad hat seinen eigenen Speicher. Eine Kopie von restlos unter einem anderen Namen oder in einem anderen Ordner beginnt mit den Standardeinstellungen. Der Dialog auf dem Startbildschirm importiert dort eine Einstellungsdatei.

Eine Einstellungsdatei, die wie eine Plandatei geöffnet wird, wird abgelehnt, und die Ablehnung nennt {ui:settings.open} und {ui:settings.import} ([Abgelehnte Dateien](files#refusals)).

### Abgelehnte Einstellungsdateien

Eine Datei, die nicht gelesen wird, ändert nichts. Eine Meldung sagt, warum, und erhält den Fokus. Die Gründe:

- eine Plandatei oder ein Regelwerk; die Meldung nennt {ui:start.openFile}, oder mit einem Plan auf dem Bildschirm {ui:toolbar.open};
- eine Datei über 64 KiB; die Meldung nennt dieselbe Schaltfläche;
- eine Einstellungsdatei von einer neueren Version von restlos;
- eine Datei, die der Browser nicht lesen kann;
- jede andere Datei.

Die Meldung geht beim nächsten Druck auf {ui:settings.import}, {ui:settings.export}, das Kästchen {ui:settings.recoveryCopies} oder die Schaltfläche, die fehlschlug. Sie geht auch mit der nächsten Nachricht des Dialogs, einem Wechsel der Seite und einem Öffnen.

## Einstellungen importieren {#import}

Die Seite des Imports steht an der Stelle der Bedienelemente. Ihre Überschrift erhält den Fokus.

- **Die Einleitung:** nennt die Datei. Sie sagt, dass die bisherigen Werte ersetzt werden oder dass die Datei nichts ändert.
- **Die Änderungen:** eine Liste mit einer Zeile je Einstellung, die abweicht, in einer festen Reihenfolge, der, in der der Export die Einstellungen schreibt. Jede Zeile nennt die Einstellung, ihren Wert vor und ihren Wert nach dem Import.
- **Nicht übernommen:** Einstellungen, die diese Version nicht kennt, und ungültige Werte nennt ein Hinweis. Von den unbekannten werden die ersten fünf genannt und die übrigen gezählt. Sechs von sechs werden alle genannt.
- **Wiederherstellungskopien:** Eine Datei, die die Kopien ausschaltet, hat eine Warnung, solange Kopien möglich sind und es welche gibt. Die Warnung hat den Text der [Frage vor dem Ausschalten](#recovery), und die Schaltfläche ist dann {ui:settings.import.applyDelete}. Die Warnung geht, wenn ein anderer Tab die Kopien ausschaltet. Solange keine Kopien möglich sind, bleibt der Schalter der Datei weg: Er hat keine Zeile und wird nicht gesetzt.
- **Änderung eines anderen Tabs:** Die Zeilen folgen den Einstellungen, solange die Seite sich zeigt. Eine Zeile geht, sobald ihr Wert der der Datei ist.
- **{ui:settings.import.apply}:** die Hauptschaltfläche. Sie ist da, wenn die Datei beim Öffnen der Seite etwas ändert, und sie bleibt.
- **{ui:dialog.back} und Escape:** ändern nichts und führen zurück zu den Bedienelementen, mit dem Fokus auf {ui:settings.import}.

{ui:settings.import.apply} setzt jede gültige Einstellung der Datei auf einmal, auch die ohne Zeile. Eine Einstellung, die in der Datei fehlt, bleibt, wie sie ist. Eine Sprache aus der Datei gilt als gewählt. Dann zeigen sich die Bedienelemente, mit dem Fokus auf dem Titel. Der Dialog sagt, dass die Einstellungen importiert wurden und, wenn das geschah, dass die Kopien gelöscht wurden.

Solange Kopien möglich sind, wird eine Datei mit dem Schalter der Wiederherstellungskopien zuerst gespeichert. Ihre Einstellungen, der Schalter und, wenn sie die Kopien ausschaltet, das Löschen der Kopien werden zusammen gespeichert, alles oder nichts. Ein Schalter einer neueren Version bleibt trotzdem, und der Dialog sagt das statt des Imports. Mit mehr Kopien, als die Seite zeigte, ändert sich nichts: Die Warnung zählt sie mit, der Dialog sagt das, und der Fokus bleibt auf der Schaltfläche. Ein Fehlschlag ändert nichts, und eine Meldung erhält den Fokus. Während das läuft, sind die Schaltflächen nicht verfügbar, und Escape tut nichts.
