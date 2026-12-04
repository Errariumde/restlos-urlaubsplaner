<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst-Daten

Die Daten, die eine [Typst-Vorlage](typst-templates) liest, sind ein JSON-Objekt für ein gedrucktes [Blatt](print#sheets), mit seinen Texten in der Sprache der App. Der Typst-Download schreibt sie in die einzelne `.typ`-Datei oder als `data.json` in das Projekt ([Drucken](print#typst)).

- **Ein Blatt:** Die Daten enthalten, was das gewählte Blatt zeigt, nicht mehr. Die Daten der Urlaubsübersicht enthalten die gedruckten Zeiträume, die Zeilen für nicht gedruckte Zeiträume, die Summe, den Kontingentblock, den Namen, das Datum und die Unterschriften. Die Daten eines Wandblatts enthalten die Tage des Zeitraums mit ihren Markierungen, Feiertagen und gedruckten Kalenderquellen, die Legende, die Optionen und, bei eingeschaltetem Schalter, die Kontingentzeile.
- **Dieselben Zahlen:** Die Markierungen, Beträge und Sätze kommen von derselben Stelle wie die der Blätter im Browser, so stimmen Papier und Typst überein.
- **Version:** `api` ist `1`. Eine Vorlage prüft sie, bevor sie ein Feld liest.
- **Änderungen:** Ein hinzugefügtes Feld behält die Version. Ein Feld, das umbenannt oder entfernt wird oder seine Bedeutung ändert, erhöht sie.

## Formen {#shapes}

- **Datum:** `{iso, text}`, z. B. `{"iso": "2027-05-14", "text": "14.05.2027"}`. `iso` ist das ISO-Datum, `text` das Datum in der Sprache der Daten in der Zahlenform der Blätter, auf Englisch `14/05/2027`.
- **Betrag:** `{units, text}`, z. B. `{"units": 2160, "text": "4½"}`. `units` ist eine ganze Zahl, 480 je Tag; sie kann negativ sein, wo das Feld es sagt. `text` ist der Betrag, wie die App Tage schreibt.
- **Sätze:** Ein Feld `text` enthält den Satz des Blatts für sein Objekt, und `overview.stand` den Satz des Blatts mit dem Datum, `Stand: 14.05.2027`. Sie sind in der Sprache der Daten, so braucht eine Vorlage keinen eigenen Satz. `texts` enthält keinen mit Daten gefüllten Satz.
- **Sicherer Text:** Jeder Text aus dem Plan oder aus den Feldern des Druckdialogs, also die Überschrift, der Name und die Namen von Feiertagen und Kalenderquellen, wird sicher gemacht. Einzelne Surrogate werden zu U+FFFD, Steuerzeichen und bidirektionale Steuerzeichen fallen weg, und jede Folge von Zeilenumbrüchen und Tabulatoren wird ein Leerzeichen. Leerraum am Anfang und am Ende fällt weg, und höchstens 100 Codepunkte bleiben.
- **Leer:** Ein Text ohne Inhalt ist `""`, er fehlt nie. Die Kontingentzeile eines Wandblatts mit ausgeschaltetem Schalter ist `null`.

## Texte {#texts}

`texts` enthält die Texte der Blätter in der Sprache der Daten, nach dem Schlüssel des Textkatalogs der App:

- **Bezeichnungen:** jede feste Bezeichnung, die die Blätter verwenden, unter ihrem Schlüssel: die Buchstaben der Markierungen (`sheet.mark.*`), `sheet.legend.off`, `sheet.overview.gap`, `sheet.overview.footnote` und `calendar.weekShort`.
- **Auswahlwerte:** Eine `select`-Meldung, die ihren Text nach einem Wert wählt, wird je Wert als `{key}.{value}` aufgelöst: `sheet.overview.col.from` bis `.left`, `sheet.overview.kind.leave` und `.mandatory` sowie `sheet.overview.sign.name`, `.substitute`, `.signature` und `.manager`.
- **Nummern:** `sheet.week.1` bis `sheet.week.53` sind die Bezeichnungen der Kalenderwochen, z. B. `KW 23`.
- **Namen:** `sheet.weekday.1` (Montag) bis `.7` und `sheet.month.1` bis `.12`, in der Sprache der Daten. `sheet.name.overview`, `.band` und `.tiles` nennen die Blätter ohne ihr Papier.
- **Prüfungen:** `typ.check.sheet`, `typ.check.field` und `typ.check.api` behalten ihre Platzhalter `{sheet}`, `{path}`, `{api}` und `{data}`, die die Hilfsbibliothek `restlos.typ` füllt. Sie sind die einzigen Texte mit Platzhaltern, und sie haben kein `plural` und kein `select`.

## Bilder {#images}

- **Eingebaute Vorlagen:** `images` ist `{}`.
- **Einträge:** Der Schlüssel eines Bilds verweist im Projekt auf `{path: "images/{key}"}` und in der einzelnen Datei auf `{base64: "…"}`.

## Felder {#fields}

Die Tabelle nennt jedes Feld der Daten. Ein Pfad verbindet Felder mit `.`, die Einträge einer Liste mit `[]` und die Einträge einer Zuordnung mit `{key}`. Ein Typ `list[…]` oder `map[…]` nennt den Typ seiner Einträge, und `| null` kennzeichnet ein Feld, das `null` sein kann. `date` und `amount` sind die [Formen](#shapes), `image` ist ein Eintrag der [Bilder](#images).

{typst:fields}
