<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Eigene PDF-Vorlage erstellen

Eine eigene Vorlage legt ein Blatt für Typst an, das Programm, das das PDF macht. Du schreibst sie mit Typst außerhalb von restlos. Dann lädst du sie auf der [Seite der Vorlagen](print#templates) des Dialogs {ui:print.title}. Typst ab Version 0.14 liest die Vorlagen.

## Startvorlage holen {#starter}

1. Öffne {ui:toolbar.print} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more}.
2. Öffne {ui:typ.heading} und drücke {ui:typ.templates}.
3. Drücke {ui:typ.starter}.

Du bekommst ein Typst-Projekt als `.zip`: `Startvorlage.zip` auf Deutsch, `Starter-template.zip` auf Englisch. Es enthält eine Vorlage für die Urlaubsübersicht mit Kommentaren in der Sprache der App. Dazu kommen die Daten der Urlaubsübersicht des Beispielplans.

Willst du stattdessen mit dem Jahresband oder den Monatskacheln beginnen, wähle das Blatt unter {ui:print.sheet}. Lade dann {ui:typ.zip} mit seiner eingebauten Vorlage herunter. Das Projekt enthält die Vorlage als `template-band.typ` oder `template-tiles.typ`.

## Auf deinem Rechner bearbeiten {#local}

1. Installiere das Programm Typst ab Version 0.14. Es liegt unter github.com/typst/typst.
2. Entpacke die `.zip` in einen neuen, leeren Ordner. Eine Vorlage kann jede Datei in ihrem Ordner lesen, über einen symbolischen Link auch Dateien außerhalb.
3. Starte in einem Terminal in diesem Ordner:

   ```sh
   typst watch plan.typ
   ```

   Typst macht `plan.pdf` und macht es nach jeder Änderung neu.
4. Öffne `plan.pdf` in einem PDF-Betrachter, der die Datei nach jeder Änderung neu lädt.
5. Ändere die Vorlage: die Datei, deren Name mit `template-` beginnt, etwa `template-starter.typ`. Ihre Kommentare markieren die Stellen zum Ändern mit `HIER ÄNDERN`, auf Englisch `CHANGE HERE`.
6. Lass Zeile 1, wie sie ist. In Zeile 2 änderst du nur den Namen nach `name=`. Er darf bis 200 Zeichen haben: Buchstaben, Ziffern, Leerzeichen, `.`, `_` und `-`.
7. Zeig die Daten dort, wo das Blatt sie braucht: in den geschweiften Klammern von `sheet`, wo auch die Aufrufe der Startvorlage stehen. Dort braucht ein Aufruf kein `#`. `rl-text` setzt den Text eines Felds, mit den Einstellungen von Typsts `text`:

   ```typst
   rl-text(data, "heading", size: 16pt)
   ```

   Ein Pfad verbindet Felder mit `.` und nennt die Einträge einer Liste mit ihrer Nummer ab 0, etwa `"overview.lines.0.days"`. Alle Felder stehen in der [Tabelle der Typst-Daten](typst-data#fields).
8. Für einen Text der Blätter, etwa die Fußnote der Urlaubsübersicht, nimm `rl-t` mit seinem Schlüssel aus den [Texten](typst-data#texts):

   ```typst
   rl-t(data, "sheet.overview.footnote")
   ```

Fehlt ein Feld, hält Typst an, und seine Meldung nennt den Pfad des Felds. Für die Daten deines eigenen Plans lade ein Projekt desselben Blatts mit {ui:typ.zip} herunter. Entpacke es in einen neuen Ordner und kopiere nur seine `data.json` in deinen Ordner.

## Auf typst.app bearbeiten {#typst-app}

Auf typst.app lädst du deinen Urlaub zu einem anderen Dienst hoch. In restlos selbst bleibt er auf deinem Gerät ([Datenschutz](privacy#plan)).

1. Melde dich bei typst.app an und lege ein leeres Projekt an.
2. Lade die entpackten Dateien des Projekts dort hoch.
3. Wähle `plan.typ` als Hauptdatei.
4. Ändere die Vorlage wie in den Schritten 5 bis 8 [auf deinem Rechner](#local).
5. Lade die geänderte Vorlagendatei, deren Name mit `template-` beginnt, aus dem Projekt auf deinen Rechner herunter.

Nimm für eine Vorlage das Projekt, nicht {ui:typ.one}. Die einzelne Datei enthält auch die Bibliothek und die Daten, und {ui:typ.load} nimmt sie nicht an.

## Vorlage in restlos laden {#load}

1. Drücke auf der [Seite der Vorlagen](print#templates) {ui:typ.load}.
2. Wähle die geänderte Vorlagendatei, etwa `template-starter.typ`. Wähle nicht `plan.typ`: restlos lehnt sie ab. Es sagt dir, die Datei daneben zu laden, deren Name mit `template-` beginnt.
3. Drücke {ui:dialog.back}. Wähle dann die Vorlage unter {ui:typ.template} in {ui:typ.heading} und drücke {ui:typ.download}.

Für ein [Regelwerk auf dem Bildschirm](rule-sets#edit) öffnet {ui:typ.templates} im Menü {ui:toolbar.ruleSet} die Seite der Vorlagen in einem eigenen Dialog, und die Vorlage kommt ins Regelwerk. restlos speichert die Vorlage im Plan und mit der Plandatei. Die Datei darf bis 512 KB haben. Ihre Daten-Version darf nicht neuer sein als die der App. Eine Vorlage einer älteren Daten-Version wird geladen. Sie ist aber unter {ui:typ.template} nicht wählbar und lässt sich nicht exportieren. Ein Plan hat bis 20 Vorlagen, eine 21. wird abgelehnt. Eine Vorlage mit dem Namen einer Vorlage im Plan ersetzt diese, wenn du {ui:typ.replace} drückst. Ihre Bilder bleiben.

Für ein Bild, etwa ein Logo, drücke {ui:typ.addImages} in der Zeile der Vorlage. Dort wählst du PNG-, JPEG- und SVG-Bilder, jedes bis 1 MB und alle zusammen bis 2 MB. Die Zeile zeigt den Schlüssel jedes Bilds, den die Vorlage liest:

```typst
rl-image(data, "logo.png", width: 3cm)
```

Ohne das Bild zeichnet `rl-image` einen Rahmen mit dem Schlüssel darin. {ui:typ.exportProject} lädt ein Projekt mit der Vorlage, ihren Bildern und den Daten des gezeigten Plans herunter.

## Über ein Formular deines Arbeitgebers legen {#overlay}

Eine Vorlage kann die Daten auch über ein Formular legen, das du als PDF hast. Laut Typsts Dokumentation nimmt Typst ab 0.14 eine PDF-Seite als Bild. Der Hintergrund einer Seite (`background`) liegt dort hinter ihrem Inhalt. Außerdem darf das PDF laut Dokumentation kein Passwort haben.

1. Kopiere das Formular in den Ordner des Projekts, etwa als `formular.pdf`.
2. Ersetze in der Vorlage die Zeile `set page(…)` der Startvorlage durch diese. Sie setzt die Seite ohne Rand, das Formular dahinter und ein Raster von 10 mm darüber:

   ```typst
   set page(paper: "a4", margin: 0mm, background: image("formular.pdf", width: 100%), foreground: rl-debug-grid())
   ```

   `image` nimmt die erste Seite des PDFs. Für eine andere Seite ergänze `page:` mit ihrer Nummer, etwa `page: 2`.
3. Entferne den Inhalt der Startvorlage zwischen `set text(…)` und `body`: die Überschrift, den Namen, den Zeitraum, Personalnummer und Abteilung, die Tabelle, die Summe und die Unterschriften. Behalte `rl-check`, `set text(…)` und `body`.
4. Setze jedes Feld mit Typsts `place` auf das Formular. Laut Typsts Dokumentation setzt `place` das Feld in den Textbereich der Seite, dorthin, wo seine Ausrichtung es sagt, und `dx` und `dy` verschieben es von dort. Mit `top + left` und ohne Rand ist das die obere linke Ecke der Seite. Lies `dx` und `dy` am Raster ab:

   ```typst
   place(top + left, dx: 40mm, dy: 30mm, rl-text(data, "overview.name"))
   ```

   Die Zahlen sind nur ein Beispiel.
5. Sitzt jedes Feld richtig, entferne `foreground: rl-debug-grid()`.

restlos speichert kein PDF mit einer Vorlage, nur Bilder der Typen `.png`, `.jpg`, `.jpeg` und `.svg`. Seine Downloads enthalten keine andere Datei aus deinem Ordner, also auch nicht `formular.pdf`. Für den Weg zurück nach restlos:

1. Speichere ein Bild des Formulars in einem dieser Typen, bis 1 MB, etwa als `formular.png`.
2. Lies es in der Zeile `set page(…)` mit `rl-image` statt mit `image`:

   ```typst
   background: rl-image(data, "formular.png", width: 100%)
   ```

3. Lade die Vorlage und füge dann das Bild mit {ui:typ.addImages} in ihrer Zeile hinzu.
4. Die `data.json` in deinem Ordner hat kein `formular.png`. Das PDF in deinem Ordner zeigt deshalb einen Rahmen mit dem Schlüssel statt des Formulars. Für ein Projekt mit dem Bild drücke {ui:typ.exportProject} in der Zeile der Vorlage.
