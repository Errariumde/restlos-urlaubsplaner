<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Regelwerke

Ein Regelwerk enthält die Regeln eines Unternehmens oder eines Tarifvertrags ohne Plan: Arbeitsort, Arbeitszeit, Tagesregeln, Kalenderquellen und Vorlagen. Kolleginnen und Kollegen machen daraus ihre eigenen Pläne. Wer das Regelwerk pflegt, bearbeitet es für eine neue Version. Wie sich ein Regelwerk öffnet, steht unter [Öffnen und Speichern](files#open).

## Ein Regelwerk bearbeiten {#edit}

{ui:open.editRuleSet} im Dialog zum Öffnen eines Regelwerks zeigt es an Stelle des Plans auf dem Bildschirm ([Eine Datei öffnen](files#open)). Mit einem Fehler in der Datei heißt der Knopf {ui:open.editWithout}. Das Speichern lässt dann die Teile mit dem Fehler weg, auch für die Pläne, die später aus dem Regelwerk aktualisiert werden.

- **Die Werkzeugleiste:** der Name des Regelwerks, seine Revision und die Auswahl {ui:toolbar.previewYear}. Das Vorschaujahr zeigt das Regelwerk nur in diesem Jahr: Es wird nie gespeichert, ist kein Schritt zum Rückgängigmachen und keine ungespeicherte Änderung. Der Fenstertitel ergänzt „(Regelwerk)“ nach dem Dateinamen.
- **Die Seitenleiste:** kein Zeitraum, kein Kontingent und kein Urlaub. Sie nennt das Jahr, das der Kalender zeigt. Ein Regelwerk ohne Bundesland zeigt nur die bundesweiten Feiertage. Ein neuer Plan daraus fragt nach dem Bundesland.
- **Der Kalender:** die Ansichten wie bei einem Plan, ohne Urlaub. Ein Klick auf einen Tag öffnet seine Details mit dem Soll des Tages und seinen Gründen. Die Tasten, das Ziehen und die Wochenknöpfe, die in einem Plan Urlaub eintragen, tragen nichts ein. Die Hinweiszeile sagt dann, dass ein Regelwerk keinen Urlaub hat.
- **Das Menü {ui:toolbar.ruleSet}:** an der Stelle des Menüs {ui:toolbar.plan}, in der kompakten Werkzeugleiste unter {ui:toolbar.more}. Es hat drei Befehle:
  - {ui:toolbar.ruleSetSettings} öffnet die [Planeinstellungen](plan-settings) für das Regelwerk: Name, Arbeitsort, Arbeitszeit und kleinste Urlaubseinheit, ohne Zeitraum und Kontingent. Das Bundesland kann fehlen. Hat das Regelwerk Arbeitswochen mit Datum, macht ein geänderter Wochentag daraus eine Arbeitswoche.
  - {ui:toolbar.planSources} öffnet die [Kalenderquellen](calendar-sources) ohne {ui:sources.other.add} und ohne die Bedeutung „Freizeit nötig“.
  - {ui:typ.templates} öffnet die Vorlagenseite des Dialogs [Drucken](print) allein, mit {ui:dialog.close} und ohne {ui:typ.exportProject}. Eine [eigene Vorlage](typst-templates) lädt dort wie in einem Plan.
- **Das Menü {ui:toolbar.file}:** {ui:toolbar.newPlan}, {ui:toolbar.saveAs}, {ui:toolbar.close} und {ui:settings.open}. Ein Regelwerk hat kein Drucken, keine Kalenderdatei und kein Aktualisieren aus einem Regelwerk.
- **Nicht bearbeitbar:** Die Tagesregeln, die Quellenangaben und die Beschreibung bleiben, wie sie geöffnet wurden ([Tagesregeln](day-rules)).

{ui:toolbar.save} behält die Kennung des Regelwerks und erhöht seine Revision um 1. Es schreibt in die geöffnete Datei, wo der Browser das erlaubt. Sonst schlägt ein Speicherdialog den Namen mit der neuen Revision vor, etwa `Name.rev2.regeln.json`, oder die Datei wird unter diesem Namen heruntergeladen. Die Hinweiszeile nennt die Revision. {ui:toolbar.saveAs} macht ein neues Regelwerk mit eigener Kennung und Revision 1, benannt nach dem Namen des Regelwerks.

Ein Regelwerk auf dem Bildschirm hat keine Wiederherstellungskopie, und der Browser merkt sich keine Revision dafür. Bevor eine andere Datei aufgeht, ein neuer Plan beginnt oder das Regelwerk schließt, fragt restlos nach ungespeicherten Änderungen, wie bei einem Plan ([Ungespeicherte Änderungen](files#unsaved)).

## Als Regelwerk speichern {#save-as-rule-set}

{ui:toolbar.saveRuleSet} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} öffnet den Dialog {ui:saveRuleSet.title}. Das geht auch im Beispiel. Oben sagt ein Hinweis, dass jedes Speichern ein neues Regelwerk ergibt. Er sagt auch, dass eine neue Version eines Regelwerks aus [Ein Regelwerk bearbeiten](#edit) kommt.

- **{ui:saveRuleSet.goesIn}:** der Name des Plans, sein Arbeitsort, seine Arbeitswoche und die Zahl seiner Tagesregeln. Die Arbeitswoche ist die, die am ersten Tag des Zeitraums gilt.
- **Kalenderquellen und Vorlagen:** ein Kästchen je Quelle und je Vorlage, zu Beginn alle angekreuzt. Quellen der Arten „Urlaub aus anderem Plan“ und „Freizeit nötig“ fehlen in der Liste, denn sie kommen nie hinein. {ui:saveRuleSet.all} und {ui:saveRuleSet.none} kreuzen eine ganze Gruppe an oder ab. Eine Gruppe ohne Teile zeigt {ui:saveRuleSet.empty}.
- **{ui:saveRuleSet.keepPlace}:** zu Beginn angekreuzt. Ohne Häkchen enthält das Regelwerk nur das Land. Ein neuer Plan daraus fragt dann nach dem Bundesland und den örtlichen Feiertagen. Das Kästchen erscheint nur, wenn der Plan ein Bundesland hat.
- **{ui:saveRuleSet.stays}:** der Zeitraum, das Kontingent, der Urlaub, die Notizen und die von Hand geänderten Tage. Darunter steht jede Quelle der Arten „Urlaub aus anderem Plan“ und „Freizeit nötig“ mit Namen.

{ui:saveRuleSet.save} fragt, wohin die Datei soll, mit dem Namen `Name.regeln.json` nach dem Namen des Plans. Ein Plan ohne Namen bekommt `restlos.regeln.json`. Ohne Speicherdialog wird die Datei unter diesem Namen heruntergeladen. Danach schließt sich der Dialog, und die Hinweiszeile nennt das Regelwerk. Ein Abbruch im Speicherdialog lässt den Dialog offen. Ein Fehler erscheint im Dialog. {ui:dialog.cancel} und Escape schließen den Dialog, ohne zu speichern.

Der Plan ändert sich nicht: Er bekommt keinen Schritt zum Rückgängigmachen, keine ungespeicherte Änderung und keine andere Datei. Jedes Speichern ergibt ein neues Regelwerk mit eigener Kennung, auch aus demselben Plan.

## Regeln aus einem Regelwerk aktualisieren {#update}

{ui:toolbar.updateRules} im Menü {ui:toolbar.plan} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} fragt nach einer Regelwerksdatei. Das geht auch im Beispiel. Ein Abbruch ändert nichts. Danach öffnet sich der Dialog {ui:updateRules.title}.

Oben nennt der Dialog das Regelwerk und seine Revision. Bei einer neueren Revision des eigenen Regelwerks nennt er auch die Revision, aus der der Plan stammt. Ein anderes Regelwerk, ein Plan aus keinem Regelwerk, eine ältere Datei und dieselbe Revision bekommen je einen eigenen Satz. Bei einem anderen Regelwerk nennt er das Regelwerk des Plans, bei einer älteren Datei die Revision des Plans. Darunter steht immer ein Hinweis: {ui:updateRules.hint}

- **Die Zeilen:** ein Kästchen je Unterschied, in den Gruppen „Vertrag“, „Tagesregeln“, „Kalenderquellen“ und „Vorlagen“. Eine Gruppe ohne Unterschiede fehlt. Die Beschriftung nennt den Teil. Sie sagt, ob er im Plan fehlt, im Plan anders ist oder nur noch im Plan steht. Darunter steht, was abweicht: bei einem Feld des Vertrags beide Werte, bei einer Tagesregel, Quelle oder Vorlage, was anders ist. Ein Teil, der im Plan selbst angelegt wurde, sagt das. Eine Quelle der Arten „Urlaub aus anderem Plan“ und „Freizeit nötig“ bekommt nie eine Zeile und bleibt, wie sie ist, auch wenn eine Quelle des Regelwerks ihre Kennung hat.
- **Was zu Beginn angekreuzt ist:** bei einer neueren Revision des eigenen Regelwerks jede Zeile außer Arbeitswoche, Arbeitsort, dem Namen eines umbenannten Plans und einem im Plan angelegten Teil mit der Kennung eines Teils aus dem Regelwerk. Woche und Arbeitsort sind oft persönlich, etwa bei Teilzeit. Deshalb haben ihre Zeilen einen Hinweis. Bei einem anderen Regelwerk und bei einem Plan aus keinem Regelwerk sind die Teile, die das Regelwerk nicht mehr hat, nicht angekreuzt. Bei derselben oder einer älteren Revision ist keine Zeile angekreuzt. In jeder Gruppe stehen die Zeilen, die zu Beginn angekreuzt sind, vorn.
- **{ui:updateRules.all} und {ui:updateRules.none}** kreuzen eine ganze Gruppe an oder ab. Der Vertrag hat beide nicht.
- **Unverändert:** eine Zeile unter den Gruppen zählt die Teile und Felder, die übereinstimmen.
- **Die Warnung** über den Schaltflächen sagt, wie viele Urlaubstage danach bleiben, wenn sich die Zahl ändert. Sie nennt auch Urlaub, der dann auf freie Tage fällt oder nicht in eine neue kleinste Urlaubseinheit passt, wie in den [Planeinstellungen](plan-settings). Nach jeder Änderung eines Kästchens wird sie neu gezählt.

{ui:updateRules.update} übernimmt die angekreuzten Zeilen als einen Schritt zum Rückgängigmachen. Der Dialog schließt sich, und die Hinweiszeile sagt, wie viele Änderungen der Plan übernommen hat. Der Plan vermerkt danach die Revision des Regelwerks.

- **Keine Zeile angekreuzt:** bei einer neueren Revision, einem anderen Regelwerk und einem Plan aus keinem Regelwerk vermerkt {ui:updateRules.update} nur das Regelwerk und seine Revision, auch als ein Schritt zum Rückgängigmachen. Bei derselben oder einer älteren Revision bittet der Dialog, mindestens eine Änderung zu wählen.
- **Nichts weicht ab:** der Dialog sagt, dass der Plan mit dem Regelwerk übereinstimmt. Bei derselben oder einer älteren Revision ist {ui:dialog.close} dann die einzige Schaltfläche.
- **Über einer Grenze:** ein Aktualisieren, nach dem der Plan zu viele Tagesregeln, Kalenderquellen, Vorlagen oder Grundlagen hätte oder zu groß wäre, wird mit der Grenze abgelehnt. Weniger angekreuzte Zeilen helfen.

Das Aktualisieren ändert nie den Zeitraum, das Kontingent, den Urlaub, die Notizen oder die von Hand geänderten Tage. Eine Kalenderquelle behält im Plan ihren Namen, ihre Farbe und ihre Sichtbarkeit.

Eine Plandatei, ein Regelwerk mit Fehlern und eine Datei, die sich nicht lesen lässt, werden abgelehnt: Der Dialog sagt, warum, und {ui:open.pickAgain} wählt eine andere Datei. {ui:dialog.cancel} und Escape schließen den Dialog ohne Änderung.
