<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Wie restlos Urlaub zählt

Jeder Tag hat ein Soll: wie viel Arbeit an dem Tag geschuldet ist. Urlaub nimmt einen Anteil des Tages frei. Seine Kosten sind der Teil dieses Urlaubs, der sich mit der Arbeitszeit des Tages überschneidet. restlos rechnet in ganzen Einheiten, 480 pro Tag. Das [Tagesdetail](day-detail) zeigt diese Werte für einen Tag.

## Kosten als Überschneidung mit der Arbeitszeit

Urlaub auf Zeit, die ohnehin frei ist, kostet nichts. Ein Beispiel ist der 24. Dezember mit Arbeit bis mittags. Ein halber Tag Urlaub am Nachmittag kostet dort nichts. Er ändert nichts, und der Tag hat ein Problem. Ein halber Tag am Vormittag kostet ½, und der ganze Tag ist frei.

Ein Tag kostet also nie mehr als die Arbeit, die er frei macht. Ein ganzer Tag Urlaub an diesem 24. Dezember kostet ebenfalls ½.

## Einheiten kleiner als ein Tag

Ganze Einheiten halten Summen von Anteilen genau, wie viele Tage ein Plan auch zusammenzählt. Ein Tag hat 480 Einheiten, und 480 = 2⁵ · 3 · 5. Hälften, Viertel und jede weitere Halbierung bis 1/32 Tag sind daher ganze Zahlen von Einheiten, ebenso Drittel und Fünftel.

Planen bis 1/32 Tag braucht deshalb keine Änderung am Dateiformat oder an der Berechnung. Auch vorhandene Plandateien brauchen keine Umwandlung.

Klicks, Tasten und Bereiche im Kalender setzen ganze Tage, und halbe Tage, wo die [kleinste Urlaubseinheit](plan-settings#working-time) des Plans sie zulässt. Der [Urlaubsbalken](day-detail#leave-bar) des Tagesdetails bietet die kleinste Urlaubseinheit des Plans an, mit höchstens 32 Teilen pro Tag. Eine feinere Einheit zeichnet er im kleinsten Vielfachen, das höchstens 32 Teile ergibt.

Zwei andere Wege wurden verworfen:

- **Gleitkommazahlen:** Summen von Brüchen wie ⅓ oder 1/10 sind in dieser Form nicht genau, Gesamtwerte würden also abweichen.
- **Eine feste Auswahl aus 0, ½ und 1:** Feinerer Urlaub, ein ¾ Tag oder ein Teilzeit-Wochentag ließen sich nicht ausdrücken. Sie später hinzuzufügen, würde das Dateiformat und die Berechnung ändern.

## Das niedrigste Soll gilt

Das Soll beginnt beim Wert der Arbeitswoche für den Wochentag. Ebenen darüber sind Feiertage, bezahlte Betriebsruhen, Kalenderquellen der Art, die einen Tag arbeitsfrei wie einen Feiertag macht, und Tagesregeln, die das Soll senken ([Soll](day-detail#required)). Wie sich Teilzeit zählen lässt, erklärt [Teilzeit zählen](part-time-counting).

Der niedrigste dieser Werte entscheidet. Keine dieser Ebenen kann einen Tag also teurer machen.

Eine Tagesregel, die das Soll auf genau einen Wert setzt, kommt nach diesen Ebenen. Geben mehrere solche Regeln einem Tag verschiedene Werte, gilt der niedrigere, und der Tag hat ein Problem. Das passt zu den senkenden Ebenen, bei denen eine Regel einen Tag nie teurer macht.

Eine Änderung von Hand an dem einzelnen Datum kommt zuletzt.

## Eigener Urlaub unter Pflichturlaub

Pflichturlaub kommt aus Tagesregeln und Kalenderquellen. Die Aktionen des Kalenders und der Urlaubsbalken ändern nur eigenen Urlaub. Auf verschiedenen Teilen des Tages zählen eigener Urlaub und Pflichturlaub zusammen. Auf derselben Zeit zählen sie einmal, sodass die Kosten nie höher als die Arbeitszeit sind.

Eigener Urlaub, der ganz unter Pflichturlaub liegt, kostet deshalb nichts zusätzlich. Er wird nicht als Problem gemeldet, und der Urlaubsbalken sperrt solche Teile.
