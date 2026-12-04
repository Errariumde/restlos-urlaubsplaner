<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Kalenderdatei

Der Dialog {ui:ics.title} exportiert den Urlaub des Plans auf dem Bildschirm als Kalenderdatei (`.ics`). {ui:toolbar.exportIcs} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} öffnet ihn. Die Datei ist ein Kalender nach RFC 5545 in UTF-8. Ihre Titel und Namen sind in der Sprache der App.

Der Dialog enthält in dieser Reihenfolge: den Titel der Termine, die [Optionen](#options), die [Halbtagszeiten und die Zeitzone](#times), eine Vorschau, den [ausgelassenen Urlaub](#left-out) und Hinweise. Ein Hinweis sagt, dass die Datei genehmigten und geplanten Urlaub nicht unterscheidet und dass ein Titel es sagen kann. Ein anderer sagt, wie die Datei importiert wird. Das erklärt die Anleitung [Kalender-Apps](calendar-apps). Ein Hinweis zu den Kennungen der Termine folgt, wenn er zutrifft.

Die Angaben bleiben, solange ihr Plan auf dem Bildschirm ist, auch der Titel und die Zeitzone. Ein Speichern behält sie, auch eines, das dem Plan eine neue Kennung gibt. Ein anderer Plan setzt sie zurück, auch einer, der bei offenem Dialog kommt. Das tun auch {ui:toolbar.close} und ein Neuladen. Das Schließen des Dialogs behält sie. Nur die Halbtagszeiten werden gespeichert.

{ui:dialog.close} und Escape schließen den Dialog. Der Fokus geht zurück auf {ui:toolbar.file} oder {ui:toolbar.more}, die Schaltfläche, die ihn geöffnet hat. Termine oder eine Datei, die beim Schließen noch entstehen, ändern nichts.

## Termine und Optionen {#options}

- **{ui:ics.eventTitle}:** der Titel aller Urlaubstermine. Er beginnt als „Urlaub“, beim Beispiel als „Urlaub (Beispiel)“. Diese Vorgabe folgt der Sprache, bis der Titel bearbeitet wird; ein bearbeiteter Titel bleibt. Enter im Feld wirkt wie {ui:ics.export}, außer während eine Eingabemethode Zeichen zusammensetzt.
- **Gültiger Titel:** Er hat ein sichtbares Zeichen und höchstens 74 Zeichen (Unicode-Codepunkte) auf Deutsch, 63 auf Englisch. So hat jeder Titel mit seinem Anteil und seinem Tagesteil höchstens 100 Zeichen. Es gilt die Grenze der Sprache, die gerade zu sehen ist.
- **Termine:** Ohne {ui:ics.stretches} gibt jeder Tag des Planzeitraums, der Urlaub kostet, einen Termin je Folge von Urlaub ohne Lücke. Eigener Urlaub und Pflichturlaub zählen gleich. Ein Tag hat mehrere Termine, wenn Urlaub aus anderem Plan oder Restarbeitszeit zwischen seinen Folgen liegt.
- **Ganztägig:** ein Termin, der die ganze Arbeit des Tages abdeckt. Die Arbeit liegt am Anfang des Tages, oder an seinem Ende, wenn die freie Zeit des Tages an seinem Anfang liegt.
- **Teil eines Tages:** jeder andere Termin. Er hat [Uhrzeiten](#times). Sein Titel nennt seinen Anteil am Tag, wie die App Tagesmengen schreibt, und seinen Tagesteil. Die erste zutreffende Zeile gibt den Tagesteil. Die Titel sind Beispiele mit dem Titel „Urlaub“; der Anteil ist der des Termins:

  | Folge | Titel, z. B. |
  | --- | --- |
  | endet spätestens in der Mitte des Tages | „Urlaub (½, vormittags)“ |
  | beginnt in der Mitte des Tages oder später | „Urlaub (½, nachmittags)“ |
  | beginnt am Anfang des Tages | „Urlaub (¾, ab Tagesbeginn)“ |
  | endet am Ende des Tages | „Urlaub (¾, bis Tagesende)“ |
  | jede andere | „Urlaub (¼)“ |

{ui:ics.fullDays} enthält zwei Kästchen, beide zu Beginn nicht angekreuzt:

- **{ui:ics.timed}:** Ein Termin, der ganztägig wäre, bekommt die Uhrzeiten seiner Folge. An einem Tag mit Arbeit nur am Vormittag sind das die Uhrzeiten des Vormittags. Sein Titel nennt dann keinen Anteil und keinen Tagesteil.
- **{ui:ics.stretches}:** ein Termin je Folge von Tagen, vom ersten bis zum letzten Urlaubstag. Eine Folge verbindet Tage mit einem ganztägigen Termin, eigenem Urlaub oder Pflichturlaub. Sie verbindet auch die Tage ohne Soll dazwischen, z. B. Wochenenden und Feiertage. Jeder andere Tag beendet die Folge. Das tut auch ein Tag mit einem Termin für einen Teil des Tages, der ein eigener Termin bleibt. Mit {ui:ics.timed} ist dieses Kästchen nicht angekreuzt und nicht verfügbar, und sein Hinweis sagt, warum. Ohne {ui:ics.timed} zeigt es wieder seine eigene Wahl.

{ui:ics.holidays} ist ein Kästchen, zu Beginn nicht angekreuzt. Es fügt einen ganztägigen Termin je Feiertag der Region des Plans im Zeitraum hinzu. Sein Titel ist der Name des Feiertags, wie die App ihn zeigt. Zwei Feiertage an einem Tag sind zwei Termine. Der reguläre Tag eines Feiertags und sein Ersatztag am selben Tag sind ein Termin, da sie dieselbe Kennung haben (siehe „Kennungen und Zurücklesen“). Tage aus Kalenderquellen geben keinen Termin. Sein Hinweis sagt, dass Feiertage den Arbeitsort zeigen.

### Namen

- **Der Name des Kalenders:** der Titel und die Kalenderjahre des Planzeitraums, z. B. „Urlaub 2027“ oder „Urlaub 2027–2028“.
- **Der Name der Datei:** der Titel, für einen Dateinamen passend gemacht, und die Jahre, z. B. `Urlaub_2027.ics` oder `Urlaub_2027-2028.ics`.

## Ausgelassen {#left-out}

Ein Tag gibt nur dann einen Urlaubstermin, wenn sein eigener Urlaub oder Pflichturlaub etwas kostet. Notizen, von Hand geändertes Soll, Freizeit nötig, andere Kalenderquellen und Urlaub aus anderem Plan sind nicht in den Terminen.

- **Vertragsdaten:** Die Datei enthält nicht den Namen des Vertrags, seine Grundlagen, Regeln und Arbeitswoche. Die Ausnahme ist, was die Termine von der Arbeit eines Tages zeigen. Die Datei enthält auch nicht die Notizen, die Namen des Plans und seiner Quellen oder das Kontingent.
- **Was die Termine zeigen:** welcher Teil eines Tages, der Urlaub kostet, Urlaub ist, und ob es eigener Urlaub oder Pflichturlaub ist. Ein Termin der ganzen Arbeit eines Tages, wie jeder ganztägige Urlaubstermin, zeigt so auch die Arbeit dieses Tages.
- **Genehmigt oder geplant:** Die Datei unterscheidet genehmigten und geplanten Urlaub nicht.

Gibt es welche, zählt ein Absatz nach der Vorschau die eigenen Urlaubseinträge des Plans ohne Termin. Das sind die Einträge, deren Tag außerhalb des Zeitraums liegt oder nichts kostet. Ein Eintrag an einem Tag, der nur für Pflichturlaub kostet, zählt nicht mit. Pflichturlaub, der nichts kostet, ist nicht in der Datei und zählt auch nicht mit.

## Uhrzeiten {#times}

Ein ganztägiger Termin hat nur Daten, von seinem ersten bis zu seinem letzten Tag. Ein Termin für einen Teil des Tages hat Uhrzeiten, ebenso jeder Urlaubstermin mit {ui:ics.timed}:

- **Uhrzeiten:** Die erste Hälfte des Tages liegt gleichmäßig auf dem Vormittag der Halbtagszeiten, die zweite Hälfte auf dem Nachmittag. Sie werden auf ganze Minuten gerundet. Ein Ende in der Mitte des Tages ist das Ende des Vormittags, ein Beginn dort der Beginn des Nachmittags. Ein Termin über die Mitte des Tages ist ein Termin über die Pause. Mit den Standardzeiten ist ¾ des Tages ab seinem Anfang 08:00–14:30.
- **Kürzester Termin:** eine Minute, innerhalb seiner Tageshälfte.
- **Zeitzone:** Die Uhrzeiten zählen in der gewählten Zeitzone und werden in UTC geschrieben. Eine Uhrzeit, die eine Zeitumstellung wiederholt, ist ihr erstes Auftreten. Eine, die sie überspringt, liegt nach der Umstellung. Ein Ende, das nicht nach seinem Beginn liegt, ist eine Minute danach. Eine Zeitzone, die der Browser nicht kennt, zählt als UTC.
- **In der Datei:** Hat ein Termin Uhrzeiten, nennt die Datei die Zeitzone. Sie hat keine Definition einer Zeitzone.

Die Felder des Dialogs dafür:

- **{ui:sources.ics.halves}:** die Felder der Halbtagszeiten aus {ui:settings.title}. Gültige Uhrzeiten gelten sofort und sind eine Einstellung des Geräts. Die App merkt sie sich auf diesem Gerät, ohne Speicher bis zum Neuladen der Seite. Der nächste iCal-Import der [Kalenderquellen](calendar-sources#ics) nutzt sie auch. Mit einer ungültigen Uhrzeit gelten die letzten gültigen Uhrzeiten, und ihr Feld zeigt den Fehler. Der Dialog meldet das einmal, wenn der Fokus die Felder verlässt. Uhrzeiten, die ein anderer Tab setzt, erscheinen in den Feldern, außer ein Feld hat einen Fehler. Solange ein Feld von den Standardzeiten abweicht, setzt {ui:sources.ics.defaultTimes} sie.
- **{ui:sources.ics.zone}:** erscheint, solange ein Termin eine Uhrzeit hat. Es zeigt die Zeitzonen des iCal-Imports und beginnt mit der Zeitzone des Geräts. Sein Hinweis sagt, dass Termine mit Uhrzeit ihre Zeiten in dieser Zeitzone bekommen und dass die Datei sie nennt.

## Export

Die Vorschau nennt die Zahl der Termine, den ersten und den letzten Tag und den Titel des ersten Termins. Bei mehreren Terminen nennt sie auch dessen Tag. Ohne Termine sagt sie, dass es nichts zu exportieren gibt. Jede Änderung eines Kästchens, der Zeitzone, der Halbtagszeiten oder des Plans berechnet die Termine neu. Nur das letzte Ergebnis zählt, und bis dahin bleibt der alte Text.

Können die Termine nicht berechnet werden, sagt das eine Meldung, und die Vorschau ist leer. Die Angaben und der Fokus bleiben. Die nächste Änderung und der nächste Druck auf {ui:ics.export} versuchen es neu. Funktioniert restlos wegen eines Fehlers nicht mehr, hat die Meldung den Text des Hauptbildschirms dafür, und {ui:ics.export} wiederholt ihn nur.

{ui:ics.export} ist nie deaktiviert. Es geht diese Schritte durch:

1. Ein ungültiger Titel bekommt den Fokus und zeigt seinen Fehler, sonst tut das das erste ungültige Zeitfeld. Der Fehler des Titels geht mit seiner nächsten Änderung.
2. Termine, die noch berechnet werden, werden abgewartet. Ein weiterer Druck tut in der Zeit nichts. Die Datei enthält die Angaben und den Titel, die zu sehen sind, sobald die Termine da sind. Sie werden dann noch einmal geprüft.
3. Ohne Termine bekommt die Vorschau den Fokus.
4. Die Datei wird heruntergeladen. Der Dialog bleibt offen, der Fokus bleibt, wo er ist, und eine Zeile nennt die Datei. Ist die Datei größer als 1 MB, sagt die Zeile, dass Google Kalender sie nicht annimmt. Sind die Kennungen zufällig, sagt sie das auch.

Der zweite Klick eines Doppelklicks und die Wiederholungen eines gehaltenen Enter exportieren nichts. Jede Änderung leert die Zeile. Nach einer Änderung, während die Datei entsteht, zeigt die Zeile die Meldung dieser Datei.

## Kennungen und Zurücklesen

Jeder Termin hat eine Kennung (`UID`):

- **Wovon sie abhängt:** bei Urlaub von der Kennung des Plans, Beginn und Ende des Termins und seinen Urlaubsabschnitten. Bei einem Feiertag von der Kennung des Plans, der Regel des Feiertags und seinen Tagen. Ein verschobener Tag, andere Urlaubsabschnitte, andere Uhrzeiten eines Termins mit Uhrzeit und eine andere Kennung des Plans geben eine andere Kennung.
- **Wovon sie nicht abhängt:** vom Titel mit seinem Anteil, von der Sprache, von der Revision des Plans und von seinem Zeitraum.
- **Gleiche Kennungen:** Eine genaue Kopie eines Termins hat dieselbe Kennung. Das gilt auch für den regulären Tag eines Feiertags und seinen Ersatztag am selben Tag. Die Datei enthält einen solchen Termin einmal. Zwei verschiedene Feiertage an einem Tag haben verschiedene Kennungen.
- **Das erste Speichern:** Das Beispiel bekommt beim ersten Speichern eine neue Kennung. Das gilt auch für einen nie gespeicherten Plan, in der App angelegt oder aus einer Kopie eines solchen wiederhergestellt. Alle ihre Termine bekommen dann andere Kennungen. Spätere Speichervorgänge behalten die Kennung. Für diese Pläne sagt das ein Hinweis im Dialog.
- **Zufällige Kennungen:** Wo der Browser die Kennungen nicht berechnen kann, bekommt jeder Termin eine zufällige Kennung, bei jedem Export eine neue. Ein Hinweis im Dialog sagt das.
- **Eine Kopie einer Plandatei:** Eine im Dateimanager kopierte Plandatei behält ihre Kennung, auch wenn eine andere Person sie bekommt und speichert. Ihre Termine können dann dieselben Kennungen haben wie die des Originals ([Kalender-Apps](calendar-apps)).

{ui:sources.other.add} in den [Kalenderquellen](calendar-sources#other) liest die Datei als Urlaub aus anderem Plan zurück. Es übernimmt denselben Urlaub wie aus der Plandatei, gleich mit welchen Optionen, Halbtagszeiten und welcher Zeitzone exportiert wurde. Eine Datei des Plans auf dem Bildschirm wird abgelehnt. Die Seite nennt die Termine, die ein Kalender geändert hat, und diese werden ausgelassen. Termine mit denselben Urlaubsabschnitten, wie nach einem zweiten Import in einen Kalender, zählen einmal und nicht als geändert. Eine Datei mit mehr als 2.000 Urlaubsabschnitten wird abgelehnt, wie eine Plandatei. Der Export hat keine solche Grenze.
