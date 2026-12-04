<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Regeln des Arbeitgebers als Regelwerk weitergeben

Ein Regelwerk ist eine Datei `.regeln.json` mit den Regeln deines Arbeitgebers, ohne Plan. Du machst es aus deinem Plan, und deine Kolleginnen und Kollegen legen daraus ihre eigenen Pläne an. Was es enthält, steht unter [Regelwerke](rule-sets).

## Entscheiden: ein neues Regelwerk oder eine neue Version {#decide}

Ein Regelwerk hat eine Kennung und eine Revision. Jedes Speichern aus einem Plan ergibt ein neues Regelwerk mit eigener Kennung und Revision 1, auch aus demselben Plan.

- **Ein neues Regelwerk:** für Regeln, die du noch nicht weitergegeben hast, etwa die einer anderen Abteilung. Die Schritte unter [Das Regelwerk aus deinem Plan machen](#make) machen eines.
- **Eine neue Version eines Regelwerks, das du weitergegeben hast:** Sie behält die Kennung des Regelwerks und hat eine höhere Revision. Du machst sie, indem du das Regelwerk selbst bearbeitest ([Eine neue Version machen](#new-version)).

Gibst du eine Änderung als neues Regelwerk weiter, behandelt das Aktualisieren es als anderes Regelwerk. Die Teile, die es nicht mehr hat, sind dann zu Beginn nicht angekreuzt. Jede andere Zeile beginnt wie bei einer neuen Version.

## Das Regelwerk aus deinem Plan machen {#make}

1. Öffne einen Plan mit den Regeln deines Arbeitgebers: seinem Arbeitsort, seiner Arbeitswoche, seinen Tagesregeln, Kalenderquellen und Vorlagen.
2. Wähle {ui:toolbar.saveRuleSet} im Menü {ui:toolbar.file}, in der kompakten Werkzeugleiste im Menü {ui:toolbar.more}.
3. Prüfe im Abschnitt {ui:saveRuleSet.goesIn} den Namen, den Arbeitsort, die Arbeitswoche und die Zahl der Tagesregeln. Die Arbeitswoche ist die, die am ersten Tag des Zeitraums gilt.
4. Nimm das Häkchen bei jeder Kalenderquelle und Vorlage weg, die nur dich betrifft. Das ist etwa ein Kalender deiner Familie oder eine Vorlage mit einem Bild deiner Unterschrift. Quellen der Arten „Urlaub aus anderem Plan“ und „Freizeit nötig“ kommen nie hinein.
5. Arbeiten deine Kolleginnen und Kollegen in anderen Bundesländern, nimm das Häkchen bei {ui:saveRuleSet.keepPlace} weg. Ein neuer Plan aus dem Regelwerk fragt dann nach dem Bundesland und den örtlichen Feiertagen. Das Kästchen erscheint nur, wenn dein Plan ein Bundesland hat.
6. Drücke {ui:saveRuleSet.save} und wähle, wohin die Datei soll. Ohne Speicherdialog wird sie heruntergeladen.

Dein Plan ändert sich nicht. Was der Dialog sonst zeigt, steht unter [Regelwerke, Als Regelwerk speichern](rule-sets#save-as-rule-set).

## Die Datei weitergeben {#pass-on}

Gib die Datei an deine Kolleginnen und Kollegen weiter, etwa per Mail oder auf einem gemeinsamen Laufwerk. Sie enthält nichts von deinem Urlaub, deinen Notizen oder den von Hand geänderten Tagen. Sie enthält auch keinen Zeitraum und kein Kontingent.

## Deine Kolleginnen und Kollegen legen ihre Pläne an {#create}

1. Sie öffnen {ui:new.title} mit {ui:start.newPlan} auf dem Startbildschirm oder mit {ui:toolbar.newPlan} im Menü {ui:toolbar.file}. In der kompakten Werkzeugleiste liegt {ui:toolbar.newPlan} im Menü {ui:toolbar.more}.
2. Sie wählen {ui:new.ways.ruleSet}, wählen die Datei und drücken {ui:open.createPlan}.
3. Sie beantworten die übrigen Schritte: ihre Arbeitszeit und ihren Zeitraum mit ihrem Kontingent. Hat das Regelwerk kein Bundesland, kommt zuerst der Arbeitsort.

Was ein Plan aus dem Regelwerk übernimmt, steht unter [Neuer Plan, Aus einem Regelwerk](new-plan#rule-set).

## Eine neue Version des Regelwerks machen {#new-version}

1. Öffne die Regelwerksdatei mit {ui:toolbar.open} oder auf dem Startbildschirm mit {ui:start.openFile}.
2. Drücke {ui:open.editRuleSet}. Das Regelwerk erscheint auf dem Bildschirm, mit seiner Revision in der Werkzeugleiste.
3. Ändere es mit den Befehlen im Menü {ui:toolbar.ruleSet}: {ui:toolbar.ruleSetSettings}, {ui:toolbar.planSources} und {ui:typ.templates}. In der kompakten Werkzeugleiste liegen sie unter {ui:toolbar.more}.
4. Drücke {ui:toolbar.save}. Das Regelwerk behält seine Kennung, und seine Revision steigt um 1. Fragt der Browser, wohin die Datei soll, behalte den vorgeschlagenen Namen mit der neuen Revision.
5. Gib die neue Datei weiter wie zuvor ([Die Datei weitergeben](#pass-on)).
6. Aktualisiere deinen eigenen Plan aus der neuen Datei, wie es deine Kolleginnen und Kollegen tun ([Deine Kolleginnen und Kollegen aktualisieren ihre Pläne](#update)).

Die Tagesregeln lassen sich auf dem Bildschirm nicht ändern ([Tagesregeln](day-rules)). Was das Regelwerk auf dem Bildschirm sonst zeigt, steht unter [Regelwerke, Ein Regelwerk bearbeiten](rule-sets#edit).

## Deine Kolleginnen und Kollegen aktualisieren ihre Pläne aus einer späteren Datei {#update}

1. Mit ihrem Plan auf dem Bildschirm wählen sie {ui:toolbar.updateRules} im Menü {ui:toolbar.plan}, in der kompakten Werkzeugleiste im Menü {ui:toolbar.more}.
2. Sie wählen die spätere Datei, etwa die neue Revision. Der Dialog {ui:updateRules.title} öffnet sich.
3. Sie prüfen die Zeilen. Bei jeder Zeile für etwas, das sie in ihrem Plan selbst geändert oder entfernt haben, nehmen sie das Häkchen weg. Arbeitswoche und Arbeitsort sind zu Beginn nicht angekreuzt. Sie kreuzen sie nur an, wenn die des Regelwerks für sie gelten.
4. Sie lesen die Warnung über den Schaltflächen. Sie sagt, wie viele Urlaubstage danach bleiben, wenn sich die Zahl ändert.
5. Sie drücken {ui:updateRules.update} und speichern den Plan ([Speichern](files#save)).

Das Aktualisieren ändert nie den Zeitraum, das Kontingent, den Urlaub, die Notizen oder die von Hand geänderten Tage. Was jede Zeile bedeutet, steht unter [Regeln aus einem Regelwerk aktualisieren](rule-sets#update).
