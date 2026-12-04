<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# In Firefox die alte Datei überschreiben

Firefox gibt restlos keinen Zugriff, um in eine geöffnete Datei zu schreiben. Darum lädt {ui:toolbar.save} eine neue Datei in den Download-Ordner herunter, unter dem Namen mit der neuen Revision, etwa `Plan.rev3.urlaub.json`. Sobald eine Einstellung von Firefox eingeschaltet ist, fragt Firefox bei jedem Download, wohin er gespeichert wird. Dann kannst du die alte Datei wählen und überschreiben. Die Schritte folgen Firefox 153 ESR und Firefox 161.

## Einstellung einschalten

1. Öffne in Firefox das Anwendungsmenü mit der Schaltfläche `Anwendungsmenü öffnen`. Wähle `Einstellungen`.
2. Wähle in der Seitenleiste die Kategorie `Downloads`.
3. Kreuze unter `Alle Dateien in folgendem Ordner abspeichern:` das Kästchen `Jedes Mal nachfragen, wo eine Datei gespeichert werden soll` an.

## Über die alte Datei speichern

1. Drücke in restlos {ui:toolbar.save} oder {shortcut:save}.
2. Geh im Speicherdialog von Firefox in den Ordner der geöffneten Datei.
3. Wähle diese Datei und bestätige, dass sie ersetzt wird.

Die Datei enthält dann den Plan mit der neuen Revision, unter ihrem alten Namen. Es zählt die Revision in der Datei, nicht der Name der Datei. Ohne die Einstellung legt jedes {ui:toolbar.save} eine neue Datei in den Download-Ordner.

restlos zählt einen Download sofort als gespeichert. Brichst du den Speicherdialog von Firefox ab, speichert Firefox keine Datei, aber restlos zeigt den Plan weiter als heruntergeladen. Drücke dann noch einmal {ui:toolbar.save}.
