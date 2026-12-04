<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Wiederherstellungskopien

Solange ein Plan ungespeicherte Änderungen hat oder nachdem er per Download gespeichert wurde, behält der Browser eine Kopie davon. Jeder Plan auf dem Bildschirm außer dem Beispiel hat eine eigene Kopie. Diese Seite beschreibt die Kopien auf dem Startbildschirm, wie sie wiederhergestellt, als Datei gesichert und verworfen werden und wie sie ausgeschaltet werden.

- **Speichern:** Ein Speichern in die Datei löscht die Kopie. Ein Speichern per Download behält den heruntergeladenen Text als unveränderte Kopie.
- **Tab geschlossen:** Die Kopie bleibt, wenn der Tab schließt, die Seite neu lädt oder der Browser abstürzt. Was {ui:prompt.dontSave} mit ihr tut, steht unter [Ungespeicherte Änderungen](files#unsaved).
- **Zwei Tabs mit einem Plan** behalten zwei Kopien, und jeder löscht nur seine eigene.
- **Das Ausschalten der Kopien** löscht sie alle ([Wiederherstellungskopien](settings#recovery)).

Der Browser kann Kopien löschen, und in einem privaten Fenster gehen sie mit dem Fenster verloren. Das Öffnen einer Datei, zu deren Plan es eine Kopie mit anderem Inhalt gibt, kann diese Kopie anbieten ([Eine Wiederherstellungskopie der Datei](files#recovery-copy)).

## Auf dem Startbildschirm

Der Startbildschirm listet die Kopien, die kein Tab hält. Seine Statuszeile, ein Absatz unter dem Untertitel, sagt, was mit ihnen geschah. Ohne Kopien, solange die Kopien aus sind, und ohne den Speicher des Browsers zeigt sich nichts davon.

- **{ui:restore.title}:** ein Teil über den Schaltflächen, für Kopien mit Änderungen und für Kopien, die sich nicht lesen lassen. Die neueste kommt zuerst, und Kopien mit unbekannter Zeit kommen zuletzt. Zwei Kopien zeigen sich, und eine Schaltfläche zeigt den Rest. Ab zwei Kopien mit Änderungen sagt die Einleitung, dass sich eine weitere Kopie in einem neuen Tab öffnet.
- **Die heruntergeladenen Pläne:** unter den Schaltflächen die unveränderten Kopien von Downloads, hinter einer Schaltfläche zum Aufklappen, die zuerst zu ist. Ab zwei folgt {ui:restore.discardAll} auf die Liste.
- **Das Kästchen {ui:restore.off}:** folgt mit jeder Kopie, solange die Kopien an sind ([Die Kopien ausschalten](#off)).
- **In Chrome, Edge und anderen Chromium-Browsern** sagt auf einer als Datei geöffneten Seite ein letzter Satz, dass andere vom Computer geöffnete HTML-Dateien diese Kopien lesen können.

Höchstens 100 Kopien stehen in der Liste: die mit Änderungen und die unlesbaren vor den unveränderten Downloads, jeweils die neueste zuerst. Die übrigen kommen, sobald es weniger sind. Solange die Seite sichtbar ist, wird die Liste wieder gelesen, wenn ein anderer Tab eine Kopie verwirft, löscht, wiederherstellt oder freigibt, wie beim Schließen des Plans. Sie wird auch wieder gelesen, wenn die Seite sichtbar wird, wenn die Kopien ein- oder ausgeschaltet werden oder ihr Speicher sich ändert, und nach einem Wiederherstellen oder Verwerfen.

### Die Zeile einer Kopie

Eine Zeile hat den Namen der Kopie als Überschrift, oder {ui:restore.noName} ohne brauchbaren Namen. Ihre Zeilen und Schaltflächen hängen von der Kopie ab:

| Kopie | Zeilen | Schaltflächen |
| --- | --- | --- |
| mit Änderungen | die Zeit der letzten Änderung; dass sie nie gespeichert wurde, oder die Revision, seit der sie geändert ist | {ui:restore.restore}, {ui:restore.discard} |
| unveränderter Download | ihre Zeit und ihre Revision als heruntergeladen | {ui:restore.restore}, {ui:restore.discard} |
| von einer neueren Version oder beschädigt | die Zeit der letzten Änderung; dass sie von einer neueren Version von restlos stammt oder dass sie beschädigt ist | {ui:restore.export}, {ui:restore.discard} |

- **Abgelehnt:** Eine Kopie, deren Wiederherstellen in dieser Sitzung der Seite abgelehnt wurde, ist eine Zeile der letzten Art.
- **Eine höhere Revision:** Hat dieses Gerät eine höhere Revision eines Plans gesehen als die, auf der seine Kopie beruht, und wurde der Plan der Kopie schon gespeichert, sagt eine Zeile das ([Revisionen](files#revision)). Bei einer Kopie mit Änderungen hat die Zeile ein Warnzeichen und den Rat, den Plan zu prüfen.
- **Keine Schaltfläche:** Die Schaltflächen der Zeilen und das Kästchen tun nichts, während sich etwas öffnet, ein Speichern oder ein Export läuft, eine Frage vorbereitet wird oder ein Dialog sich zeigt.
- **Gehaltene Tasten und Doppelklicks:** Eine Taste, die vom Druck einer Schaltfläche gehalten wird, drückt nichts, bis sie losgelassen wird. Der zweite Klick eines Doppelklicks sichert keine zweite Datei.

## Eine Kopie wiederherstellen

{ui:restore.restore} öffnet den Plan der Kopie in dem Dialog, der Dateien öffnet, in denselben Schritten ([Eine Datei öffnen](files#open)). Mit ungespeicherten Änderungen fragt es zuerst ([Ungespeicherte Änderungen](files#unsaved)). Es tut nichts, während sich eine Datei oder eine Kopie öffnet, ein Speichern läuft, die Frage nach ungespeicherten Änderungen oder der Dialog [Neuer Plan](new-plan) sich zeigt oder das Beispiel sich öffnet.

- **Der Plan auf dem Bildschirm** bleibt, bis die Kopie angenommen ist.
- **Weg:** Hält ein anderer Tab die Kopie, oder ist die Kopie nicht mehr die, die die Zeile zeigte, schließt der Dialog, und die Statuszeile des Startbildschirms sagt das. Lässt sich die Kopie nicht lesen, schließt der Dialog ebenfalls, und die Statuszeile des Startbildschirms sagt, dass es nicht geklappt hat. Die Kopie bleibt in beiden Fällen.
- **Jeder Weg hinaus** lässt die Kopie, wie sie ist, etwa Abbrechen oder Escape bei jedem Schritt, eine Ablehnung oder ein Fehler.
- **Abgelehnt:** Der Dialog sagt, dass die Kopie erhalten bleibt, dann warum ([Abgelehnte Dateien](files#refusals)). Bis die Seite neu lädt, bietet ihre Zeile dann {ui:restore.export} an.
- **Danach:** Eine wiederhergestellte Kopie mit Änderungen gilt als geändert, eine heruntergeladene ohne Änderungen bis zu ihrer ersten Änderung als unverändert. Eine Änderung schreibt die Kopie neu. Ein ohne seine kaputten Teile wiederhergestellter Plan lässt die Kopie, wie sie war, und eine Änderung schreibt eine eigene Kopie.

## Eine Kopie als Datei sichern

{ui:restore.export} lädt den Text des Plans als `restlos-{name}.urlaub.json` herunter. Eine Kopie ohne den Text eines Plans wird ganz heruntergeladen, als `restlos-{name}.json`. Ohne brauchbaren Namen beginnt der Name der Datei mit `restlos-kopie`. Die Kopie bleibt, und die Statuszeile des Startbildschirms sagt, dass sie heruntergeladen wurde. Eine Kopie, die sich nicht als Text schreiben lässt, hat kein {ui:restore.export}.

## Verwerfen {#discard}

{ui:restore.discard} in einer Zeile und {ui:restore.discardAll} unter den heruntergeladenen Plänen fragen zuerst in einem Dialog. Seine Schaltflächen sind {ui:dialog.cancel}, mit dem Fokus, und die Schaltfläche, die verwirft. Keine ist die Hauptschaltfläche. Escape tut, was {ui:dialog.cancel} tut. Der Text nennt die Kopie und ihre Zeit, oder die heruntergeladenen Pläne, und sagt, dass verloren geht, was nur in ihnen steht.

- **Was gelöscht wird:** die Kopien, um die es in der Frage geht, so wie ihre Zeilen sie zeigten. Eine Kopie, die ein Tab hält oder die sich inzwischen geändert hat, bleibt. {ui:restore.discardAll} gilt den Downloads, die sich beim Drücken zeigten.
- **Während es läuft,** sind die Schaltflächen nicht verfügbar, und Escape tut nichts.
- **Weg:** Sind inzwischen alle Kopien der Frage weg, schließt der Dialog, und die Statuszeile des Startbildschirms sagt das. Geht der Speicher verloren, sagt sie, dass es nicht geklappt hat.
- **Danach:** Die Statuszeile des Startbildschirms sagt, wie viele Kopien verworfen wurden. Nach {ui:restore.discardAll} fügt sie hinzu, wie viele offen oder geändert sind und bleiben und wie viele sich nicht löschen ließen.

## Die Kopien ausschalten {#off}

Das Kästchen {ui:restore.off} folgt mit jeder Kopie auf die Listen, solange die Kopien an sind. Hat eine neuere Version von restlos den Schalter gespeichert, fehlt das Kästchen, und die Zeilen bleiben.

Ein Druck fragt zuerst, in einem Dialog mit der Frage der Einstellungen ([Die Frage vor dem Ausschalten](settings#recovery)). Sein Titel ist {ui:settings.recoveryOff}. Der Text, die Kopien, die er zählt, das Warten, nachdem mehr Kopien gefunden wurden, und die Meldung sind dieselben. Das Kästchen bleibt nicht angekreuzt.

Der Text sagt, wie viele Kopien der Browser hat, dass sie gelöscht werden und dass keine neuen angelegt werden. Er fügt hinzu, dass Änderungen, die nur in ihnen stehen, endgültig verloren gehen und dass offene Pläne und gespeicherte Dateien bleiben, wie sie sind. Er zählt jede Kopie des Browsers, auch die anderer Tabs, beschädigte und die einer neueren Version.

- **{ui:dialog.cancel}:** hat den Fokus. Die Schaltfläche und Escape ändern nichts und schließen die Frage.
- **{ui:settings.recoveryOff.confirm}:** schaltet die Kopien aus und löscht sie alle, in einem Schritt. Die Statuszeile des Startbildschirms sagt das dann, und die Überschrift des Startbildschirms erhält den Fokus.
- **Keine der beiden Schaltflächen** ist die Hauptschaltfläche.
- **Inzwischen mehr Kopien:** Nichts ändert sich. Der Text zählt sie mit, der Dialog sagt das, und der Fokus bleibt auf der Schaltfläche. Ein Druck zählt 1 Sekunde später wieder. Eine Taste, die schon vorher gedrückt war, zählt erst nach dem Loslassen.
- **Ein Fehlschlag** ändert nichts, und eine Meldung erhält den Fokus. Ein Fehlschlag beim Druck selbst, bevor die Frage sich zeigt, ändert nichts, und die Statuszeile des Startbildschirms sagt das.
- **Während es läuft,** sind die Schaltflächen nicht verfügbar, und Escape tut nichts.
- **Ein anderer Tab,** der die Kopien ausschaltet, schließt die Frage, und die Statuszeile des Startbildschirms sagt, dass die Kopien ausgeschaltet sind.
- **Eine neuere Version:** Wird inzwischen ein Schalter einer neueren Version gefunden, sagt die Statuszeile des Startbildschirms, dass diese Version keine Kopien behält.
- **Keine Kopie mehr:** Ist keine Kopie mehr da, schaltet ein Druck auf das Kästchen die Kopien ohne die Frage aus. Nimmt ein anderer Tab die letzte Kopie, während die Frage sich zeigt, bleibt die Frage, und {ui:settings.recoveryOff.confirm} schaltet die Kopien aus.
- **Der Speicher verloren:** Die Frage schließt.

{ui:settings.recoveryCopies} in {ui:settings.title} schaltet die Kopien wieder ein ([Wiederherstellungskopien](settings#recovery)).
