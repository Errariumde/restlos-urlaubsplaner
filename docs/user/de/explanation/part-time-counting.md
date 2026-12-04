<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Teilzeit zählen

Teilzeit wird üblicherweise auf eine von zwei Arten gezählt: Ein Wochentag ohne Arbeit hat das Soll 0, und das Kontingent ist verringert, oder jeder Arbeitstag hat das Soll ½. restlos kann beides zählen, denn beides ist eine Arbeitswoche. Welche Art für einen Vertrag gilt, entscheidet restlos nicht, und das Kontingent rechnet es nicht aus: Das Kontingent ist die Zahl, die im Plan eingegeben ist, auf 1/480 Tag genau. Die Kosten eines Tages sind die Überschneidung seines Urlaubs mit seiner Arbeitszeit, wie [Wie restlos Urlaub zählt](counting) erklärt.

Diese Seite beschreibt Gesetz und Gerichte nur so weit, wie ihre Texte es sagen. Sie ist keine Rechtsberatung.

## Freie Wochentage und ein verringertes Kontingent

Bei der ersten Art ist jeder Wochentag ohne Arbeit {ui:new.workingTime.free} und jeder Arbeitstag {ui:new.workingTime.full}. Ein Tag Urlaub an einem Arbeitstag kostet dann einen ganzen Tag des Kontingents. Ein freier Wochentag hat keine Arbeit, Urlaub kostete dort also nichts, und die Aktionen des Kalenders setzen dort keinen. Das Kontingent zählt die eigenen Arbeitstage der Person und ist darum bei weniger Arbeitstagen kleiner.

Das passt dazu, wie das Bundesurlaubsgesetz (BUrlG) und das Bundesarbeitsgericht Urlaub zählen. § 3 BUrlG setzt den Urlaub auf mindestens 24 Werktage im Jahr, und Werktage sind alle Kalendertage, die weder Sonntage noch gesetzliche Feiertage sind. Nach einem Urteil des Bundesarbeitsgerichts vom 3. Dezember 2019, Aktenzeichen 9 AZR 33/19, geht die Vorschrift von Arbeit an sechs Tagen der Woche aus, und der gesetzliche Urlaub sinkt oder steigt, wenn die Arbeit auf weniger oder mehr Tage der Woche verteilt ist. Das Gericht teilt die 24 Werktage durch 312 Werktage und multipliziert das Ergebnis mit den Tagen mit Arbeitspflicht im Jahr. Es zählt die Arbeitstage, nicht die Stunden. Dasselbe Urteil sagt, dass ein Gesetz oder eine Vereinbarung, die § 13 BUrlG zulässt, zu einer anderen Berechnung führen kann.

Als Beispiel für diese Formel, mit den 24 Werktagen des Gesetzes: Eine Viertagewoche hat 4 × 52 = 208 Tage mit Arbeit im Jahr, und 24 × 208 ÷ 312 = 16 Urlaubstage.

## Soll ½ an jedem Tag

Bei der zweiten Art ist jeder Arbeitstag {ui:new.workingTime.half}. Ein ganzer Tag Urlaub an einem solchen Tag kostet ½ Tag des Kontingents. Das Kontingent zählt also ganze Tage: Ein Kontingent von 10 Tagen reicht zum Beispiel für 20 solche freien Tage. In restlos liegt die Arbeit eines Wochentags mit {ui:new.workingTime.half} am Anfang des Tages, daher kostet Urlaub, der nur am Nachmittag liegt, nichts, und der Tag hat ein Problem.

## Dieselbe freie Zeit, andere Zahlen

Beide Arten können dieselben freien Tage beschreiben. Sie unterscheiden sich darin, wofür ein Tag des Kontingents steht: bei der ersten Art für einen eigenen Arbeitstag der Person, bei der zweiten für einen ganzen Tag Arbeit. restlos zieht die Kosten jedes Tages vom Kontingent ab, wie es eingegeben ist. Die Zahl bedeutet also nur zusammen mit der Arbeitswoche etwas, für die sie eingegeben wurde.

## Ein Wechsel im Laufe des Jahres

Nach demselben Urteil des Bundesarbeitsgerichts wird der gesetzliche Urlaub eines Jahres, in dem sich die Zahl der Arbeitstage ändert, für jeden Zeitraum der Beschäftigung mit seinen eigenen Arbeitstagen berechnet. Ein Regelwerk kann eine Arbeitswoche mit Startdaten enthalten, und restlos zählt jeden Tag nach der Woche, die an ihm gilt. Der Plan hat weiter ein Kontingent für seinen ganzen Zeitraum, das eingegebene.

## Teilurlaub und Runden

§ 5 BUrlG gibt in drei Fällen ein Zwölftel des Jahresurlaubs für jeden vollen Monat des Arbeitsverhältnisses: für die Zeiten eines Kalenderjahres, für die die Person keinen vollen Urlaubsanspruch erwirbt, weil die Wartezeit in diesem Jahr nicht erfüllt wird, wenn das Arbeitsverhältnis vor erfüllter Wartezeit endet, und wenn es nach erfüllter Wartezeit in der ersten Hälfte eines Kalenderjahres endet. In diesen Fällen werden Bruchteile von Urlaubstagen, die mindestens einen halben Tag ergeben, auf volle Urlaubstage aufgerundet, wie § 5 Abs. 2 es sagt.

restlos rundet kein Kontingent auf ganze Tage. Es behält die eingegebene Zahl mit höchstens zwei Nachkommastellen auf 1/480 Tag genau, seine kleinste Einheit: 16,67 Tage etwa behält es als 8002/480 Tage.
