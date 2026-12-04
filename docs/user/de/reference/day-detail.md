<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Tagesdetail

Das Tagesdetail zeigt alles über einen Tag und setzt seinen eigenen Urlaub in Teilen der [kleinsten Urlaubseinheit](plan-settings#working-time) des Plans. Es öffnet sich für einen Tag im Planzeitraum:

- mit der Maus: ein Rechtsklick, unter macOS auch Ctrl+Klick;
- auf einem Touchscreen: ein langes Drücken;
- mit der Tastatur: Enter oder die Kontextmenütaste auf dem markierten Tag ([Kalender](keyboard-shortcuts#calendar));
- aus der Zeile eines Problems in der Kontingentanzeige ([Probleme](calendar#problems)).

Es ist immer nur ein Tagesdetail offen. Das Öffnen für einen anderen Tag ersetzt es. Beim Darüberfahren öffnet es sich nicht. Ein Wechsel der [Ansicht](calendar#views) schließt es.

## Popup und Leiste

Das Tagesdetail ist eine Leiste am unteren Rand des Fensters, wenn eine dieser Bedingungen zutrifft, und sonst ein Popup neben dem Tag:

- Der Kalenderbereich ist schmaler als 32,5rem.
- Der Hauptzeiger ist grob, wie bei einem Touchscreen.
- Eine Berührung hat es geöffnet.

**Popup:** Sein Inhalt ist 20rem breit, in einem schmalen Fenster schmaler. Der Kalender bleibt bedienbar: Ein Klick außerhalb schließt das Tagesdetail und wirkt trotzdem auf das, was er trifft. Ein Klick auf einen Tag oder eine Wochennummer wirkt also auf diesen Tag oder diese Woche. Escape schließt das Tagesdetail. War der Fokus im Tagesdetail oder nirgends, geht er zurück auf den Tag. Die Hinweiszeile meldet das Ergebnis jeder Änderung.

**Leiste:** Sie dunkelt die Seite dahinter ab. Escape, {ui:dialog.close} und ein Druck, der auf der Abdunklung beginnt und endet, schließen sie, und der Fokus geht zurück auf den Tag. Die Leiste hat eine eigene Zeile für das Ergebnis jeder Änderung.

## Was das Tagesdetail zeigt

Von oben nach unten:

1. **Das Datum** als Überschrift.
2. **{ui:detail.required.label}:** das Soll des Tages, darunter ein Balken aus seiner Arbeit und seiner freien Zeit ([Soll](#required)).
3. **{ui:detail.leave.label}:** der Anteil des Tages, den Urlaub jeder Art abdeckt: eigener Urlaub, Pflichturlaub und Urlaub aus anderen Plänen. Bei einem Urlaubsbalken mit mehr als einem Teil und mindestens einem Schalter enthält die Zeile das Kästchen {ui:detail.fullDay}. Der [Urlaubsbalken](#leave-bar) liegt darunter.
4. **{ui:detail.cost.label}:** die Kosten des Tages. Dann **{ui:detail.remaining.label}:** die Arbeit, die kein Urlaub abdeckt.
5. **{ui:detail.sources}:** ein Eintrag für jede [Kalenderquelle](calendar-sources) mit einem Termin an dem Tag. Ein Eintrag nennt die Quelle, dann die Namen ihrer Termine an dem Tag. Unter dem Namen markiert ein schmaler Balken, wo die Termine im Tag liegen, in der Farbe und Linienart der Quelle.
6. **{ui:detail.reasons}:** was das Soll bestimmt hat, dann der Pflichturlaub und der Urlaub aus anderen Plänen ([Gründe](#reasons)).
7. **{ui:detail.problems}:** ein Satz für jedes Problem des Tages, in der Farbe für Überziehung. Der Satz zu Pflichturlaub auf Zeit ohne Arbeit nennt seine Tagesregeln und Kalenderquellen. Die Liste erscheint nur an einem Tag mit einem Problem.

Eine Wertzeile mit dem Betrag 0 zeigt {ui:detail.zero}. Screenreader hören stattdessen Wörter, etwa {ui:detail.leave.none} oder {ui:detail.cost.none}.

Ein Tag ohne Urlaub jeder Art und ohne Soll hat keinen Urlaubsteil und keine Zeilen für die Kosten und die Restarbeitszeit. Er sagt stattdessen {ui:detail.notNeeded}. Ein Tag mit Urlaub behält seinen Urlaubsteil, in dem sich sein eigener Urlaub entfernen lässt.

Beträge sind Anteile eines Tages. Ein Tag hat 480 Einheiten, und jeder Betrag ist eine ganze Zahl davon. Ein Betrag erscheint als ganze Tage, dann als gekürzter Bruch, etwa 12¾ oder 3/32.

## Soll {#required}

Die Zeile {ui:detail.required.label} zeigt das Soll des Tages. Screenreader hören nach dem Betrag, wo die Arbeit liegt: vormittags oder nachmittags an einem Tag mit ½ Arbeit, am Anfang oder am Ende des Tages bei einem anderen Anteil. Ohne Arbeit oder mit einem ganzen Tag Arbeit hören sie nichts weiter.

Unter der Zeile zeigt ein Balken über die ganze Breite den Block der Arbeit und daneben die freie Zeit. Jeder Block ist so breit wie sein Anteil am Tag. Der Block der Arbeit sagt {ui:detail.work}, die freie Zeit {ui:detail.off}. Die Blöcke haben die Farben und Muster des Hintergrunds des Tages im Kalender. Screenreader lesen den Balken nicht.

Das Soll entsteht aus Ebenen. Es ist der niedrigste Wert von diesen:

- der Wert der Arbeitswoche für den Wochentag;
- 0 an einem Feiertag und in einer bezahlten Betriebsruhe;
- der Anteil einer Kalenderquelle der Art, die einen Tag arbeitsfrei wie einen Feiertag macht;
- der Wert jeder Tagesregel, die das Soll auf höchstens einen Wert senkt.

Eine Tagesregel, die das Soll auf genau einen Wert setzt, kommt nach diesen Ebenen. Geben mehrere solche Regeln verschiedene Werte, gilt der niedrigere, und der Tag hat ein Problem. Eine Änderung von Hand an dem einzelnen Datum kommt zuletzt. Pflichturlaub, Urlaub aus anderen Plänen, nötige Freizeit und Kalenderquellen, die ihre Tage nur anzeigen, ändern das Soll nicht. Warum der niedrigste Wert entscheidet, erklärt [Wie restlos Urlaub zählt](counting). Woher Feiertage und Tagesregeln kommen, steht in [Feiertage und Tagesregeln](day-rules).

Die Arbeit liegt in einem Block. An einem Tag mit weniger als einem ganzen Tag Arbeit liegt die freie Zeit am Ende, außer die Ebene, die das Soll bestimmt, legt sie an den Anfang. An einem Teilzeit-Wochentag der Arbeitswoche liegt die Arbeit am Anfang des Tages.

## Kosten und Restarbeitszeit

- **{ui:detail.cost.label}:** die Überschneidung von eigenem Urlaub und Pflichturlaub mit der Arbeitszeit des Tages. Eigener Urlaub und Pflichturlaub auf derselben Zeit zählen einmal. Pflichturlaub kostet nichts, wo Urlaub aus einem anderen Plan liegt. Urlaub aus einem anderen Plan kostet in diesem Plan nichts.
- **{ui:detail.remaining.label}:** die Arbeit, die kein Urlaub abdeckt, weder eigener noch Pflichturlaub noch Urlaub aus einem anderen Plan.

An einem Tag mit ½ Arbeit am Vormittag kostet ein ganzer Tag Urlaub ½. Ein halber Tag Urlaub am Vormittag kostet ½, ein halber Tag am Nachmittag kostet nichts. Warum die Kosten die Überschneidung mit der Arbeitszeit sind, erklärt [Wie restlos Urlaub zählt](counting).

## Änderungen

- **{ui:detail.fullDay}:** erscheint bei einem Urlaubsbalken mit mehr als einem Teil und mindestens einem Schalter. Es ist angekreuzt, wenn Urlaub auf dem Tag liegt und Urlaub jeder Art die ganze Arbeit des Tages abdeckt. Es ist nicht angekreuzt, wenn kein Urlaub auf dem Tag liegt, und sonst gemischt.
- **Nicht angekreuzt oder gemischt** setzt ein Klick an einem Tag mit Soll einen ganzen Tag, wie es die [Aktionen des Kalenders](calendar#marking) tun. Ohne anderen Urlaub auf der Arbeit bekommt der Tag einen ganzen Tag eigenen Urlaub. Neben Pflichturlaub oder Urlaub aus einem anderen Plan deckt eigener Urlaub die ganze Arbeit ab, die diese frei lassen, von einem Rand des Tages aus. Bleibt auf beiden Seiten eines solchen Urlaubs Arbeit frei, bleibt der Tag unverändert.
- **Angekreuzt, oder an einem Tag ohne Soll,** entfernt ein Klick den eigenen Urlaub.
- **Nicht verfügbar:** ein Kästchen oder ein Schalter, dessen Klick nichts ändern würde.

Jeder Klick auf das Kästchen oder auf einen Schalter und jedes Ziehen am Urlaubsbalken ist eine Änderung und ein Schritt zum Rückgängigmachen. Das Tagesdetail bleibt offen und zeigt den Tag nach der Änderung. Solange eine Änderung angewendet wird, ändern die Schalter und das Kästchen nichts. An einem Tag ohne Soll lässt sich eigener Urlaub nur entfernen.

## Urlaubsbalken {#leave-bar}

Der Urlaubsbalken zeigt den Tag in Teilen der kleinsten Urlaubseinheit des Plans. Screenreader hören ihn als die Gruppe {ui:detail.actions}. Er liegt bündig unter dem Balken des Solls. Seine Abschnitte liegen in der Reihenfolge des Tages, jeder ein Schalter oder ein fester Block. Einige Einheiten und ihre Teile:

| Kleinste Urlaubseinheit | Teile |
| --- | --- |
| 1 Tag | 1, der ganze Tag |
| ½ Tag | 2, vormittags und nachmittags |
| ¼ Tag | 4 Viertel |
| 1/16 Tag | 16 Sechzehntel |
| 1/48 Tag | 24 Vierundzwanzigstel |
| 1/480 Tag | 32 Zweiunddreißigstel |

Der Balken hat höchstens 32 Teile. Eine feinere Einheit wird in ihrem kleinsten Vielfachen gezeichnet, das höchstens 32 Teile ergibt. Warum ein Tag so kleine Einheiten hat, erklärt [Wie restlos Urlaub zählt](counting).

### Schalter

Jeder Teil mit Arbeit ist ein Schalter, gezeichnet nur über der Arbeitszeit des Teils.

- **Aussehen:** Ein Schalter ist grau, wo kein Urlaub liegt. Eigener Urlaub, Pflichturlaub und Urlaub aus anderen Plänen sind darin gezeichnet, wo sie im Tag liegen. Pflichturlaub ist über eigenem Urlaub gezeichnet, eigener Urlaub über Urlaub aus einem anderen Plan.
- **Wo Urlaub liegt:** Eigener Urlaub und Pflichturlaub liegen am Anfang oder am Ende des Tages, Urlaub aus einem anderen Plan zu seiner eigenen Zeit.
- **Zustand:** Ein Schalter ist gedrückt, wenn eigener Urlaub seine ganze Zeit abdeckt, die die anderen Arten von Urlaub frei lassen. Er ist gemischt, wenn eigener Urlaub einen Teil dieser Zeit abdeckt, und nicht gedrückt, wenn er nichts davon abdeckt.

Ein Druck an einem Tag mit Soll:

- **Kein eigener Urlaub zu sehen:** füllt vom Rand des Tages, der dem Teil näher ist, bis einschließlich des Teils. Eigener Urlaub, den Pflichturlaub ganz verdeckt, ist nicht zu sehen.
- **Eigener Urlaub unter einem ganzen Tag:** Ein Druck auf einen Teil, der nicht gedrückt oder gemischt ist, verlängert den eigenen Urlaub bis einschließlich dieses Teils. Ein Druck auf einen gedrückten Teil kürzt den eigenen Urlaub, sodass er vor diesem Teil endet.
- **Ein ganzer Tag eigener Urlaub:** An einem Tag mit Zeit ohne Arbeit nimmt ein Druck den gedrückten Teil weg und die Teile zwischen ihm und dem Rand, an dem die Zeit ohne Arbeit liegt. Sonst nimmt er den gedrückten Teil weg und die Teile zwischen ihm und dem näheren Rand des Tages.

Der eigene Urlaub aus einem Druck reicht an einen Rand des Tages und überschneidet nie Urlaub aus einem anderen Plan. Ein Druck, der eigenen Urlaub nur auf Zeit ohne Arbeit übrig ließe, entfernt den eigenen Urlaub stattdessen. An einem Tag ohne Soll entfernt ein Druck auf einen gedrückten oder gemischten Schalter den eigenen Urlaub.

### Feste Blöcke

Kein Druck ändert einen festen Block:

- Zeit ohne Arbeit, mit der Füllung der freien Zeit im Balken darüber und dem Wort {ui:detail.off};
- ein Teil, den Pflichturlaub oder Urlaub aus einem anderen Plan ganz abdeckt, als ein Block der Art, die mehr davon abdeckt, oder als Pflichturlaub, wenn beide gleich viel abdecken;
- Pflichturlaub und Urlaub aus einem anderen Plan auf Zeit ohne Arbeit.

Pflichturlaub hat Streifen, Urlaub aus einem anderen Plan einen gestrichelten Rand. Jeder zeigt auch ein Wort, das ihn nennt. Benachbarte feste Blöcke einer Art verschmelzen. An einem Tag mit ¾ Arbeit und der Einheit ½ ist der Nachmittag ein Schalter von ¼ neben einem festen Block von ¼.

Eigener Urlaub, der sich mit gar keiner Arbeit überschneidet, ist ein Problem. Er kommt aus einer Datei oder entsteht, nachdem sich das Soll geändert hat. Die Zeit ohne Arbeit, die er abdeckt, erscheint dann als Schalter, einer pro Teil, und ihr Druck entfernt diesen Urlaub. Ohne diesen Urlaub ist die Zeit wieder ein fester Block.

### Größe und Namen

- **Breite:** Jeder Abschnitt ist so breit wie sein Anteil am Tag. Mit höchstens vier Teilen ist ein Schalter mindestens 2,75rem breit, und die festen Blöcke daneben werden zuerst schmaler.
- **Text:** Ein Abschnitt, der für seinen Text zu schmal ist, zeigt keinen. Der Name für Screenreader bleibt.
- **Namen:** Ein Schalter ist eine Umschaltfläche, benannt nach seinem Teil, etwa dem Vormittag oder dem 4. Sechzehntel, oder {ui:detail.fullDay}. Ein Schalter über Zeit ohne Arbeit heißt wie der feste Block, für den er steht. Screenreader lesen vor, wo ein fester Block liegt und was er ist.

### Tastatur

- **Tab:** Der Balken ist ein Tab-Halt: der Schalter, auf dem der Fokus an diesem Tag zuletzt war, sonst der erste verfügbare Schalter. Ein Balken ohne verfügbaren Schalter hat keinen Tab-Halt. Das Kästchen {ui:detail.fullDay} ist ein eigener Tab-Halt vor dem Balken.
- **Pfeile:** Rechts und Links gehen zum nächsten oder vorigen Schalter in Leserichtung. Unten und Oben gehen zum nächsten oder vorigen Schalter in der Reihenfolge des Tages. Pos1 und Ende gehen zum ersten und letzten Schalter. Mit Alt, Strg oder Cmd tun diese Tasten im Balken nichts.
- **Leertaste und Enter** drücken den Schalter mit dem Fokus.
- **Kein Halt:** nicht verfügbare Schalter und feste Blöcke. Screenreader lesen die festen Blöcke im Lesemodus vor.

Nach einem Druck bleibt der Fokus auf dem gedrückten Schalter. Ist dieser Schalter weg oder nicht verfügbar, geht der Fokus zum nächstgelegenen verfügbaren Schalter, sonst zum ersten verfügbaren Bedienelement des Tagesdetails außer seinem „?“, sonst zum Tagesdetail.

### Maus und Touch

Ein Klick oder ein Tippen auf einen Schalter ist ein Druck. Ein Ziehen am Balken legt fest, wie weit der eigene Urlaub reicht, in Schritten der Teile:

- **Beginn:** der Hauptzeiger, mit seiner Haupttaste auf einem verfügbaren Schalter gedrückt. Solange eine Änderung angewendet wird, beginnt kein Ziehen.
- **Schwelle:** Ein Druck wird zum Ziehen, sobald der Zeiger über einem anderen Teil ist und mehr als 10 px von dort entfernt, wo er gedrückt wurde. Bis dahin drückt ein Loslassen auf dem Balken den Teil, auf dem der Zeiger gedrückt wurde.
- **Reichweite:** von einem Rand des Tages bis einschließlich des Teils unter dem Zeiger, nach den Regeln eines Drucks. Der Rand ist der, an dem der eigene Urlaub liegt, wenn er unter einem ganzen Tag liegt und der Balken ihn zeigt. Bei einem ganzen Tag eigenem Urlaub mit Zeit ohne Arbeit ist es der Rand gegenüber dieser Zeit. Sonst ist es der Rand, der dem gedrückten Teil näher ist.
- **Zeiger:** Er wählt den Schalter, der ihm am nächsten ist, auch über einem festen Block, und hinter jedem Ende des Balkens den Schalter am Ende. Er ist erst dann neben dem Balken, wenn er mehr als die Höhe des Balkens darüber oder darunter ist.
- **Vorschau:** Beim Ziehen zeichnen der Balken, die Zeile {ui:detail.leave.label} und {ui:detail.fullDay} den Urlaub, wie er wäre. {ui:detail.cost.label} und {ui:detail.remaining.label} zeigen die Werte, die er ergäbe, sobald sie berechnet sind. Geht das Ziehen zu einem anderen Teil, behalten sie bis dahin die vorigen Werte. Vor den ersten Werten, nach einer fehlgeschlagenen Berechnung und solange der Zeiger neben dem Balken ist, zeigen sie die eigenen Werte des Tages. Solange der Zeiger neben dem Balken ist, zeigt der Balken keine Vorschau. Die Hinweiszeile zeigt keine Vorschau.
- **Loslassen auf dem Balken:** wendet die Änderung als eine Änderung und einen Schritt zum Rückgängigmachen an. Ihr Ergebnis wird einmal gemeldet.
- **Keine Änderung:** Escape, ein abgebrochener Zeiger und ein Loslassen neben dem Balken beenden das Ziehen ohne Änderung. Escape lässt das Tagesdetail dabei offen. Ein Loslassen, wo kein Urlaub hinreicht, ändert ebenfalls nichts. Das Verlassen des Fensters beendet das Ziehen ohne Änderung.

Auf einem Touchscreen zieht ein Finger, der auf einem Schalter seitlich bewegt wird. Nach oben oder unten bewegt, scrollt er die Leiste, und das Ziehen endet ohne Änderung.

## Gründe {#reasons}

Die Liste {ui:detail.reasons} hat einen Eintrag pro Ebene des [Solls](#required), in der Reihenfolge seiner Ebenen. Danach folgt ein Eintrag pro Stück Pflichturlaub, dann einer pro anderem Plan, dessen Urlaub auf dem Tag liegt. Ein Tag, dessen einzige Ebene die Arbeitswoche mit einem ganzen Tag Arbeit ist, hat den einen Eintrag {ui:detail.reason.normalDay}.

| Grund | Der Eintrag nennt |
| --- | --- |
| Arbeitswoche | den Wochentag und seinen Wert |
| Feiertag | den Feiertag und seinen Wert |
| Feiertagskalender | den Termin, sonst den Kalender, und seinen Wert |
| Bezahlte Betriebsruhe | die Quelle und ihren Wert |
| Tagesregel, die senkt | die Regel und den Wert, den sie höchstens erlaubt |
| Tagesregel, die setzt | die Regel und ihren genauen Wert |
| Änderung von Hand | ihren Wert |
| Pflichturlaub | die Quelle oder die Regel und ihren Anteil |
| Urlaub aus einem anderen Plan | den Plan und dass der Urlaub dort zählt |

- **Werte:** Ein Wert von 0 lautet {ui:detail.off}. Der Eintrag einer Tagesregel mit 0 hat kein „höchstens“ oder „genau“.
- **Namen:** Eine Tagesregel heißt nach ihrer Beschriftung, eine Quelle nach ihrem Namen. Eine Regel ohne Beschriftung und eine Regel oder Quelle, die der Plan nicht hat, heißen nach ihrer ID.
