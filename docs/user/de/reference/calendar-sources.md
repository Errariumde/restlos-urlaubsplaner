<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Kalenderquellen

Der Dialog {ui:sources.title} zeigt die Kalenderquellen des Plans auf dem Bildschirm und ändert sie Zeile für Zeile. {ui:toolbar.planSources} im Menü {ui:toolbar.plan} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} öffnet ihn. Das tut auch die Schaltfläche am Ende der Legende, {ui:legend.editSources} oder {ui:legend.addSource}. Der Dialog hat vier Seiten: die Liste, den iCal-Import, Urlaub aus einem anderen Plan und den Export einer Quelle. Jede Aktion ist ein Schritt im Verlauf des Plans zum Rückgängigmachen. Aufeinanderfolgende Umbenennungen einer Quelle sind ein Schritt, ebenso aufeinanderfolgende Farbwechsel.

Jeder Aufruf beginnt von vorn: Keine Zeile ist offen, und keine Ablehnung erscheint. Eine Zeile unter dem Titel meldet das Ergebnis jeder Aktion, am Ende mit den übrigen Tagen. Ein Farbwechsel meldet nichts. Schließt sich der Dialog, zeigt die Hinweiszeile das letzte Ergebnis. Bei einem neuen Plan vor seiner ersten Urlaubsänderung behält die Hinweiszeile stattdessen ihren Text.

War im Dialog [Neuer Plan](new-plan#period) das Kästchen {ui:new.sources.after} angekreuzt, öffnet sich der Dialog nach dem Anlegen mit dem neuen Plan. Ein Absatz sagt dann, dass der Plan noch nicht gespeichert ist. Nach einem Plan aus einem Regelwerk mit Quellen sagt er auch, wie viele Quellen aus dem Regelwerk kommen.

Das Aktualisieren aus einem Regelwerk kann die Art und die Einträge einer Quelle ändern. Ihren Namen, ihre Farbe und ihre Sichtbarkeit behält sie ([Regeln aus einem Regelwerk aktualisieren](rule-sets#update)).

Mit einem Regelwerk auf dem Bildschirm öffnet {ui:toolbar.planSources} im Menü {ui:toolbar.ruleSet} den Dialog für die Quellen des Regelwerks ([Ein Regelwerk bearbeiten](rule-sets#edit)). Er hat kein {ui:sources.other.add} und keine Bedeutung „Freizeit nötig“, denn ein Regelwerk enthält keinen eigenen Urlaub einer Person. Die Monate zum Lesen richten sich nach dem Vorschaujahr. Die Hinweise zu den Bedeutungen sprechen vom Betrieb und vom Kontingent, nicht von der Person, die plant.

## Die Liste {#list}

Zuerst kommen die Schaltflächen für eine neue Quelle:

- **{ui:sources.ics.add}:** öffnet die Dateiauswahl für eine iCal-Datei (`.ics`), siehe [iCal-Import](#ics).
- **Weitere Quelle aus derselben Datei:** Nach dem Hinzufügen aus einer iCal-Datei zeigt eine Schaltfläche die Importseite für diese Datei noch einmal. Sie liest die Datei nicht neu, außer die Halbtagszeiten haben sich seitdem geändert. Die Schaltfläche erscheint, solange die Datei Gruppen hat, die kein Hinzufügen in diesem Aufruf übernommen hat. Jeder Aufruf des Dialogs beendet sie. Das tut auch jedes neue Lesen einer Datei, auch derselben und auch eines, das abgelehnt wird. Eine Datei, die vor dem Lesen abgelehnt wird, behält die Schaltfläche. Das gilt für eine Datei über 5 MB und für eine, die der Browser nicht lesen kann. Auch ein Lesen ohne Antwort behält sie.
- **{ui:sources.other.add}:** öffnet die Dateiauswahl für eine Plandatei (`.urlaub.json`) oder eine Kalenderdatei, siehe [Urlaub aus anderem Plan](#other). Ein Hinweis unter den Schaltflächen sagt, wofür sie da ist.

Solange eine gewählte Datei gelesen wird, tun diese Schaltflächen nichts. Ein Plan hat höchstens 50 Kalenderquellen. Bei 50 sind die Schaltflächen gesperrt, und eine Zeile darunter sagt das.

Ohne Quellen sagt ein Absatz an Stelle der Zeilen, dass der Plan noch keine Kalenderquellen hat. Sonst enthält {ui:sources.list} eine Zeile je Quelle, in der Reihenfolge der Quellen des Plans:

- **Linie:** in der Farbe und Linienart der Quelle, wie die Legende sie zeichnet.
- **Kästchen:** nach der Quelle benannt und angekreuzt, solange die Quelle im Kalender erscheint. Eine zweite Zeile nennt die Art der Quelle. Bei jeder Art außer der, die die Tage nur zeigt, folgt ein Hinweis: Eine ausgeblendete Quelle zählt weiter, und ihr Soll, ihre Kosten und Probleme bleiben.
- **{ui:sources.edit}:** öffnet den Bereich der Zeile und schließt den jeder anderen Zeile. Es ist immer nur eine Zeile offen.

Der Bereich der offenen Zeile enthält:

- **{ui:sources.name}:** Enter oder das Verlassen des Felds benennt die Quelle um, wenn der Text vom Namen abweicht. Enter zählt nicht, solange eine Eingabemethode einen Text zusammensetzt. Der neue Name ist reiner Text, er ersetzt also den Namen in allen Sprachen. Escape in einem geänderten Feld oder einem mit Fehler stellt den Namen wieder her. Ein leerer oder zu langer Name zeigt einen Fehler, und die Quelle behält ihren Namen.
- **{ui:sources.color}:** acht Farben. Hatte eine Quelle beim Öffnen des Dialogs eine eigene Farbe, erhält sie dafür eine neunte Wahl. Diese bleibt bis zum Schließen des Dialogs.
- **{ui:sources.up} und {ui:sources.down}:** verschieben die Quelle um einen Platz. Die Reihenfolge bestimmt, welche Quelle in einem Tag oben liegt, und ihre Linienart.
- **{ui:sources.export}:** zeigt die Seite für den [Export](#export) der Quelle. Eine Quelle mit Urlaub aus einem anderen Plan hat keinen, denn die Datei des anderen Plans enthält diesen Urlaub.
- **{ui:sources.remove}:** fragt zuerst nach. {ui:sources.remove} in der Rückfrage entfernt die Quelle, und Rückgängig im Plan holt sie zurück. {ui:dialog.cancel} und Escape behalten sie.

{ui:dialog.close} schließt den Dialog. Escape schließt ihn auch, außer in der Rückfrage und in einem Namensfeld, das geändert ist oder einen Fehler hat. Der Fokus geht dann zurück an das Element, das den Dialog geöffnet hat. Schließt der Browser den Dialog bei wiederholtem Escape selbst, auch auf einer anderen Seite oder in der Rückfrage, schließt der Dialog wie mit {ui:dialog.close}. Dann wird nichts hinzugefügt, und das nächste Öffnen zeigt die Liste.

## iCal-Import {#ics}

{ui:sources.ics.add} liest die gewählte Datei für die Monate, die der Planzeitraum mit 60 Tagen auf jeder Seite berührt. Das Lesen nutzt die Zeitzone und die Halbtagszeiten des Geräts. Dauert das Lesen länger als eine halbe Sekunde, meldet die Zeile unter dem Titel das Lesen der Datei. Manche Dateien werden abgelehnt ([Abgelehnte Dateien](#refusals)). Jedes andere Lesen öffnet die Importseite.

Die Seite enthält in dieser Reihenfolge:

- **Überschrift:** nennt die Datei.
- **Gleicher Name:** Trägt eine Quelle den Anfangsnamen der Seite, sagt ein Hinweis: Sie enthält vielleicht schon Termine aus dieser Datei.
- **Urlaubsexport:** Ist die Datei eine Kalenderdatei von restlos, nennt ein Hinweis {ui:sources.other.add}. Die Datei wird wie jeder Kalender gelesen, und nichts ist für sie gewählt.
- **{ui:sources.ics.type}:** Anfangs ist nichts gewählt. Jede Wahl hat einen Hinweis. Die Wahlen sind:
  - eine, die die Tage nur im Kalender zeigt und nichts zählt;
  - Tage mit nötiger Freizeit: Die App zeigt, wo dafür noch Urlaub fehlt;
  - arbeitsfreie Tage wie ein Feiertag: Sie senken das Soll, und Urlaub kostet dort nichts. Ihr Hinweis nennt als Beispiel einen Feiertag, den die App nicht kennt ([Feiertage und Tagesregeln](day-rules#outdated));
  - eine bezahlte Betriebsruhe: Der Arbeitgeber schließt, und die Tage brauchen keinen Urlaub;
  - Pflichturlaub: Der Arbeitgeber legt Urlaub auf diese Tage, und er wird vom Kontingent abgezogen.

  Ist Pflichturlaub in einem Plan gewählt, dessen kleinste Urlaubseinheit keinen halben Tag teilt, sagt eine Zeile: Pflichturlaub zählt hier immer als ganzer Tag.
- **{ui:sources.ics.halves}:** vier Uhrzeiten für Vormittag und Nachmittag. Sie erscheinen, solange die Datei Termine mit Uhrzeit hat und die Art halbe Tage kennt. Das sind arbeitsfreie Tage wie ein Feiertag, nötige Freizeit und Pflichturlaub in einem Plan mit halben Tagen. Nach diesen Zeiten werden Termine mit Uhrzeit als ganzer oder halber Tag vorgeschlagen. Gültige Zeiten speichert das Gerät, ohne Speicher gelten sie bis zum Neuladen der Seite. Es sind dieselben Zeiten wie unter {ui:settings.title} ([Einstellungen](settings)). Weicht ein Feld von 08:00–12:00 und 12:30–16:30 ab, setzt {ui:sources.ics.defaultTimes} diese Zeiten.
- **Gruppen:** ein Kästchen je Name eines Termins, mit der Zahl der Termine, ob sie sich wiederholen, und dem ersten und letzten Tag. Termine ohne Namen bilden die Gruppe {ui:sources.ics.untitled}. Ganztägige Termine beginnen angekreuzt, Termine mit Uhrzeit nicht. Gibt es beide Sorten, sind es zwei Listen. Jede Liste beginnt mit {ui:sources.ics.all} und {ui:sources.ics.none}, die ihre Gruppen an- oder abkreuzen.
- **{ui:sources.ics.extent}:** Bei denselben Arten wie bei den Halbtagszeiten hat jede angekreuzte Gruppe eine Auswahl mit ganzem Tag, halbem Tag vormittags und halbem Tag nachmittags. Sie beginnt mit dem Vorschlag der Gruppe, sonst mit einem ganzen Tag. Tragen alle Termine einer Gruppe ihren Anteil wie im Export einer Quelle, hat sie zuerst eine Wahl mehr: wie exportiert. Die Auswahl beginnt damit, und jeder Termin behält dann seinen Anteil und seine Tageshälfte.
- **{ui:sources.ics.months}:** erscheint, sobald die Seite eine Gruppe mit Wiederholungen als einzelne Daten für die Monate zeigte, oder Termine außerhalb der Monate. Es erscheint auch nach einem abgelehnten neuen Lesen, auch einem nach einer Änderung der Zeitzone oder der Uhrzeiten. Danach bleibt es, solange die Seite zu sehen ist. Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus.
- **{ui:sources.ics.zone}:** erscheint, sobald die Seite eine Gruppe mit Uhrzeit zeigte. Termine mit Uhrzeit liegen an dem Tag, auf den sie in dieser Zeitzone fallen. Sie beginnt mit der Zeitzone des Geräts und wird nie gespeichert.
- **{ui:sources.name}:** beginnt mit dem Namen des Kalenders, sonst mit dem Dateinamen ohne `.ics`. Enter darin wirkt wie {ui:sources.ics.submit}, außer solange eine Eingabemethode einen Text zusammensetzt.
- **{ui:sources.color}:** beginnt mit der ersten Farbe, die keine Quelle nutzt, sonst mit der Farbe des Platzes der neuen Quelle.
- **{ui:sources.ics.skipped}:** eine Zeile je Grund, aus dem Termine wegfielen: Aufgaben, Notizen, Termine ohne Datum, abgesagte Termine, Termine, die die App nicht lesen kann, Termine vor 1583 oder nach 9999 und Termine, die länger als ein Jahr dauern. Termine außerhalb der Monate stehen dort nicht.

Eine Änderung der Monate liest die Datei neu, solange der erste Monat nicht nach dem letzten liegt. Das tut auch eine Änderung der Zeitzone, und eine der Uhrzeiten, sobald alle vier gültig sind. Die Gruppen ändern sich dann auf der Seite, und die Zeile unter dem Titel sagt, was sich geändert hat. Ein abgelehntes neues Lesen behält die Gruppen des letzten erfolgreichen Lesens, und die Monate zeigen den Fehler: Die Datei hat für sie zu viele Termine. Bis ein neues Lesen gelingt, setzt {ui:sources.ics.submit} den Fokus auf die Monate und fügt nichts hinzu.

{ui:sources.ics.submit} prüft in dieser Reihenfolge: Monate ohne Fehler, überhaupt eine Gruppe, eine Art, eine angekreuzte Gruppe und einen Namen. Das erste, was fehlt, zeigt seinen Fehler und erhält den Fokus. Dann werden die angekreuzten Gruppen zu einer neuen Quelle, in einem Schritt zum Rückgängigmachen. Der Plan speichert die Quelle mit den Einträgen der gewählten Gruppen, nicht die Datei. Die Liste erscheint wieder, mit dem Fokus auf der neuen Zeile. Bei nötiger Freizeit zählt die Zeile unter dem Titel auch die Tage, die noch Freizeit brauchen.

Der Plan kann das Hinzufügen trotzdem ablehnen. Die Seite bleibt dann und zeigt den Grund, etwa mehr als 2.000 Einträge, mehr als 50 Kalenderquellen oder zu viele Tage in den Kalenderquellen für diesen Zeitraum.

{ui:dialog.cancel} und Escape gehen ohne Rückfrage zurück zur Liste, außer wenn der Browser den Dialog bei wiederholtem Escape selbst schließt ([Die Liste](#list)).

Nach dem Hinzufügen zeigt die Schaltfläche für eine weitere Quelle aus derselben Datei die Seite noch einmal mit demselben Lesen. Von einem Hinzufügen übernommene Gruppen beginnen nicht angekreuzt und nennen die Quelle, die sie enthält. Der Hinweis zum gleichen Namen erscheint nicht. Der Name folgt der gewählten Art, bis im Feld getippt wird.

## Urlaub aus anderem Plan {#other}

{ui:sources.other.add} liest eine Plandatei oder eine Kalenderdatei. Eine Kalenderdatei von restlos zeigt dieselbe Seite wie eine Plandatei. Manche Dateien werden abgelehnt ([Abgelehnte Dateien](#refusals)).

Die Seite ist für eigenen Urlaub, den ein anderer Plan schon zählt, etwa der Plan des Vorjahres. Diese Tage kosten hier nichts.

Die Seite enthält in dieser Reihenfolge:

- **Überschrift:** nennt die Datei.
- **Zweck:** ein Absatz dazu, wofür die Seite da ist.
- **Tage:** wie viele Tage im Zeitraum dieses Plans Urlaub des anderen Plans enthalten.
- **{ui:sources.name}:** beginnt mit einem Namen aus dem Zeitraum des anderen Plans.
- **{ui:sources.color}:** wie auf der Seite [iCal-Import](#ics).
- **Hinweise:** eine ältere Datei als die von einer Quelle des Plans gezeigte; eine Datei mit dem eigenen Urlaub dieses Plans auf einem älteren Stand; bei einer Kalenderdatei die von einem Kalender veränderten Termine. Diese Termine fehlen.

Zeigt eine Quelle des Plans den gelesenen Plan schon, hat die Seite keinen Zweck, keinen Namen und keine Farbe. Eine Zeile nennt diese Quelle. {ui:sources.other.replace} übernimmt den Urlaub aus dieser Datei in sie, und die Quelle behält Namen, Farbe und Platz.

{ui:sources.ics.submit} prüft den Namen wie auf der Seite zum iCal-Import. {ui:sources.ics.submit} und {ui:sources.other.replace} sind je ein Schritt zum Rückgängigmachen. Die Liste erscheint dann wieder, mit dem Fokus auf der Zeile, und die Zeile unter dem Titel meldet das Ergebnis. Der Plan kann trotzdem ablehnen: Die Seite bleibt dann und zeigt den Grund, etwa mehr als 50 Kalenderquellen oder zu viele Tage in den Kalenderquellen für diesen Zeitraum.

{ui:dialog.cancel} und Escape gehen ohne Rückfrage zurück zur Liste, außer wenn der Browser den Dialog bei wiederholtem Escape selbst schließt ([Die Liste](#list)).

## Export als .ics {#export}

{ui:sources.export} im Bereich einer Zeile zeigt die Exportseite für diese Quelle. Sie lädt die Termine der Quelle als Kalenderdatei herunter. Was über Kalender-Apps beim Import bekannt ist, steht unter [Kalender-Apps](calendar-apps#apps).

- **{ui:sources.ics.months}:** immer gezeigt und mit dem Planzeitraum vorbelegt. Wiederholungen, die ein Kalender nicht ausdrücken kann, und halbe Tage werden zu einzelnen Terminen für diese Monate. Ein letzter Monat vor dem ersten zeigt einen Fehler. Das tun auch mehr Termine, als ein Import wieder als Quelle hinzufügen könnte, mehr als 2.000 Einträge.
- **{ui:sources.ics.halves}:** solange ein Termin eine Uhrzeit hat. Die Felder beginnen mit den Zeiten des Geräts, und gültige Zeiten werden zu den Zeiten des Geräts. Bei einer ungültigen Uhrzeit gelten die letzten gültigen Zeiten.
- **{ui:sources.ics.zone}:** solange ein Termin eine Uhrzeit hat. Sie beginnt mit der Zeitzone des Geräts und wird nie gespeichert.
- **Vorschau:** eine Zeile mit der Zahl der Termine, die ihre Namen tragen.
- **Weggelassen:** die Zahl der Einträge der Quelle ohne Termin in diesen Monaten.
- **Hinweise:** die des Dialogs {ui:ics.title} ([Kalenderdatei](calendar-file)). Einer davon gilt für einen nie gespeicherten Plan oder das Beispiel: Das erste Speichern gibt den Terminen andere Kennungen.

{ui:ics.export} lädt die Datei herunter, benannt nach der Quelle, mit `.ics`. Bei einem Fehler geht der Fokus auf sein Feld, ohne Termin auf die Vorschau. Dann wird nichts heruntergeladen. Nach dem Herunterladen nennt die Zeile unter dem Titel die Datei, und die Seite bleibt.

{ui:dialog.back} und Escape gehen zurück zur Liste, außer wenn der Browser den Dialog bei wiederholtem Escape selbst schließt ([Die Liste](#list)).

## Abgelehnte Dateien {#refusals}

Eine abgelehnte Datei erscheint als Meldung oben in der Liste, mit dem Fokus darauf. Sie bleibt bis zum nächsten Aufruf, zur nächsten Ablehnung oder zum nächsten Seitenwechsel.

{ui:sources.ics.add} lehnt ab:

- eine Datei über 5 MB, bevor sie gelesen wird;
- eine Datei, die der Browser nicht lesen kann;
- eine Datei, die keine iCal-Datei ist. Bei einer Datei, deren Name auf `.urlaub.json` endet, nennt die Meldung {ui:sources.other.add};
- eine Datei mit zu vielen Terminen für den Import;
- eine Datei ohne Termine, die die App übernehmen kann. Die Meldung listet, was wegfiel.

Eine Datei, deren Termine alle außerhalb der Monate liegen, wird nicht abgelehnt: Ihre Seite öffnet sich, und dort lassen sich die Monate erweitern.

{ui:sources.other.add} lehnt ab:

- den Plan auf dem Bildschirm selbst;
- ein Regelwerk;
- einen Plan mit mehr als 2.000 Urlaubsabschnitten, zu viele für eine Kalenderquelle;
- einen Kalender, den restlos nicht geschrieben hat. Die Schaltfläche {ui:sources.other.addAsIcs} nach der Meldung liest dieselbe Datei wie {ui:sources.ics.add}, ohne sie noch einmal zu wählen. Auch dieses Lesen kann abgelehnt werden;
- eine Kalenderdatei von restlos, deren Angaben zu ihrem Plan fehlen oder beschädigt sind;
- einen Text, der wie ein Kalender beginnt, sich aber nicht lesen lässt;
- einen Kalender über den Grenzen des iCal-Imports;
- eine Datei über 10 MB und eine Datei, die der Browser nicht lesen kann.
