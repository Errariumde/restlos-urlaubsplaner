<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Datenschutz

restlos braucht kein Konto und hat kein Tracking. Es greift nicht auf das Netz zu: Die Seite lädt nichts und sendet nichts.

## Wo der Plan liegt {#plan}

Ein Plan bleibt im Browser und in den Dateien, die aus restlos gespeichert werden. Nichts davon verlässt das Gerät.

## Was der Browser speichert {#browser}

Der Browser speichert drei Dinge für restlos, aber keine Cookies:

- **Geräte-Einstellungen:** die Einstellungen, die in {ui:settings.title} geändert wurden, etwa die Sprache. Sie gelten auf diesem Gerät, nicht in der Plandatei.
- **Revisionsdaten:** für jeden gespeicherten oder geöffneten Plan seine Kennung, Revision, Datum und eine Prüfsumme, nicht der Inhalt. Sie dienen der Warnung vor einer älteren Datei. Sie lassen sich in den Einstellungen des Browsers löschen.
- **Wiederherstellungskopien:** eine Kopie eines Plans, solange er ungespeicherte Änderungen hat. Nach dem Speichern per Download bleibt die Kopie, bis die heruntergeladene Datei geöffnet wird. Speichern in die Datei selbst löscht die Kopie.

Das Ausschalten von {ui:settings.recoveryCopies} in {ui:settings.title} löscht alle Wiederherstellungskopien, und es entstehen keine neuen. Der Browser kann Kopien löschen, und in einem privaten Fenster gehen sie mit dem Fenster verloren. Sicher ist nur die Datei.

## Chrome und Edge {#chrome-and-edge}

In Chrome, Edge und anderen Chromium-Browsern können andere HTML-Dateien vom Computer lesen, was der Browser für restlos speichert. Das gilt, wenn restlos als Datei vom Computer geöffnet ist.
