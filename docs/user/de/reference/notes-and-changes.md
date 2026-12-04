<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notizen und von Hand geänderte Tage

Der Dialog {ui:byHand.title} listet die Notizen des Plans, seine von Hand geänderten Tage und die Ausnahmen seiner nötigen Freizeit. Von dort lässt sich jeder Eintrag im Kalender zeigen oder entfernen. {ui:toolbar.byHand} im Menü {ui:toolbar.plan} öffnet ihn, in der kompakten Werkzeugleiste der Eintrag in {ui:toolbar.more}. Ein Regelwerk auf dem Bildschirm hat diesen Eintrag nicht.

Das [Tagesdetail](day-detail) legt Notizen und Änderungen von Hand an. Das Problem einer nötigen Freizeit legt Ausnahmen an ([Ausnahmen](#exceptions)).

{ui:dialog.close} und Escape schließen den Dialog. Der Fokus geht zurück zu der Schaltfläche, die ihn geöffnet hat.

## Zeilen {#rows}

Die Zeilen stehen unter den Monaten des Planzeitraums, nach Datum geordnet. An einem Datum kommt zuerst die Notiz, dann die Änderung, dann die Ausnahmen. Zeilen außerhalb des Planzeitraums folgen unter {ui:byHand.outside}.

Jede Zeile zeigt das Datum mit dem Wochentag, den Inhalt des Eintrags und die Schaltfläche {ui:byHand.remove}:

- **Notiz:** die erste Zeile der Notiz, mit „…“, wenn noch mehr folgt.
- **Änderung von Hand:** das von Hand gesetzte Soll. Im Planzeitraum folgt der Wert, den die Regeln dem Tag ohne die Änderung geben.
- **Ausnahme:** der Name der nötigen Freizeit, die an diesem Tag keine Freizeit braucht.

Der Dialog zeigt höchstens 2.000 Ausnahmen, die im Planzeitraum zuerst. Eine Zeile unter den Einträgen sagt, wie viele der Plan noch enthält. Notizen und Änderungen zeigt er immer alle.

Ohne Notizen, Änderungen und Ausnahmen sagt der Dialog das.

## Einen Tag zeigen {#jump}

Im Planzeitraum ist das Datum eine Schaltfläche. Sie schließt den Dialog, scrollt den Tag ins Bild und öffnet sein Detail. Außerhalb des Planzeitraums ist das Datum Text.

## Entfernen {#remove}

{ui:byHand.remove} entfernt den Eintrag seiner Zeile als eine Änderung und einen Schritt zum Rückgängigmachen. Screenreader nennen den Eintrag, etwa die Notiz am 3. Mai. Danach geht der Fokus zu {ui:byHand.remove} der nächsten Zeile. Ohne nächste Zeile geht er zur Zeile davor, ohne Zeilen zum Titel des Dialogs.

Eine Zeile im Dialog sagt, was entfernt wurde. Die Hinweiszeile zeigt es auch, ohne es Screenreadern noch einmal zu melden. Geht das Entfernen nicht, sagt die Zeile im Dialog den Grund, und der Eintrag bleibt.

## Ausnahmen {#exceptions}

Eine Ausnahme ist ein Datum, an dem eine Kalenderquelle mit der Bedeutung „Freizeit nötig“ keine Freizeit braucht. Der Plan meldet dann an diesem Tag kein Problem für diese Quelle. Ausnahmen kommen aus dem iCal-Import einer Serie mit Ausnahmen, aus den Problemen oder aus der Plandatei, wie sie anderswo geschrieben wurde.

**{ui:needException.dismiss}:** Das Problem einer nötigen Freizeit bietet diese Schaltfläche in der Kontingentanzeige und im Tagesdetail an ([Probleme](calendar#problems)). Sie nimmt den Tag aus jeder nötigen Freizeit des Problems heraus, als eine Änderung und einen Schritt zum Rückgängigmachen. Nennt eine Quelle den Tag als einziges Datum eines Eintrags, verliert sie stattdessen diesen Eintrag. Die Hinweiszeile nennt die Quellen, die an diesem Tag keine Freizeit mehr brauchen.

Jeder Eintrag einer Quelle hat höchstens 400 Ausnahmen. Ist der Eintrag für diesen Tag an dieser Grenze, ändert die Schaltfläche nichts, und die Hinweiszeile nennt die Quelle. Das Entfernen einer Ausnahme dieses Eintrags in diesem Dialog schafft Platz, auch einer außerhalb des Planzeitraums. Eine Zeile zeigt nicht, zu welchem Eintrag ihre Ausnahme gehört. Eine Ausnahme eines anderen Eintrags derselben Quelle schafft keinen Platz.

Das Entfernen einer Ausnahme gibt den Tag seiner Quelle zurück. Deckt der Tag die nötige Freizeit nicht ab, meldet die Quelle ihr Problem wieder. Einen Eintrag, den die Schaltfläche entfernt hat, zeigt dieser Dialog nicht. Rückgängig bringt ihn zurück.
