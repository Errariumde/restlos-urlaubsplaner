<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Urlaub in deinen Kalender bringen

Der Dialog {ui:ics.title} exportiert deinen Urlaub als [Kalenderdatei](calendar-file) (`.ics`), die eine Kalender-App importiert. Ein Import ist keine Synchronisation. Änderst du den Plan, behält der Kalender die Termine, die er importiert hat. Ein Tag, den du aus dem Plan löschst, bleibt im Kalender, bis du ihn von Hand entfernst. Manche Apps legen Termine ein zweites Mal an, wenn du eine Datei noch einmal importierst.

## In einen eigenen Kalender importieren {#separate-calendar}

Dieser Weg funktioniert in jeder Kalender-App.

1. Wurde der Plan nie gespeichert, speichere ihn zuerst. Sein erstes Speichern gibt allen seinen Terminen andere Kennungen.
2. Öffne {ui:toolbar.exportIcs} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more}.
3. Drücke {ui:ics.export}. Die Datei wird heruntergeladen, etwa `Urlaub_2027.ics`.
4. Lege in deiner Kalender-App einen neuen Kalender nur für den Urlaub aus restlos an.
5. Importiere die Datei in diesen Kalender.

Nach jeder Änderung des Plans:

1. Lösche den Kalender von restlos in deiner Kalender-App: den Kalender selbst, nicht nur seine Termine.
2. Lege ihn neu an.
3. Exportiere den Plan noch einmal und importiere die neue Datei in den neuen Kalender.

Leere den Kalender nicht nur. Gelöschte Termine können ihre Kennungen weiter blockieren. Nextcloud behält gelöschte Termine in einem Papierkorb, und Google überspringt Berichten zufolge die Kennung eines vorher gelöschten Termins. Ob der Papierkorb von Nextcloud einen neuen Import blockiert, ist nicht getestet.

## Über einen Freigabelink abonnieren {#subscription}

Statt die Datei zu importieren, kann eine Kalender-App sie über einen Link abonnieren. Sie holt die Datei dann von Zeit zu Zeit neu. Mit Nextcloud:

1. Verschiebe die heruntergeladene Datei in einen Ordner, den Nextcloud synchronisiert.
2. Teile die Datei in Nextcloud mit einem öffentlichen Link.
3. Abonniere im Kalender von Nextcloud diesen Link, mit `/download` an seinem Ende.

Exportiere den Plan nach einer Änderung noch einmal und verschiebe die neue Datei an die Stelle der alten in diesen Ordner. Ein Abonnement im Kalender von Nextcloud ist schreibgeschützt.

Der Link ist öffentlich: Jeder, der ihn hat, sieht deine Urlaubstage, also gib ihn nur deinen Kalender-Apps.

Der Kalender von Nextcloud lehnt ein Abonnement von einem Rechner im lokalen Netz ab, außer die Administration erlaubt es.

## Was jede App tut {#apps}

Nichts davon wurde mit Dateien von restlos getestet. Es stammt aus Dokumentation, Spezifikationen und Code der Apps, gelesen im Oktober und November 2026. Eine App, die Termine über ihre Kennung aktualisiert, zeigt einen geänderten Tag trotzdem doppelt, alt und neu: restlos gibt einem geänderten Tag eine andere Kennung.

- **Thunderbird:** Es aktualisiert beim Import nie einen vorhandenen Termin. Laut seinem Code lehnt es einen Termin ab, dessen Kennung der Kalender schon enthält, und bricht den Import dort ab. Den Link eines Abonnements trägst du in Thunderbird von Hand ein.
- **Nextcloud:** Sein Import im Browser lehnt Termine ab, deren Kennung der Kalender schon enthält, und fügt nur die neuen hinzu. Nextcloud Calendar 6.7.0 ergänzt mit Nextcloud 34.0.5 oder neuer den Schalter `Bestehende Termine überschreiben` im Import, anfangs aus. Laut seinem Code ersetzt er passende Termine, statt sie zu überspringen. Ein gelöschter Termin bleibt in der Grundeinstellung 30 Tage im Papierkorb. Ein Abonnement wird laut dem Administrationshandbuch von Nextcloud in der Grundeinstellung einmal am Tag aktualisiert, laut dem Benutzerhandbuch einmal in der Woche. Unter Android gibt DAVx5 die Abonnements von Nextcloud an ICSx5 weiter.
- **Google Kalender:** Laut der Hilfe von Google importiert er in deinen Hauptkalender, außer du wählst einen anderen. Er nimmt Dateien bis 1 MB. Berichten zufolge aktualisiert er bei einem neuen Import Termine über ihre Kennung, behält aber die Tage, die die Datei nicht mehr hat.
- **Outlook:** Das klassische Outlook legt die Termine ein zweites Mal an, wenn du in einen vorhandenen Kalender importierst. Laut der Spezifikation von Microsoft öffnen das klassische Outlook und das neue Outlook für Windows die Datei als neuen Kalender. Laut der Hilfe von Microsoft importieren Outlook.com und Outlook im Web in einen Kalender deiner Wahl und aktualisieren importierte Termine nicht. Ein Abonnement aktualisieren sie etwa alle 3 Stunden bei einem privaten Konto und etwa alle 6 Stunden bei einem Geschäfts- oder Schulkonto. Eine Aktualisierung kann aber länger als 24 Stunden dauern.
- **Apple Kalender:** Er aktualisiert beim Import keine Termine. Laut der Anleitung von Apple kannst du für die Termine einen neuen Kalender anlegen und ihn für den Import wählen.

## Ein Kalender mit Kolleginnen und Kollegen

Importieren Kolleginnen und Kollegen ihren Urlaub in einen gemeinsamen Kalender, braucht jede Person einen eigenen Plan. Eine im Dateimanager kopierte Plandatei behält ihre Kennung. Das gilt auch, wenn du sie einer anderen Person gibst und diese sie speichert. Ihre Termine können dann dieselben Kennungen haben wie deine. Gib darum das Regelwerk deines Arbeitgebers weiter (`.regeln.json`), nicht deine Plandatei ([Regeln des Arbeitgebers als Regelwerk weitergeben](share-rules)). Jede Person legt daraus mit {ui:new.ways.ruleSet} im Dialog [Neuer Plan](new-plan#rule-set) einen eigenen Plan an.
