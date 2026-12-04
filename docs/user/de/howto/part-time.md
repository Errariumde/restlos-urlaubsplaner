<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Teilzeit einrichten

In restlos sagt die Arbeitswoche, wie viel Arbeit jeder Wochentag hat: {ui:new.workingTime.free} ist keine, {ui:new.workingTime.half} ist ein halber Tag und {ui:new.workingTime.full} ein ganzer Tag. Ein Tag Urlaub kostet die Arbeit, die er frei macht. Das Kontingent gibst du selbst ein. Warum sich Teilzeit auf zwei Arten zählen lässt, erklärt [Teilzeit zählen](part-time-counting).

## Arbeitswoche einstellen

1. Öffne {ui:new.title} mit {ui:start.newPlan} auf dem Startbildschirm oder mit {ui:toolbar.newPlan} im Menü {ui:toolbar.file}. In der kompakten Werkzeugleiste liegt {ui:toolbar.newPlan} im Menü {ui:toolbar.more}. Hat der Plan ungespeicherte Änderungen, fragt restlos zuerst danach ([Ungespeicherte Änderungen](files#unsaved)).
2. Wähle {ui:new.ways.empty}. Beantworte den Schritt zum Arbeitsort und drücke {ui:new.next}.
3. Wähle im Schritt {ui:new.workingTime.question} unter {ui:new.workingTime.week} für jeden Wochentag {ui:new.workingTime.free}, {ui:new.workingTime.half} oder {ui:new.workingTime.full}. Die Zeilen beginnen mit der üblichen Arbeitswoche des Landes. Drücke {ui:new.next}.

Für einen Plan, den du schon hast, öffne {ui:toolbar.planSettings} im Menü {ui:toolbar.plan}, in der kompakten Werkzeugleiste im Menü {ui:toolbar.more}. Der Teil {ui:plan.settings.workingTime} hat dieselben Zeilen. Ein geänderter Wochentag lässt deine Woche für den ganzen Zeitraum gelten, ab seinem ersten Tag. Drücke {ui:plan.settings.apply}.

## Kontingent eingeben

1. Gib im Schritt {ui:new.periodAndAllowance.question} unter {ui:new.allowance.label} die Urlaubstage für den Zeitraum ein. Rechne Resturlaub aus dem Vorjahr mit ein. Das Feld nimmt 0 bis 400 Tage mit höchstens zwei Nachkommastellen und ist anfangs leer.
2. Drücke {ui:new.create}.

restlos rechnet das Kontingent nicht aus der Arbeitswoche aus. Es behält die Zahl, die du eingibst, auf 1/480 Tag genau, seine kleinste Einheit, und rundet sie nie auf ganze Tage. In {ui:plan.settings.title} lässt eine geänderte Woche das Kontingent, wie es ist. Ändert sich die Woche, ändere auch {ui:new.allowance.label} unter {ui:plan.settings.periodAndAllowance}, wenn sich dein Kontingent mit ihr ändert.

## Sehen, was ein Tag kostet

1. Öffne das [Tagesdetail](day-detail) für einen Tag, etwa mit einem Rechtsklick, langem Drücken oder Enter auf dem markierten Tag.
2. {ui:detail.required.label} zeigt die Arbeit des Tages, {ui:detail.cost.label} die Kosten seines Urlaubs.

An einem Wochentag mit {ui:new.workingTime.half} liegt die Arbeit am Anfang des Tages. Ein ganzer Tag Urlaub kostet dort ½, ebenso ein halber Tag am Vormittag. Urlaub, der nur am Nachmittag liegt, kostet nichts, denn dort liegt keine Arbeit: Er ändert nichts, und der Tag hat ein Problem. Der Urlaubsbalken bucht solchen Urlaub nicht. An einem Wochentag mit {ui:new.workingTime.free} ohne Urlaub und ohne Soll sagt das Tagesdetail {ui:detail.notNeeded}, und die Aktionen des Kalenders setzen dort keinen Urlaub.

## Wechsel in Teilzeit zu einem Datum

Ein Regelwerk kann eine Arbeitswoche enthalten, die sich zu Daten ändert. So bleibt ein Vertrag mit einem Wechsel in Teilzeit eine Datei. Was ein Plan aus einem Regelwerk übernimmt, steht unter [Neuer Plan](new-plan#rule-set).

1. Hol dir ein Regelwerk, eine Datei `.regeln.json`, mit dem Wechsel von der Stelle, die die Regeln deines Arbeitgebers pflegt. Oder schreib es selbst in einem Texteditor. {ui:toolbar.ruleSetSettings} fügt keine Woche mit Datum hinzu: Ein geänderter Wochentag macht dort eine Woche für alle Tage ([Ein Regelwerk bearbeiten](rule-sets#edit)). Unter `contract.week` ist jede Woche ein Eintrag mit ihrem Startdatum `from` und der Arbeit aller sieben Wochentage unter `required`, etwa `"1"` oder `"1/2"`. Die erste Woche gilt auch vor ihrem Datum.
2. Öffne {ui:new.title} wie in Schritt 1 des ersten Abschnitts und wähle {ui:new.ways.ruleSet}. Wähle die Datei und drücke {ui:open.createPlan}.
3. Prüfe im Schritt {ui:new.workingTime.question}, dass die Zeile über der Woche den Tag des Wechsels nennt. Ändere keinen Wochentag: Ein geänderter Wochentag lässt die Woche des Schritts für den ganzen Zeitraum gelten. Drücke {ui:new.next}.
4. Gib das Kontingent für den ganzen Zeitraum ein und drücke {ui:new.create}. Der Plan hat ein Kontingent.

Auch {ui:plan.settings.title} zeigt die Zeile zum Wechsel.
