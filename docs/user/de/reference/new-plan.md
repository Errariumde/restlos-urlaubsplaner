<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Neuer Plan

Der Dialog {ui:new.title} legt einen Plan aus wenigen Angaben an. Der neue Plan ist danach auf dem Bildschirm und noch nicht gespeichert. Solange der Dialog offen ist, warten die [Tastenkürzel](keyboard-shortcuts) des Hauptbildschirms.

## Wege zum Plan {#ways}

Der Dialog öffnet sich auf der Seite {ui:new.ways.question}. Ihre Wege wirken sofort:

- **{ui:new.ways.next}:** legt aus dem Plan auf dem Bildschirm den Plan für den nächsten Zeitraum an ([Nächster Zeitraum](#next-period)). Der Weg erscheint nur, solange ein anderer Plan als das Beispiel auf dem Bildschirm ist, nie bei einem Regelwerk auf dem Bildschirm.
- **{ui:new.ways.empty}:** führt durch drei Schritte: den Arbeitsort, die Arbeitszeit sowie den Zeitraum mit dem Kontingent.
- **{ui:new.ways.bundled}:** zeigt die Regelwerke, die restlos mitbringt ([Regelwerke von restlos](#bundled)).
- **{ui:new.ways.ruleSet}:** öffnet die Dateiauswahl für ein Regelwerk, eine Datei `.regeln.json` ([Aus einem Regelwerk](#rule-set)).

Die Sprachauswahl oben auf dieser Seite und im ersten Schritt von {ui:new.ways.empty} wechselt die Sprache sofort. Die Angaben bleiben.

Hat der Plan auf dem Bildschirm ungespeicherte Änderungen, steht über den Wegen ein Hinweis darauf. Seine Schaltfläche {ui:new.unsaved.save} speichert diesen Plan.

{ui:dialog.cancel} und Escape schließen den Dialog, und der Plan auf dem Bildschirm bleibt, wie er war. Sobald die Schritte erschienen sind, behalten beide deren Angaben für den nächsten Aufruf von {ui:new.title} im Speicher, bis die Seite geschlossen wird. Das Anlegen eines Plans löscht sie. Sie werden nie im Speicher des Browsers abgelegt.

## Arbeitsort {#place}

Die Überschrift jedes Schritts nennt seine Nummer und seine Frage. {ui:new.back} zeigt den Schritt davor, im ersten Schritt die Wege. {ui:new.next} prüft die Angaben bis hierher. Ein Fehler erscheint unter seinem Feld, und das Feld erhält den Fokus. Enter schickt den Schritt ab, als {ui:new.next} oder im letzten Schritt als {ui:new.create}.

Der Schritt {ui:new.place.question} hat diese Felder:

- **{ui:new.place.country}:** beginnt mit dem ersten Land. Ein anderes Land beginnt mit seiner eigenen Arbeitswoche.
- **{ui:new.place.state}:** hat keine Vorgabe und muss gewählt werden.
- **Örtliche Feiertage:** die örtlichen Feiertage des gewählten Bundeslands, jeder mit einem Kästchen und seiner Erklärung. Jeder verlinkt seine Quellen, die sich in einem neuen Tab öffnen. Der Plan erhält die angekreuzten örtlichen Feiertage.

## Arbeitszeit {#working-time}

Der Schritt {ui:new.workingTime.question} hat diese Felder:

- **{ui:new.workingTime.week}:** eine Zeile je Wochentag, Montag bis Sonntag, mit {ui:new.workingTime.free}, {ui:new.workingTime.half} und {ui:new.workingTime.full}. Die Zeilen beginnen mit der üblichen Arbeitswoche des Landes. Hat ein Wochentag dort einen anderen Wert, erhält er diesen Wert als vierte Wahl.
- **{ui:new.workingTime.eves}:** anfangs aus. Ist das Kästchen an, beträgt das Soll am 24. und 31. Dezember höchstens einen halben Tag. Die freie Hälfte liegt am Ende des Tages.
- **{ui:new.workingTime.minUnit}:** {ui:new.workingTime.halfDays} oder {ui:new.workingTime.wholeDays}. Mit halben Tagen kann Urlaub auch einen halben Tag dauern. Anfangs ist {ui:new.workingTime.halfDays} gewählt.

Wie sich eine Teilzeitwoche einrichten lässt, zeigt [Teilzeit einrichten](part-time).

## Zeitraum und Kontingent {#period}

Der Schritt {ui:new.periodAndAllowance.question} hat diese Felder:

- **{ui:new.period.legend}:** {ui:new.period.calendarYear}, {ui:new.period.yearAndJanuary} oder {ui:new.period.custom}. Jede Wahl zeigt die Monate, die sie ergibt. Die ersten beiden brauchen ein Jahr. Ab Oktober steht es anfangs auf dem nächsten Jahr. Ein eigener Zeitraum reicht von einem ersten bis zu einem letzten Monat, höchstens 36 Monate.
- **{ui:new.allowance.label}:** die Urlaubstage für den Zeitraum, von 0 bis 400, mit höchstens zwei Nachkommastellen. Das Feld ist anfangs leer.
- **{ui:new.summary.title}:** die Angaben aller Schritte.
- **{ui:new.sources.after}:** anfangs nicht angekreuzt. Ist das Kästchen angekreuzt, öffnet sich nach dem Anlegen der Dialog {ui:sources.title} für den neuen Plan ([Kalenderquellen](calendar-sources)). Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (`.ics`).

{ui:new.create} prüft alle Schritte und legt den Plan an. Scheitert das, nennt eine Meldung den Grund, und die Angaben bleiben.

## Aus einem Regelwerk {#rule-set}

Ein Regelwerk ist eine Datei mit den Regeln eines Arbeitgebers oder eines Tarifvertrags, ohne Plan. Ein gewähltes Regelwerk geht durch den Dialog zum Öffnen, der daraus einen Plan anbietet ([Eine Datei öffnen](files#open)). Eine abgebrochene Dateiauswahl öffnet wieder die Wege.

- **Was der Plan übernimmt:** das Land des Regelwerks und, wenn es eins hat, sein Bundesland mit den örtlichen Feiertagen. Dazu seine Tagesregeln, Kalenderquellen, Vorlagen und sein Farbschema sowie seine kleinste Urlaubseinheit.
- **Die Schritte:** Sie fragen nur nach dem Rest. Mit Bundesland sind das die Arbeitszeit sowie der Zeitraum mit dem Kontingent. Ohne Bundesland kommt zuerst der Arbeitsort, mit festem Land.
- **Die Zeile zur Quelle:** Die Zeile über den Schritten nennt das Regelwerk.
- **Arbeitszeit:** Jeder Wochentag beginnt mit der Arbeitswoche des Regelwerks. Ändert das Regelwerk die Arbeitswoche innerhalb des Zeitraums, nennt eine Zeile über der Woche den Tag. Ein geänderter Wochentag lässt die Woche dieses Schritts für den ganzen Zeitraum gelten. Das Kästchen für den 24. und 31. Dezember fehlt. Die kleinste Urlaubseinheit wird angezeigt, nicht abgefragt.
- **Zusammenfassung:** Ein Vermerk unter einem Wert sagt, dass er aus dem Regelwerk kommt oder dass eine eigene Woche die des Regelwerks ersetzt.

{ui:new.back} im ersten Schritt führt zurück zu den Wegen. {ui:dialog.cancel} und Escape schließen den Dialog. In beiden Fällen bleiben die Angaben zum Regelwerk nicht erhalten.

Der Plan vermerkt das Regelwerk. {ui:toolbar.updateRules} übernimmt die Änderungen einer späteren Datei des Regelwerks in den Plan ([Regeln aus einem Regelwerk aktualisieren](rule-sets#update)).

## Regelwerke von restlos {#bundled}

Die Seite {ui:new.bundled.question} zeigt die Regelwerke, die restlos mitbringt. Sie enthalten die Regeln einiger Tarifverträge und Branchen, etwa des öffentlichen Diensts, der Banken und des Baugewerbes.

- **Die Liste:** Jedes Regelwerk zeigt, wann es zuletzt geprüft wurde. Legt es ein Bundesland fest, nennt es auch dieses. Anfangs ist kein Regelwerk gewählt.
- **Das gewählte Regelwerk:** Unter der Liste erscheint sein Name als Überschrift. Darunter sagt eine Zeile, ob das Regelwerk das Bundesland festlegt. Es folgen seine Beschreibung und seine Grundlagen. Die Grundlagen nennen jede Quelle mit Fassung und dem Tag der letzten Prüfung. Jede Grundlage verlinkt ihre Quelle, die sich in einem neuen Tab öffnet. Eine Wahl mit der Maus oder per Fingertipp rollt den Namen ins Bild.
- **Die Warnung:** Über der Liste bittet eine Zeile, das Regelwerk am geltenden Arbeitsvertrag und Tarifvertrag zu prüfen. Es gibt keine Gewähr, dass ein Regelwerk von restlos stimmt, vollständig oder aktuell ist. Die Zusammenfassung wiederholt die Warnung mit dem Datum der letzten Prüfung.
- **{ui:new.next}:** öffnet das gewählte Regelwerk. Ohne Wahl bittet ein Fehler um eine.

Ein Plan übernimmt genau ein Regelwerk und vermerkt es. Nach der Liste folgen die Schritte eines Regelwerks ([Aus einem Regelwerk](#rule-set)). {ui:new.back} im ersten dieser Schritte führt zurück zur Liste, und die Wahl bleibt.

Ein Tarifvertrag, den die Liste nicht anbietet, geht über {ui:new.ways.empty}. Oder er geht über {ui:new.ways.ruleSet} mit einer Regelwerk-Datei des Arbeitgebers.

## Nächster Zeitraum {#next-period}

Die Seite {ui:new.nextPeriod.question} legt aus dem Plan auf dem Bildschirm einen Plan für den nächsten Zeitraum an. Der neue Plan übernimmt den Vertrag, die Kalenderquellen, die Vorlagen und das Farbschema des Plans. Er beginnt ohne Urlaub, ohne manuelle Änderungen und ohne Notizen. Der Plan auf dem Bildschirm bleibt, wie er ist.

- **{ui:new.period.legend}:** die Wahl aus dem Schritt [Zeitraum und Kontingent](#period). Sie beginnt mit dem Zeitraum des Plans ein Jahr später, von derselben Art.
- **{ui:new.allowance.label}:** anfangs leer. Sein Hinweis nennt das Kontingent des Plans und was davon übrig ist. Ist der Plan überzogen, nennt der Hinweis stattdessen, wie viele Tage zu viel verplant sind.
- **{ui:new.nextPeriod.include}:** angekreuzt, wenn der neue Zeitraum einen Monat mit dem des Plans teilt. Der neue Plan zeigt den Urlaub des Plans dann als Kalenderquelle. Ohne gemeinsamen Monat ist das Kästchen nicht angekreuzt und gesperrt.
- **{ui:new.sources.after}:** wie im Schritt [Zeitraum und Kontingent](#period). Eine Kalenderquelle aus einer iCal-Datei enthält nur die Termine der Monate, die beim Import gelesen wurden. Regelmäßige Wiederholungen gehen weiter.

Kann der Urlaub des Plans im neuen Plan nicht erscheinen, nennt eine Warnung den Grund. {ui:new.nextPeriod.createWithout} legt den Plan dann ohne ihn an. Eine Änderung auf der Seite nimmt die Warnung weg.
