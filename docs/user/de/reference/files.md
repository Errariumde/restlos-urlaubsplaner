<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Öffnen und Speichern

Eine Plandatei enthält die Urlaubsplanung einer Person für einen Zeitraum, etwa 2027. Ein Regelwerk ist der Ausgangspunkt für die Plandateien einer Firma oder eines Tarifvertrags. Diese Seite beschreibt, wie restlos beide öffnet und wie es einen Plan speichert und schließt. Sie beschreibt auch die Frage nach ungespeicherten Änderungen und die Hinweise unter der Werkzeugleiste.

Ein Tab enthält einen Plan. Das Öffnen einer anderen Datei ersetzt ihn. Zwei Dateien sind in zwei Tabs gleichzeitig offen. Die Plandatei ist der einzige echte Stand: Der Speicher des Browsers ist ein Zwischenspeicher.

## Eine Datei öffnen {#open}

Eine Datei kommt auf drei Wegen:

- **Die Dateiauswahl:** {ui:start.openFile} auf dem Startbildschirm und {ui:toolbar.open} in der Werkzeugleiste öffnen die Dateiauswahl des Browsers. In der kompakten Werkzeugleiste steht {ui:toolbar.open} im Menü {ui:toolbar.more}.
- **{shortcut:open}:** öffnet den Dialog {ui:open.choose.title}, dessen Schaltfläche die Dateiauswahl öffnet ([Datei wählen](#choose)).
- **Ablegen:** eine Datei, die auf das Fenster gezogen und dort losgelassen wird.

Eine Plandatei öffnet sich zum Planen. Ein Regelwerk bietet einen Plan daraus an. Die App liest die Art einer Datei aus ihrem Inhalt, nie aus ihrem Namen. Die Dateiauswahl bietet `.json`-Dateien an. Ein Abbruch in der Dateiauswahl ändert nichts.

### Lesen und Prüfen

Das Öffnen hat zwei Schritte, das Lesen und das Prüfen. Ein Dialog zeigt sie sofort, mit dem Namen der Datei im Titel und einem Fortschrittsbalken.

- **Lesen:** Der Dialog sagt, dass die Datei gelesen wird. Eine Datei über 10 MB wird abgelehnt, bevor sie gelesen wird.
- **Prüfen:** Der Fortschrittsbalken und eine Zeile zeigen, wie weit die Prüfung der Tagesregeln ist. {ui:open.skip} fügt eine Info hinzu, dass die Prüfung übersprungen wurde. Jeder Hinweis der Prüfung entfällt dann.
- **{ui:open.cancel} und Escape:** beenden das Öffnen sofort, auch beim Lesen. Der Dialog schließt, und der Plan oder der Startbildschirm davor bleibt.

Der Plan auf dem Bildschirm bleibt hinter dem Dialog, bis die neue Datei übernommen ist. Nach {ui:open.cancel} bleibt er auch. Während eine Datei sich öffnet, startet ein weiteres Öffnen nichts. Eine Plandatei mit leerer Liste öffnet sich, ohne die Liste zu zeigen. Das eingebaute Beispiel öffnet sich ohne den Dialog.

{ui:restore.restore} auf dem Startbildschirm öffnet eine Wiederherstellungskopie im selben Dialog und in denselben Schritten ([Wiederherstellungskopien](recovery)). Der Titel nennt dann die Kopie.

### Die Liste

Nach beiden Schritten listet der Dialog auf, was das Lesen gemeldet und das Prüfen gefunden hat: erst Fehler, dann Warnungen, dann Infos. Jede Gruppe hat eine Überschrift mit ihrer Anzahl, etwa „Fehler (1)“. Ein Eintrag zeigt seinen Satz und seinen Betreff, wenn er einen hat: einen Namen mit seiner ID und ein Datum. Danach zeigt er seinen Pfad nach {ui:open.path}.

Die Liste zeigt höchstens 500 Einträge. Eine letzte Zeile zählt dann die nicht gezeigten Einträge. Eine Liste, die höher als der Dialog ist, scrollt in ihm.

| Die Datei | Text nach der Liste | Schaltflächen | Escape |
| --- | --- | --- | --- |
| ein Plan mit mindestens einem Fehler | die Teile mit einem Fehler werden nicht geladen, und beim Speichern fehlen sie in der Datei | {ui:open.cancel}, {ui:open.openWithout} | {ui:open.cancel} |
| ein Plan ohne Fehler | keiner | {ui:open.ok} | {ui:open.ok} |
| ein Regelwerk mit mindestens einem Fehler | der Hinweis zu Regelwerken, beginnend damit, dass die Teile mit einem Fehler nicht übernommen werden | {ui:open.cancel}, {ui:open.editWithout}, {ui:open.createWithout} | {ui:open.cancel} |
| ein Regelwerk ohne Fehler | der Hinweis zu Regelwerken | {ui:open.cancel}, {ui:open.editRuleSet}, {ui:open.createPlan} | {ui:open.cancel} |

In einem Durchlauf des Dialogs Neuer Plan hat ein Regelwerk kein {ui:open.editRuleSet} und kein {ui:open.editWithout}. Bei einer Datei mit einem Fehler liegt der Fokus auf {ui:open.cancel}. Sonst liegt er auf {ui:open.ok} oder {ui:open.createPlan}. {ui:open.openWithout} und {ui:open.ok} öffnen den Plan oder führen zuerst zur [Seite für eine Wiederherstellungskopie](#recovery-copy).

Nach {ui:open.openWithout} gilt der Plan bis zum ersten Speichern als geändert. Er hat keinen Zugriff auf die geöffnete Datei, also fragt ein Browser mit Speicherdialog, wohin gespeichert wird. Dieser Speicherdialog kann die geöffnete Datei überschreiben.

Eine Wiederherstellungskopie mit einem Fehler hat die Schaltflächen {ui:open.cancel} und {ui:restore.open.without}. Der Text sagt dann, dass die Kopie mit allen Teilen bleibt.

### Regelwerke

Ein Regelwerk durchläuft dieselben zwei Schritte und zeigt dieselbe Liste, ohne {ui:open.openWithout}. Nach der Liste kommt ein Hinweis. Er sagt, dass die Datei ein Regelwerk ist und {ui:open.createPlan} daraus einen Urlaubsplan macht. Er sagt auch, dass {ui:open.editRuleSet} die Regeln selbst ändert, für alle, die das Regelwerk bekommen. Ein Regelwerk ohne Einträge zeigt nur den Hinweis.

- **{ui:open.createPlan} und {ui:open.createWithout}:** schließen den Dialog und öffnen den Dialog [Neuer Plan](new-plan#rule-set) mit dem Regelwerk. Der Plan auf dem Bildschirm bleibt, bis der neue Plan angelegt ist. {ui:open.createPlan} hat den Fokus.
- **{ui:open.editRuleSet} und {ui:open.editWithout}:** zeigen das Regelwerk an Stelle des Plans auf dem Bildschirm, um es zu ändern und seine nächste Revision zu speichern ([Ein Regelwerk bearbeiten](rule-sets#edit)). In einem Durchlauf des Dialogs Neuer Plan dient das Regelwerk nur einem Plan, und diese Knöpfe fehlen.
- **{ui:open.cancel} und Escape:** schließen den Dialog, und der Bildschirm davor bleibt.

Ein Regelwerk entsteht aus einem Plan mit {ui:toolbar.saveRuleSet} ([Als Regelwerk speichern](rule-sets#save-as-rule-set)). Ein Regelwerk auf dem Bildschirm wird als seine nächste Revision gespeichert ([Ein Regelwerk bearbeiten](rule-sets#edit)). Ein Plan übernimmt die Änderungen eines späteren Regelwerks mit {ui:toolbar.updateRules} ([Regeln aus einem Regelwerk aktualisieren](rule-sets#update)).

### Aus dem Dialog Neuer Plan

{ui:new.ways.ruleSet} im Dialog [Neuer Plan](new-plan#ways) öffnet die Dateiauswahl für ein Regelwerk. Ein Abbruch in der Dateiauswahl, {ui:open.cancel} und Escape im Dialog und {ui:open.ok} nach einer Ablehnung führen zurück zur ersten Seite des Dialogs Neuer Plan. Der Fokus liegt dann auf {ui:new.ways.ruleSet}.

Eine Plandatei öffnet sich dort nie. Der Plan auf dem Bildschirm bleibt, wie er war, mit seinen Änderungen. Der Dialog sagt, dass die Datei eine Plandatei und kein Regelwerk ist. Er nennt die Schaltfläche, die sie öffnet.

- **{ui:open.back}:** führt zurück zur ersten Seite des Dialogs Neuer Plan. Escape tut dasselbe.
- **{ui:open.pickAgain}:** die Hauptschaltfläche, mit dem Fokus. Sie öffnet die Dateiauswahl noch einmal, und die nächste Datei gilt wieder als Regelwerk.

### Eine Datei ablegen

Sobald die App erscheint, geht alles, was auf der Seite abgelegt wird, an die App. Der Browser zeigt die abgelegte Datei dann nie anstelle der App. Text, der auf einem bearbeitbaren Textfeld abgelegt wird, kommt in das Feld.

- **Die Überlagerung:** Wird eine Datei über die Seite gezogen und ist kein anderer Dialog als {ui:open.choose.title} offen, sagt eine Überlagerung {ui:open.drop}.
- **Eine Datei:** Genau eine Datei öffnet sich. Alles andere wird [abgelehnt](#refusals), etwa mehrere Dateien oder Text außerhalb eines Textfelds.
- **Kein Ablegen:** Ablegen tut nichts, während ein Speichern läuft und während ein anderer Dialog als {ui:open.choose.title} offen ist. Mehrere Dateien geben dann auch keine Ablehnung.
- **Ungespeicherte Änderungen:** Ablegen fragt zuerst, sobald die Datei da ist ([Ungespeicherte Änderungen](#unsaved)).

## Datei wählen {#choose}

{shortcut:open} öffnet den Dialog {ui:open.choose.title}, auf dem Startbildschirm und auf dem Hauptbildschirm, auch mit dem Fokus in einem Feld. Während ein Dialog offen ist, tut {shortcut:open} nichts ([Tastenkürzel](keyboard-shortcuts#file)).

Der Dialog sagt, dass eine Plandatei oder ein Regelwerk gewählt oder auf das Fenster gezogen werden kann. Seine Schaltflächen sind {ui:open.choose.button}, die Hauptschaltfläche mit dem Fokus, und {ui:dialog.cancel}.

- **{ui:open.choose.button}:** schließt den Dialog und öffnet die Dateiauswahl des Browsers.
- **{ui:dialog.cancel} und Escape:** schließen den Dialog.
- **Ablegen:** schließt den Dialog und öffnet die abgelegte Datei, ohne nach ungespeicherten Änderungen zu fragen.

Nach {ui:open.choose.button}, {ui:dialog.cancel} und Escape geht der Fokus zurück auf das Element, das ihn beim Drücken von {shortcut:open} hatte. Mit ungespeicherten Änderungen fragt {shortcut:open} zuerst, bevor der Dialog erscheint. {ui:toolbar.open} in der Werkzeugleiste öffnet die Dateiauswahl ohne diesen Dialog.

## Ungespeicherte Änderungen {#unsaved}

Mit ungespeicherten Änderungen fragen das Öffnen einer Datei, ein neuer Plan, das Schließen des Plans und das Wiederherstellen einer Wiederherstellungskopie zuerst. Die Frage kommt:

- bei {ui:toolbar.open} vor der Dateiauswahl;
- bei {shortcut:open} vor dem Dialog {ui:open.choose.title};
- beim Ablegen, sobald die Datei da ist;
- bei einem neuen Plan vor dem Dialog [Neuer Plan](new-plan);
- bei {ui:toolbar.close} vor dem Startbildschirm;
- bei {ui:restore.restore} wie bei {ui:toolbar.open}.

Der Dialog {ui:prompt.unsaved.title} sagt: Die Änderungen gehen verloren, wenn sich eine andere Datei öffnet, ein neuer Plan angelegt wird oder der Plan schließt. Seine Schaltflächen sind in dieser Reihenfolge {ui:dialog.cancel}, {ui:prompt.dontSave} und {ui:prompt.save}, die Hauptschaltfläche. {ui:dialog.cancel} hat den Fokus, also behält Enter die Änderungen.

- **{ui:dialog.cancel} und Escape:** schließen die Frage. Nichts öffnet oder schließt sich, und die Änderungen bleiben.
- **{ui:prompt.dontSave}:** geht weiter zum Dialog {ui:open.choose.title}, zur Dateiauswahl, zur abgelegten Datei, zum Dialog Neuer Plan oder zum Startbildschirm. Vor einem neuen Plan wird nichts verworfen, bis der neue Plan angelegt ist.
- **{ui:prompt.save}:** speichert den Plan, im Beispiel als eigene Datei ([Speichern](#save)). Nur ein erfolgreiches Speichern geht weiter. Nach {ui:toolbar.open} kommt dann der Dialog {ui:open.choose.title}, nicht die Dateiauswahl. Ein Abbruch im Speicherdialog oder ein gescheitertes Speichern führt nirgendwohin: Der Plan bleibt, mit seinen Änderungen.

Wird der Plan nach {ui:prompt.dontSave} ersetzt oder geschlossen, wird seine Wiederherstellungskopie gelöscht. Wurde der Plan zuletzt in dieser Sitzung der Seite per Download gespeichert, enthält die Kopie stattdessen den heruntergeladenen Text. Die Kopie eines wiederhergestellten Plans kann so zurückkommen, wie sie wiederhergestellt wurde. Dazu müssen Wiederherstellungskopien eingeschaltet und möglich sein, die Kopie sicher gespeichert und restlos nicht durch einen Fehler gestoppt. Sonst gelten die üblichen Regeln. Bei einem ohne seine fehlerhaften Teile wiederhergestellten Plan wird die eigene Kopie gelöscht. Wenn {ui:prompt.dontSave} die Kopie zurücklegt, sagt die Frage das. Die Kopie bleibt dann, wie sie wiederhergestellt wurde, und steht wieder auf dem Startbildschirm. Spätere Änderungen gehen verloren. Eine wiederhergestellte heruntergeladene Kopie ohne Änderungen fragt nichts.

Während die Frage erscheint, tun {shortcut:open} und Ablegen nichts.

## Speichern {#save}

{ui:toolbar.save} in der Werkzeugleiste und {shortcut:save} speichern den Plan in seine Datei. Der Plan behält seine Kennung. Im Beispiel heißt die Schaltfläche {ui:toolbar.saveExample} und speichert als eigene Datei.

Jedes Speichern erhöht die Revision des Plans um 1. Es zählt die Revision in der Datei, nicht der Name der Datei.

- **In die geöffnete Datei:** Chrome, Edge und andere Chromium-Browser können der App Zugriff auf eine geöffnete Datei geben. Speichern fragt dann nach der Erlaubnis zum Schreiben und schreibt in die Datei. Ihr Name bleibt.
- **Fragen, wohin:** Ohne diesen Zugriff fragt ein Browser mit Speicherdialog, wohin gespeichert wird. Er schlägt den Namen der Datei mit der neuen Revision vor, etwa `Plan.rev3.urlaub.json`. Eine Datei, die über das Dateifeld geöffnet wurde, wie in Firefox, hat keinen solchen Zugriff.
- **Der Download:** Ohne Speicherdialog und nach jedem Fehlschlag außer einem Abbruch im Speicherdialog wird die Datei unter diesem Namen heruntergeladen. Ein Download gilt sofort als gespeichert. Wie Firefox stattdessen die alte Datei überschreiben kann, steht unter [In Firefox die alte Datei überschreiben](firefox-saving).
- **Abbruch:** Ein Abbruch im Speicherdialog speichert nichts. Die Änderungen bleiben ungespeichert.

Während ein Speichern läuft, ignoriert der Kalender Eingaben, und ein zweites Speichern und jedes Öffnen tun nichts. Nach dem Speichern nennt die Hinweiszeile die gespeicherte Datei und sagt, ob sie heruntergeladen wurde. Ein neuer Plan hat bis zum ersten Speichern keine Datei. Dieses Speichern ist also ein Speichern unter, mit einer neuen Kennung.

### Speichern unter

{ui:toolbar.saveAs} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} schreibt den Plan als neue Datei. Die neue Datei hat eine neue Kennung und die Revision 1. Die Datei, aus der er geöffnet wurde, bleibt unverändert.

Ein Browser mit Speicherdialog fragt, wohin gespeichert wird. Er schlägt den Namen des Vertrags in der Sprache der App und das Jahr des ersten Monats des Zeitraums vor. Speichern unter schreibt nie in die geöffnete Datei. Ohne Speicherdialog und nach jedem Fehlschlag außer einem Abbruch wird die Datei unter dem Vorschlag heruntergeladen. Nach Speichern unter ist das Beispiel eine eigene Datei.

Pläne, die die Datei schon vorher als Urlaub aus einem anderen Plan importiert haben, nennen weiter ihre alte Kennung.

### Ungespeicherter Stand

Der Fenstertitel und die Werkzeugleiste zeigen, ob der Plan ungespeicherte Änderungen hat. Jede Änderung macht den Plan geändert: sein Urlaub, jede Änderung seiner Bedingungen und seiner Kalenderquellen. Die Rückkehr zu den gespeicherten Werten macht ihn wieder ungeändert, durch Rückgängig oder durch Zurückändern eines Werts.

- **Der Fenstertitel:** der Name der Datei und „restlos“. Mit ungespeicherten Änderungen steht ein „•“ davor. Das Beispiel hat den Namen des Vertrags. Ein neuer Plan heißt bis zum ersten Speichern {ui:plan.newName}. Ein wiederhergestellter Plan, der schon gespeichert war, hat bis zum ersten Speichern den Namen der Kopie. Ein nie gespeicherter heißt {ui:plan.newName}.
- **Die Statuszeile:** Neben dem Titel des Plans nennt eine Zeile die Datei. Sie fügt hinzu, dass es ungespeicherte Änderungen gibt, oder die Uhrzeit eines Speicherns oder Downloads in dieser Sitzung der Seite. Bei einem neuen Plan sagt die Zeile, dass er noch nicht gespeichert ist.
- **Das Beispiel:** Es zeigt {ui:plan.exampleNote} und keine Statuszeile. Nach Speichern unter ist es eine eigene Datei, und die Statuszeile erscheint.

Nur solange es ungespeicherte Änderungen gibt, fragt der Browser, bevor der Tab schließt oder neu lädt. Seine Frage hat keinen Text der App. Browser fragen erst, nachdem die Seite benutzt wurde. Die Wiederherstellungskopie des Plans bleibt, wenn der Tab schließt.

### Der Download-Hinweis

Nach dem ersten Download einer Sitzung der Seite sagt ein Hinweis unter der Werkzeugleiste, dass die Datei im Download-Ordner liegt. Er sagt auch: Firefox kann fragen, wohin es speichert. Dann lässt sich die alte Datei überschreiben. Firefox fragt, sobald seine Einstellung `Jedes Mal nachfragen, wo eine Datei gespeichert werden soll` eingeschaltet ist. Die Schritte stehen unter [In Firefox die alte Datei überschreiben](firefox-saving).

- **Nur Downloads:** Ein Speichern in die geöffnete Datei zeigt keinen Hinweis. Ein Download nach einem gescheiterten Schreiben in die geöffnete Datei zeigt ihn.
- **{ui:help.more}:** öffnet die Schritte für Firefox. Wenn die Hilfe schließt, liegt der Fokus wieder auf der Schaltfläche.
- **{ui:note.close}:** schließt ihn, und er kommt in dieser Sitzung der Seite nicht wieder. Der Fokus geht dann auf {ui:toolbar.save} oder in der kompakten Werkzeugleiste auf {ui:toolbar.more}.
- **Andere Hinweise:** Er wartet, solange ein Hinweis zu [Revisionen](#revision) oder zu [einem Plan in zwei Tabs](#other-tab) erscheint.

## Schließen

{ui:toolbar.close} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} schließt den Plan und zeigt den Startbildschirm. Mit ungespeicherten Änderungen [fragt es zuerst](#unsaved). Es tut nichts, während ein Speichern läuft, eine Datei sich öffnet, die Frage erscheint oder der Dialog Neuer Plan offen ist. Die Überschrift des Startbildschirms bekommt den Fokus.

## Erstes Speichern {#first-save}

Ein neuer Plan hat bis zum ersten Speichern keine Datei. Bis dahin bittet ein Hinweis unter der Werkzeugleiste um dieses Speichern. Das gilt ab dem Anlegen im Dialog [Neuer Plan](new-plan) und für einen nie gespeicherten wiederhergestellten Plan.

Der Hinweis hat zwei Texte. Sind Wiederherstellungskopien eingeschaltet, ist der Speicher des Browsers offen und ist das letzte Schreiben einer Kopie nicht gescheitert, sagt er: Der Browser behält nur eine Kopie. Er fügt hinzu, dass der Browser die Kopie jederzeit löschen kann. Sonst sagt er, den Plan als Datei zu speichern, damit er nicht verloren geht.

- **{ui:save.firstSave}:** speichert den Plan. Ein Browser mit Speicherdialog fragt, wohin gespeichert wird; in jedem anderen wird die Datei heruntergeladen.
- **Wann er geht:** beim ersten erfolgreichen Speichern. Für diesen Plan kommt er nicht wieder. Ein abgebrochener Speicherdialog behält ihn. Er hat keine Schaltfläche zum Schließen. Das Öffnen einer Datei oder des Beispiels und das Schließen beenden ihn auch.
- **Der Fokus:** Nach dem Speichern geht er auf {ui:toolbar.save} oder in der kompakten Werkzeugleiste auf {ui:toolbar.more}.
- **Andere Hinweise:** Er erscheint nie zusammen mit dem Download-Hinweis. Gab es früher in der Sitzung der Seite einen Download und wurde dessen Hinweis nicht geschlossen, bringt das erste Speichern den Download-Hinweis an seine Stelle zurück. Ein nie gespeicherter Plan hat keinen Hinweis zu [Revisionen](#revision). Ein wiederhergestellter Plan, den ein anderer Tab zeigt, hat zuerst den Hinweis zu [einem Plan in zwei Tabs](#other-tab).

## Revisionen {#revision}

Für jeden Plan behält der Browser die höchste Revision, die dieses Gerät gesehen hat. Dazu gehören ihr Tag und ob sie gespeichert, heruntergeladen oder geöffnet wurde. Er behält sie, nachdem eine Plandatei beim Öffnen übernommen wurde, und nach jedem Speichern. Für das Beispiel, einen nie gespeicherten Plan, ein Regelwerk und die Datei einer Kalenderquelle behält er keine.

Ein Hinweis unter der Werkzeugleiste sagt es, wenn der Plan nicht die höchste auf diesem Gerät gesehene Revision ist oder eine andere Fassung davon. Er blockiert nie: Der Plan öffnet sich und speichert wie ohne ihn. Der Hinweis sagt eins davon:

- Die Revision einer geöffneten Datei ist niedriger als die behaltene.
- Eine geöffnete Datei hat die behaltene Revision, mit anderem Inhalt.
- Eine wiederhergestellte Kopie baut auf einer niedrigeren Revision als der behaltenen auf, oder auf dieser Revision mit anderem Inhalt.
- Nach dem Speichern hat das Gerät schon die gespeicherte oder eine höhere Revision, mit anderem Inhalt.

Jeder Hinweis nennt die Revision des Plans, den Tag der behaltenen Revision und ob diese gespeichert, heruntergeladen oder geöffnet wurde. Die Hinweise zu einer niedrigeren Revision und nach dem Speichern nennen auch die behaltene Revision. Jeder endet mit {ui:toolbar.saveAs}, das dem Plan eine neue Kennung gibt.

- **Unbekannter Inhalt:** Ein Plan, der ohne seine fehlerhaften Teile oder mit einem von restlos vorgeschlagenen Teil eines Tages geöffnet wurde, gilt nie als anderer Inhalt.
- **Kein zweiter Hinweis:** Ein Plan, der seit dem Öffnen einen Hinweis gezeigt hat, bekommt nach dem Speichern keinen. Das gilt auch für einen geschlossenen Hinweis. Ein Hinweis, der vor seinem Erscheinen ging, zählt nicht. Speichern unter, ein anderer Plan und das Schließen fangen neu an. Bei der größten Revision gibt kein Speichern einen Hinweis.
- **Wann er erscheint:** sobald der Hauptbildschirm steht und kein Dialog offen ist. Solange ein Zeiger auf dem Kalender gedrückt ist oder eine Änderung läuft, wartet er. Eine ruhende Auswahl hält ihn nicht auf. Nach einem Wiederherstellen wartet er auf den Text der Hinweiszeile. Wenn er erscheint, scrollt das Fenster an seinen Anfang, und der Fokus bewegt sich nicht. Screenreader lesen seinen Text vor.
- **Wann er geht:** mit seiner Schaltfläche {ui:note.close}, mit einem erfolgreichen Speichern oder Speichern unter, mit einem anderen Plan und mit dem Schließen. Ein abgebrochenes oder gescheitertes Speichern behält ihn, Änderungen auch. Ein geschlossener Hinweis kommt beim nächsten Öffnen des Plans wieder.
- **Der Fokus:** Nach {ui:note.close} geht er auf {ui:toolbar.save} oder in der kompakten Werkzeugleiste auf {ui:toolbar.more}. Geht ein Hinweis mit dem Fokus in ihm, etwa nach {shortcut:save}, geht der Fokus ebenfalls dorthin. Eine gehaltene Taste, die einen Hinweis geschlossen hat, tut bis zum Loslassen nichts mehr. So drückt sie nicht {ui:toolbar.save}.

Auch ohne Hinweis können einer Datei Änderungen fehlen:

- Eine Datei mit höherer Revision, die anderswo aus einer älteren entstand, erhöht die behaltene Revision ohne Hinweis.
- Ein geteilter Ordner mit veraltetem Stand gibt keinen Hinweis auf einem Gerät, das die neuere Datei nie gesehen hat.
- Nach dem Leeren des Browserspeichers fängt die erste geöffnete Datei neu an, egal wie alt sie ist. Ohne den Speicher gibt es keine Hinweise.

Eine beschädigte oder bösartige Datei mit riesiger Revision erhöht die behaltene Revision für immer. Jede andere Datei dieses Plans ist dann niedriger, bis Speichern unter ihm eine neue Kennung gibt.

## Ein Plan in zwei Tabs {#other-tab}

Ein Hinweis unter der Werkzeugleiste sagt: Ein anderer Tab zeigte den Plan, als dieser Tab ihn öffnete. Er sagt, dass Änderungen aus dem einen Tab im anderen fehlen und dass Speichern sie überschreiben kann.

- **Wo er erscheint:** in jedem Tab, der eine Plandatei öffnet oder eine Wiederherstellungskopie wiederherstellt, während ein anderer Tab ihren Plan zeigt. Die Tabs, die den Plan vorher zeigten, bekommen keinen.
- **Welche Tabs:** Tabs, die sich den Speicher des Browsers teilen. In Firefox sind das die Tabs derselben Datei, in Chrome, Edge und anderen Chromium-Browsern die Tabs aller lokalen Dateien. Ein Browser ohne Web Locks zeigt keinen solchen Hinweis.
- **Wann er erscheint:** wie der Hinweis zu Revisionen, und nur solange kein solcher Hinweis fällig ist. Er wartet hinter einem, und Screenreader lesen ihn vor, wenn er erscheint. Ein fälliger Hinweis zu Revisionen nimmt seinen Platz ein.
- **Im Blick:** Erscheint er nach einem Öffnen, scrollt das Fenster an seinen Anfang. Folgt er auf einen Hinweis zu Revisionen, scrollt nichts. Der Fokus bewegt sich nicht.
- **Wann er geht:** mit seiner Schaltfläche {ui:note.close}, mit einem Hinweis nach dem Speichern, der erscheint, mit Speichern unter, mit einem anderen Plan und mit dem Schließen. Nach dem Hinweis nach dem Speichern kommt er nicht wieder. Speichern behält ihn, und was der andere Tab später tut, ändert ihn nicht. Das nächste Öffnen des Plans entscheidet neu.
- **Der Fokus:** wie beim Hinweis zu Revisionen.

## Abgelehnte Dateien {#refusals}

Eine abgelehnte Datei öffnet nichts. Der Dialog sagt in einem Satz, warum. {ui:open.ok} und Escape schließen ihn, und der Bildschirm bleibt, wie er war. Nach {ui:new.ways.ruleSet} führt {ui:open.ok} zurück zum Dialog Neuer Plan.

Die Gründe:

- eine Datei über 10 MB;
- eine Datei, die kein gültiges JSON ist; der Satz nennt die Zeile und die Spalte des Fehlers, wo sie bekannt sind;
- eine Datei, die keine Datei von restlos ist;
- eine Datei, die mit einer neueren Version von restlos erstellt wurde;
- eine Datei von restlos mit unbekannter Art;
- eine Datei mit Einstellungen; der Satz nennt, wo sie importiert wird: {ui:settings.open}, dann {ui:settings.import} ([Einstellungen importieren](settings#import));
- ein Regelwerk mit Teilen einer Plandatei;
- eine Datei, deren nötiger Teil fehlt oder ungültig ist; der Dialog listet auch jeden Fehler des Lesens auf, sodass sich die Datei in einem Durchgang reparieren lässt;
- eine Datei über einer Grenze, etwa mit einer zu langen Liste oder einem Planzeitraum über 36 Monate;
- nicht genau eine Datei beim Ablegen;
- eine Datei, die der Browser nicht lesen konnte;
- eine Datei, die wegen eines Fehlers in restlos nicht geöffnet werden konnte;
- eine Wiederherstellungskopie, deren Inhalt ein Regelwerk ist oder nicht zur Kopie passt.

Eine abgelehnte Wiederherstellungskopie bleibt erhalten. Der Dialog sagt das zuerst, dann warum. Bis die Seite neu lädt, bietet die Zeile der Kopie auf dem Startbildschirm dann {ui:restore.export} anstelle von {ui:restore.restore} an.

## Eine Wiederherstellungskopie der Datei {#recovery-copy}

Solange ein Plan ungespeicherte Änderungen hat oder nachdem er per Download gespeichert wurde, behält der Browser eine Kopie davon ([Wiederherstellungskopien](recovery)). Öffnet sich eine Plandatei und enthält eine Kopie desselben Plans etwas anderes, bietet eine Seite des Dialogs die Kopie an. Sie kommt nach der Liste, oder ohne Liste, bevor sich der Plan öffnet. {ui:open.ok} und {ui:open.openWithout} führen zu ihr.

- **Welche Kopien:** eine lesbare Kopie des Plans der Datei, die kein Tab zeigt. Sie baut auf der Revision der Datei oder einer späteren auf, und ihr Text unterscheidet sich von dem der Datei. Eine unveränderte heruntergeladene Kopie muss sich außerdem im Inhalt von der Datei unterscheiden. Bei der Revision der Datei muss restlos beide Inhalte kennen. Eine Kopie mit Änderungen kommt zuerst, dann die neueste.
- **Keine Seite:** nie für die Kopie des Plans auf dem Bildschirm und nie für eine in dieser Sitzung der Seite abgelehnte Kopie. Keine, solange Wiederherstellungskopien ausgeschaltet sind oder der Speicher des Browsers fehlt.
- **Welche Dateien:** nicht für ein Regelwerk, eine aus dem Dialog Neuer Plan gewählte Datei, die Datei einer Kalenderquelle oder das Beispiel.
- **Zu spät:** Dauert die Suche nach den Kopien zu lange, öffnet sich der Plan ohne die Seite. Die Kopie bleibt auf dem Startbildschirm.

Der Titel der Seite ist der der Datei. Die Seite sagt, von wann die Kopie ist, auf welcher Revision sie aufbaut und welche Revision die Datei hat. Bei einer heruntergeladenen Kopie der Revision der Datei fügt sie hinzu, dass beide dieselbe Revision, aber anderen Inhalt haben. Die Seite nennt den Namen der Kopie, wenn er sich von dem der Datei unterscheidet. Zuletzt sagt sie, dass die Kopie beim Öffnen der Datei bleibt und ob es weitere Kopien auf dem Startbildschirm gibt.

| Schaltfläche | Was sie tut |
| --- | --- |
| {ui:open.cancel}, und Escape | beendet das Öffnen wie {ui:open.cancel} beim Lesen; ein früheres {ui:prompt.dontSave} zählt nicht mehr |
| {ui:restore.page.file} | öffnet die Datei; die Kopie bleibt |
| die Schaltfläche zum Wiederherstellen | stellt die Kopie im selben Dialog wieder her: ihre Änderungen, bei einer heruntergeladenen Kopie die Kopie |

Mit Änderungen ist die Schaltfläche zum Wiederherstellen die Hauptschaltfläche und hat den Fokus. Bei einer heruntergeladenen Kopie hat ihn {ui:restore.page.file}.

- **Während sich die Kopie öffnet:** Jeder Ausweg außer dem Übernehmen der Kopie führt zurück zur Seite, mit dem Fokus auf {ui:restore.page.file}. Nach einer Ablehnung ist die Schaltfläche zum Wiederherstellen weg.
- **Weg:** Hat ein anderer Tab die Kopie inzwischen geöffnet, geändert oder gelöscht, sagt die Seite das anstelle ihrer Texte. Die Schaltfläche zum Wiederherstellen ist dann weg.
- **Nicht gelesen:** Lässt sich die Kopie nicht lesen, sagt die Seite, dass es nicht geklappt hat. Das Wiederherstellen lässt sich dann noch einmal versuchen.
- **Gehaltene Tasten und Doppelklicks:** Eine vom Drücken davor gehaltene Taste drückt nichts, bis sie losgelassen wird. Der zweite Klick eines Doppelklicks tut nichts.
- **Ein Fehler in restlos:** Bricht die Arbeit an der Datei wegen eines Fehlers ab, sagt der Dialog, dass die Datei nicht geöffnet werden konnte. Während sich die Kopie öffnet, führt der Weg zurück dorthin.
- **Der Plan davor** bleibt, bis die Datei oder die Kopie übernommen ist. Ein früheres {ui:prompt.dontSave} zählt bei beiden.

Nachdem eine Datei übernommen ist, wird jede Kopie mit genau dem Text der Datei gelöscht, außer sie hat sich inzwischen geändert. Die Kopie des Plans, den die Datei ersetzt hat, bleibt. Nach einem Wiederherstellen geschieht nichts davon. Das Öffnen einer heruntergeladenen Datei löscht auch ihre unveränderten heruntergeladenen Kopien. Das sind die Kopien ihres Plans mit derselben oder einer niedrigeren Revision und demselben Inhalt. Eine Kopie, die ein Tab zeigt, bleibt. Ausgenommen ist die Kopie des von der Datei ersetzten Plans. Ein Plan, der ohne seine fehlerhaften Teile oder mit einem vorgeschlagenen Teil geöffnet wurde, und ein neuer Plan löschen keine.
