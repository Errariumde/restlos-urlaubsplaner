<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Drucken

Der Dialog {ui:print.title} druckt ein Blatt des Plans auf dem Bildschirm über den Druck des Browsers. {ui:toolbar.print} im Menü {ui:toolbar.file} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} öffnet ihn. Der Druck des Browsers braucht kein weiteres Programm. Sein „Als PDF speichern“ macht ein PDF des Blatts.

Der Dialog enthält in dieser Reihenfolge: die Wahl des [Blatts](#sheets), die [Einstellungen des gewählten Blatts](#options), einen Hinweis zum Druck des Browsers, den [Typst-Teil](#typst) und die Aktionen {ui:dialog.close} und {ui:print.submit}. Der Hinweis sagt, dass „Als PDF speichern“ im Druckdialog des Browsers ein PDF macht. Er sagt auch, dass dessen Kopf- und Fußzeilen besser ausgeschaltet sind. Auf Englisch fügt er hinzu, dass die A4-Blätter auf Letter-Papier „scale to fit“ brauchen.

Beim Öffnen bekommt der Titel des Dialogs den Fokus. Eine Änderung einer Angabe bewegt den Fokus nie. {ui:dialog.close} und Escape schließen den Dialog. Der Fokus geht zurück auf {ui:toolbar.file} oder {ui:toolbar.more}.

Die Angaben bleiben, solange ihr Plan auf dem Bildschirm ist. Das sind die Überschriften, wie sie getippt wurden, eine für die Urlaubsübersicht und eine für beide Wandblätter. Dazu kommen der Name, die vom Blatt genommenen Zeiträume und die Zeilen für Unterschriften. Ebenso bleiben die Schalter der Wandblätter und ob der Typst-Teil offen ist, mit seiner Ausgabe. Sie beginnen neu, wenn ein anderer Plan erscheint. Eine nicht getippte Überschrift folgt der Sprache der App. Die Angaben werden nicht gespeichert, auch der Name nicht.

## Blätter {#sheets}

{ui:print.sheet} ist eine Wahl aus drei Blättern, jedes mit einer Beschreibung in einer Zeile. Die Einstellungen danach wechseln mit dem Blatt.

- **{ui:sheet.name.overview}:** A4 hoch. Eine Tabelle des angerechneten Urlaubs des Plans, eine Zeile je Zeitraum einer Art.
- **{ui:sheet.name.band}:** A4 quer. Die Tage des Plans in einer Spalte je Monat.
- **{ui:sheet.name.tiles}:** A4 hoch. Die Tage des Plans in einer Kachel je Monat.

Der Dialog öffnet mit dem Blatt, das zuletzt aus dem Dialog für den Plan auf dem Bildschirm gedruckt oder mit Typst heruntergeladen wurde. Ohne ein solches öffnet er mit dem Blatt der Ansicht: den Monatskacheln in der Ansicht der Monatskacheln, dem Jahresband in der Ansicht der Monatsspalten. Ein gewähltes, nicht gedrucktes Blatt gilt, bis der Dialog schließt. Ein Druck oder ein Download macht das Blatt erst zur Vorgabe, wenn er gelaufen ist. Ein Druck oder Download, der scheitert, lässt die Vorgabe, wie sie war.

Die Blätter drucken in ihren hellen Farben, gleich in welchem Modus und mit welchen erzwungenen Farben. Keine Markierung braucht eine Hintergrundfarbe: Text, Rahmen und Füllungen drucken auch mit ausgeschalteten Hintergrundgrafiken des Browsers.

### Die Urlaubsübersicht

Das Blatt hat einen Kopf, eine Tabelle und unter der Tabelle die Summe, den Kontingentblock und eine Fußnote. Seine Markierungen sind Text und Linien, nie nur Farbe.

- **Kopf:** die Überschrift; der Name, wenn einer getippt ist; der Zeitraum des Plans, wie die Werkzeugleiste ihn zeigt; und das heutige Datum.
- **Zeiträume:** Ein Zeitraum ist eine Folge von Tagen des Planzeitraums mit angerechnetem Urlaub einer Art, eigenem Urlaub oder Pflichturlaub. Die Folge überbrückt Tage, deren Soll 0 ist. Jeder andere Tag des Planzeitraums beendet sie. Ein Zeitraum, der über den Rand des Planzeitraums reichen würde, endet dort.
- **Erster und letzter Tag:** der erste und der letzte Tag der Folge mit angerechnetem Urlaub ihrer Art. Die überbrückten Tage davor und danach gehören nicht zum Zeitraum.
- **Arten:** Urlaub aus anderem Plan ist in keinem Zeitraum. Ein Tag mit angerechnetem Urlaub beider Arten ist in je einem Zeitraum jeder Art.
- **Reihenfolge:** nach dem letzten Tag, dann nach dem ersten Tag, dann eigener Urlaub vor Pflichturlaub.
- **Spalten:** der erste und der letzte Tag, die Tage, die Art, die Teiltage und das übrige Kontingent. Die Tage sind bis auf 1/32 genau geschrieben.
- **Teiltage:** ein Tag eines Zeitraums, dessen angerechneter Urlaub der Art des Zeitraums kleiner als sein Soll ist. Jede Folge dieses Urlaubs ohne Lücke an einem solchen Tag hat einen Hinweis. Urlaub der anderen Art zwischen zwei Teilen dieses Urlaubs ergibt zwei Folgen. Ein Hinweis nennt das Datum der Folge, ihren Anteil und ihre Lage im Tag: vormittags, nachmittags, ab Tagesbeginn, bis Tagesende oder in der Tagesmitte.
- **Übrig:** das Kontingent abzüglich der Kosten aller Tage des Planzeitraums bis zum letzten Tag des Zeitraums, eigener Urlaub und Pflichturlaub zusammen. Der Wert kann negativ sein. Er zählt auch die nicht gedruckten Zeiträume mit. Der letzte Zeitraum hat das übrige Kontingent des Plans.
- **Übrig von Zeitraum zu Zeitraum:** Der Wert wächst nie. Von einem Zeitraum zum nächsten, der zeitlich getrennt von ihm liegt, sinkt er um die Tage des nächsten. Teilen sich ein Zeitraum mit eigenem Urlaub und einer mit Pflichturlaub einen Tag, zählt der Wert jedes der beiden schon die Tage des anderen bis zu seinem eigenen letzten Tag.

Die Tabelle druckt die Zeiträume, die in {ui:print.overview.rows} angekreuzt sind. Jede Folge nicht angekreuzter Zeiträume vor dem ersten gedruckten oder zwischen zwei gedruckten Zeiträumen ergibt eine Zeile. Eine solche Zeile ist grau und kursiv. Sie hat {ui:sheet.overview.gap}, die Summe der Tage der Folge und den Übrig-Wert ihres letzten Zeitraums. Nach dem letzten gedruckten Zeitraum folgt keine solche Zeile. Der Kopf der Tabelle wiederholt sich auf jeder Seite, und eine Zeile wird nie geteilt.

Unter der Tabelle, zusammengehalten:

- **Summe:** die Tage der gedruckten Zeiträume, je Art, wenn beide Arten gedruckt sind.
- **Kontingentblock:** das Kontingent, die geplanten Tage und die übrigen Tage. Über dem Kontingent sagt er, um wie viel.
- **Fußnote:** Nur Tage mit Soll zählen, 1 Tag ist ein ganzer Tag Soll, und die Spalte des übrigen Kontingents zählt auch die nicht aufgeführten Zeiträume.

Mit {ui:print.overview.signatures} folgen vier Zeilen: der Name, die Vertretung, Datum und Unterschrift sowie Datum und die Unterschrift der Führungskraft. Jede ist eine Linie mit ihrer Bezeichnung darunter. Die Zeile für den Namen enthält den getippten Namen, sonst ist sie leer. Das Blatt nennt den Urlaub nie beantragt oder genehmigt. Ein Plan ohne Zeiträume druckt den Kopf, eine leere Tabelle und den Kontingentblock.

### Die Wandblätter

Das Jahresband und die Monatskacheln zeigen die Tage des Plans wie die Kalenderansichten, jeden Tag jedes Monats des Zeitraums.

- **Kopf:** die Überschrift. Eine Überschrift, die nicht in eine Zeile passt, bricht um. Eine leere Überschrift oder eine nur aus Leerzeichen fehlt, und der Rest des Kopfs bleibt. Mit {ui:print.allowance} hat der Kopf die Kontingentzeile: das Kontingent, die geplanten Tage und die übrigen Tage, oder wie weit der Plan über seinem Kontingent liegt.
- **Legende:** unter dem Kopf, in so vielen Zeilen, wie sie braucht. Sie hat jede Markierung, die im Zeitraum vorkommt, mit ihrem Buchstaben und ihrem Namen. Mit {ui:print.sources} hat sie jede gezeigte Kalenderquelle mit einem Tag im Zeitraum. Dazu gehören ihre Linie, ihre Nummer ab 1 und ihr Name, in der Reihenfolge der Quellenliste.
- **Eine lange Legende:** Die Monate rücken nach unten. Zeilen des Jahresbands, die nicht mehr passen, kommen auf die nächste Papierseite, unter die wiederholten Monatsköpfe. Bei den Monatskacheln beginnt eine Reihe Kacheln, die nicht mehr passt, die nächste Papierseite.
- **Jahresband:** A4 quer, 13 Monate je Seite, und der Rest auf der nächsten Seite. Eine Spalte je Monat, mit dem Namen des Monats als Kopf. Der Kopf nennt auch das Jahr, wenn der Zeitraum mehr als ein Kalenderjahr umfasst. Eine Zeile je Tag des Monats. Mit {ui:toolbar.align} sind die Zeilen die Stellen der Wochentage, mit dem Wochentag als Kopf.
- **Eine Zelle des Jahresbands:** der Wochentag, mit {ui:toolbar.align} der Tag des Monats; die Buchstaben des Tages; der Name eines Feiertags, auf die Breite der Zelle gekürzt. Mit {ui:toolbar.weeks} hat die Zelle des ersten Tages jeder Woche und des ersten Tages des Zeitraums die Nummer der Woche.
- **Monatskacheln:** A4 hoch, 15 Monate je Seite in 3 Spalten zu 5, und der Rest auf der nächsten Seite. Mit {ui:toolbar.weeks} enthält eine Spalte am Anfang jeder Kachel die Wochennummern.
- **Eine Zelle der Monatskacheln:** der Tag des Monats und die Buchstaben des Tages. Die Zelle hat keine Namen von Feiertagen.

### Markierungen

| Tag | Buchstabe | Gezeichnet |
| --- | --- | --- |
| ein ganzer Tag eigener Urlaub | {ui:sheet.mark.leave} | ein Rahmen aus einer Linie |
| ein ganzer Tag Pflichturlaub | {ui:sheet.mark.mandatory} | ein Rahmen aus einer Doppellinie |
| ein Anteil einer der beiden Arten | die Menge vor dem Buchstaben des ganzen Tages | die Teile des Anteils, gefüllt, wo sie im Tag liegen, und der Rahmen seiner Art; die Doppellinie, wenn der Tag beide Arten hat |
| Urlaub aus anderem Plan | {ui:sheet.mark.otherPlan} | der Buchstabe |
| ein Feiertag | {ui:sheet.mark.holiday} | der Buchstabe |
| kein Soll und kein Feiertag | {ui:sheet.mark.off} | der Buchstabe, und der Text der Zelle dünner und grau |

- **Ein Anteil mit Schrägstrich auf den Monatskacheln:** Eine Menge mit Schrägstrich, z. B. 1/32, ist breiter als die Zelle mit ihrem Buchstaben. Ihr Buchstabe steht neben dem Tag des Monats, und die Menge nimmt die zweite Zeile in kleinerer Schrift.
- **Kalenderquellen:** Eine Quelle zeichnet eine Linie in ihrer Linienart und ihrer Farbe, in bis zu drei Bahnen wie auf dem Bildschirm. Eine vierte Quelle wird nicht gezeichnet. Der erste Tag jeder Folge zeigt die Nummer der Quelle.
- **Schwarz-weiß:** Die Buchstaben behalten den Urlaub und die Tagesarten, die Linienart und die Nummer behalten die Quellen. Wochennummern sind eine Spalte oder ein Text, und die Ausrichtung ist die Reihenfolge der Zeilen.

## Einstellungen des Blatts {#options}

Für {ui:sheet.name.overview}:

- **{ui:print.overview.heading}:** vorbelegt mit dem Namen des Blatts und den Kalenderjahren des Zeitraums, z. B. „Urlaubsübersicht 2027“. Ihr Hinweis gibt ein Beispiel für ein Blatt, das eingereicht wird.
- **{ui:print.name}:** anfangs leer.
- **{ui:print.overview.rows}:** {ui:print.overview.all} und {ui:print.overview.none}, dann ein Kästchen je Zeitraum, anfangs alle angekreuzt. Die Bezeichnung eines Kästchens nennt den ersten und den letzten Tag des Zeitraums, seine Tage, seine Art und seine Teiltage, wie die Hinweise des Blatts. Darunter zählt eine Zeile die angekreuzten Zeiträume und alle Zeiträume. Ein Plan ohne Zeiträume hat an ihrer Stelle eine Zeile, die das sagt.
- **Kreuze:** Ein Zeitraum ist angekreuzt, außer er wurde abgewählt. So ist ein Zeitraum, den eine Änderung bringt, angekreuzt. {ui:print.overview.all} und {ui:print.overview.none} behalten den Fokus, und die Zeile über den Aktionen nennt die Zahl.
- **Vor den Zeiträumen:** Bevor die ersten Zeiträume kommen, und nach einem Fehler davor, hat die Gruppe keine Zeiträume, keine Schaltflächen und keine Zahl. Sie ist beschäftigt, solange sie berechnet werden, und nach einem Fehler sagt eine Meldung, warum.
- **{ui:print.overview.signatures}:** anfangs aus. Sein Hinweis nennt die Zeilen.

Für {ui:sheet.name.band} und {ui:sheet.name.tiles}:

- **{ui:print.heading}:** eine Überschrift für beide Blätter, vorbelegt mit „Urlaub“ und den Kalenderjahren des Zeitraums, z. B. „Urlaub 2027“.
- **{ui:toolbar.weeks}, und für das Jahresband {ui:toolbar.align}:** vorbelegt aus den Einstellungen der App. Eine Änderung hier lässt die Einstellungen der App, wie sie sind.
- **{ui:print.sources}:** anfangs an. Das Blatt hat die Kalenderquellen, die der Kalender zeigt.
- **{ui:print.allowance}:** anfangs aus.

Die Jahre sind das Kalenderjahr des Zeitraums, z. B. „2027“; zwei Jahre, z. B. „2027/28“; oder das erste und das letzte von mehr Jahren, z. B. „2027–2029“.

## Druck

{ui:print.submit} druckt das gewählte Blatt mit seinen Einstellungen über den Druck des Browsers. Der Dialog bleibt offen, der Fokus bleibt auf {ui:print.submit}, und nichts wird angesagt.

- **Warten:** Ist die Urlaubsübersicht gewählt, werden ihre Zeiträume für die sichtbaren Kreuze berechnet und ist mindestens ein Zeitraum angekreuzt, ist {ui:print.submit} kurz nicht verfügbar. Es behält den Fokus, ein Drücken darauf druckt nichts, und es druckt nichts, wenn die Zeiträume kommen. Die Wandblätter warten nie.
- **Einmal je Drücken:** Der zweite Klick eines Doppelklicks und die Wiederholungen eines gehaltenen Enter oder Leerzeichens drucken nichts. Eine Taste, die gedrückt wurde, während {ui:print.submit} nicht verfügbar war, druckt nichts, bis sie losgelassen wird. Das gilt auch für ihre Wiederholungen, nachdem die Zeiträume gekommen sind.
- **Kein Zeitraum angekreuzt:** Ist die Urlaubsübersicht gewählt und hat der Plan Zeiträume, aber keiner ist angekreuzt, druckt {ui:print.submit} nichts. Das gilt auch, während die Zeiträume berechnet werden. Die Meldung {ui:print.noRows} steht am Anfang von {ui:print.overview.rows}. Die Gruppe bekommt den Fokus und wird ins Bild gerollt. Die Meldung geht, wenn ein Zeitraum angekreuzt oder ein anderes Blatt gewählt wird.
- **Ein Fehler:** Eine Meldung steht über den Aktionen. Ist die Urlaubsübersicht gewählt, sagt sie, dass die Zeiträume nicht berechnet werden konnten. Ein Drücken der Schaltfläche versucht es dann neu und druckt nichts. Funktioniert restlos wegen eines Fehlers nicht mehr, hat die Meldung den Text des Hauptbildschirms dafür, gleich welches Blatt gewählt ist. Das gilt auch, wenn es bei offenem Dialog geschieht. Dann drucken {ui:print.submit} und {ui:typ.download} nichts, laden nichts herunter und zeigen die Meldung erneut.

{shortcut:print} bei offenem Dialog druckt das Blatt des Dialogs, wie es gerade ist. Während die Zeiträume berechnet werden, hat die Urlaubsübersicht dann die zuvor berechneten Zeiträume, vor den ersten nur ihren Kopf. Ohne den Dialog drucken {shortcut:print} und das Druckmenü des Browsers das Blatt der Ansicht ([Tastenkürzel](keyboard-shortcuts#file)). Es hat die Überschrift „Urlaub“ mit den Jahren. Kalenderwochen und Ausrichtung kommen aus den Einstellungen der App. Dazu kommen die Kalenderquellen, ohne Kontingentzeile. Ohne Plan auf dem Hauptbildschirm druckt der Browser die Seite, wie sie zu sehen ist.

## Mit Typst als PDF {#typst}

{ui:typ.heading} ist ein Teil des Dialogs nach dem Hinweis zum Druck, anfangs zugeklappt. Er lädt das gewählte Blatt mit seinen Einstellungen als Typst-Datei herunter. Er nimmt die eingebaute Vorlage des Blatts oder eine [eigene Vorlage](typst-templates) des Plans. Typst außerhalb der App macht das PDF. Das Auf- und Zuklappen des Teils lässt den Fokus darauf.

Seine Teile, in dieser Reihenfolge:

1. **Die Einleitung:** was Typst ist, und dass {ui:print.submit} ohne Typst ein PDF gibt.
2. **{ui:typ.template}:** nur, solange der Plan eigene Vorlagen hat. Die erste Option ist die eingebaute Vorlage des gewählten Blatts, dann jede eigene Vorlage mit ihrem Namen, in der Reihenfolge des Plans. Eine Vorlage, die restlos nicht schreiben kann, ist nicht verfügbar. Ihr Grund steht nach ihrem Namen: Ihre ersten beiden Zeilen sind nicht die einer Vorlage, oder ihre Daten-Version ist nicht die der App. Ist eine eigene Vorlage gewählt, folgen zwei Absätze. Einer nennt das Blatt der Vorlage, gewählt in {ui:print.sheet}. Der andere ist eine Warnung für jede eigene Vorlage: Typst führt die Vorlage aus. Sie kann Dateien in ihrem Ordner lesen und ins PDF schreiben. Die Warnung bittet um nur vertrauenswürdige Vorlagen und einen neuen, leeren Ordner.
3. **{ui:typ.templates}:** zeigt die [Seite der Vorlagen](#templates).
4. **{ui:typ.what}:** {ui:typ.one}, die Vorgabe, oder {ui:typ.zip}. Jede Wahl hat ihre Beschreibung darunter. Mit einer eigenen Vorlage mit Bildern nennt die Beschreibung der einzelnen Datei das Paket „based“, das Typst dann einmal holt. Die Beschreibung des Projekts nennt die Bilder nur für eine Vorlage, die welche hat.
5. **{ui:typ.next}:** die Schritte der gewählten Ausgabe. Für die einzelne Datei: typst.app, der Befehl `typst compile` mit dem Namen der Datei und das Programm Typst. Danach sagt ein Satz, dass der Urlaub auf typst.app zu einem anderen Dienst geht. Für das Projekt: das Entpacken, der Befehl `typst watch plan.typ` und seine README.
6. **Was die Datei enthält:** ein Satz, je Blatt. Für ein Wandblatt nennt er das Kontingent und die Kalenderquellen nur, wenn ihre Schalter an sind.
7. **{ui:typ.download}:** lädt die Datei herunter.
8. **Eine Zeile:** Sie nennt die heruntergeladene Datei.

Die Wahl in {ui:typ.template}:

- **Blätter:** Die Wahl einer eigenen Vorlage wählt ihr Blatt in {ui:print.sheet}. Die Wahl eines anderen Blatts setzt {ui:typ.template} auf die eingebaute zurück. So bleibt es, wenn das Blatt der Vorlage wieder gewählt wird.
- **Behalten:** Die Wahl bleibt mit den anderen Angaben, solange das Blatt der Vorlage das Blatt ist, mit dem der Dialog öffnet.
- **Eine Vorlage, die geht:** Eine Vorlage, die den Plan verlässt, durch ihr Entfernen oder ein Rückgängig, setzt {ui:typ.template} auf die eingebaute zurück. Das tut auch eine Vorlage, die restlos nicht mehr schreiben kann. Das gilt auch bei offenem Dialog. So bleibt es, wenn die Vorlage zurückkommt.

{ui:typ.download} folgt den Regeln von {ui:print.submit}. Es ist nicht verfügbar, solange {ui:print.submit} nicht verfügbar ist. Ist kein Zeitraum angekreuzt, kommt die Meldung, und die Zeiträume bekommen den Fokus. Der zweite Klick eines Doppelklicks und die Wiederholungen einer gehaltenen Taste laden nichts herunter. Ein Download macht das Blatt zur Vorgabe, wie ein Druck.

- **Eine eigene Vorlage:** {ui:typ.download} holt zuerst den Text und die Bilder der Vorlage. In der Zeit ist es kurz nicht verfügbar, und ein Drücken darauf tut nichts.
- **Nicht mehr im Plan:** Hat die Vorlage den Plan verlassen oder kam ihr Text nicht, wird nichts heruntergeladen. Eine Meldung unter {ui:typ.download} sagt das bis zum nächsten Drücken oder bis zur Änderung einer Angabe.
- **Geändert:** Kann restlos die Vorlage nicht mehr schreiben, oder ist ihr Blatt nicht das beim Drücken gewählte, sagt die Meldung, dass sie sich geändert hat. Ein Fehler gibt den Satz des Hauptbildschirms dafür. Beide laden nichts herunter, und das nächste Drücken kann wieder herunterladen.
- **Geschlossen:** Eine Antwort nach dem Schließen des Dialogs tut nichts.
- **Nach dem Download:** Der Dialog bleibt offen, der Fokus bleibt auf {ui:typ.download}, und die Zeile nennt die Datei. Die Änderung einer Angabe, ein Druck und das nächste Drücken darauf leeren die Zeile. Das Auf- oder Zuklappen des Typst-Teils behält sie.

### Was der Download enthält

Beide Dateien enthalten die Vorlage, die Hilfsbibliothek `restlos.typ` und die [Daten des Blatts](typst-data), mit denselben Zahlen und Markierungen wie das gedruckte Blatt.

- **{ui:typ.one}:** eine `.typ`-Datei, die Typst allein übersetzt. Die Bilder einer eigenen Vorlage sind in ihren Daten, mit dem Import des Pakets „based“.
- **{ui:typ.zip}:** eine `.zip` mit `plan.typ`, der Vorlage als Datei, deren Name mit `template-` beginnt, `restlos.typ`, den Daten als `data.json`, den Bildern unter `images/` und einer README. Die README ist `LIESMICH.txt` auf Deutsch und `README.txt` auf Englisch. Ihr letzter Teil nennt den Weg zurück in restlos: {ui:typ.load} auf der Seite der Vorlagen, dann {ui:typ.template}.
- **Namen:** mit einer eingebauten Vorlage der Name des Blatts und die Kalenderjahre des Zeitraums, z. B. `Jahresband_2027.typ`. Mit einer eigenen Vorlage der Name der Vorlage und die Jahre. Die Überschrift ist nicht im Namen.
- **Eingebaute Vorlagen:** Sie haben keine Bilder. {ui:typ.zip} mit einer eingebauten Vorlage enthält diese Vorlage als `template-overview.typ`, `template-band.typ` oder `template-tiles.typ`.

## Eigene Vorlagen {#templates}

{ui:typ.templates} im Typst-Teil zeigt die Seite der Vorlagen an Stelle der Angaben des Dialogs. So ist die Seite nur erreichbar, solange der Typst-Teil offen ist. Sie enthält die eigenen Typst-Vorlagen des Plans. Ihre Überschrift bekommt den Fokus. Der Titel des Dialogs, die Meldungen über den Aktionen und die Angaben bleiben, und an den Angaben ändert sich nichts, solange die Seite zu sehen ist. Die Zeile über den Aktionen, die die Zeiträume zählt, wird leer. Das Schreiben und Laden einer Vorlage beschreibt [Eigene PDF-Vorlage erstellen](typst-templates).

- **Verlassen:** {ui:dialog.back} und Escape zeigen wieder die Angaben, mit dem Fokus auf {ui:typ.templates} und offenem Typst-Teil. Escape in einer Bestätigung wirkt wie ihr {ui:dialog.cancel}.
- **Ein Schließen, das der Browser erzwingt:** Chrome, Edge, andere Chromium-Browser und Firefox schließen einen Dialog bei einem Escape ohne Nutzeraktion seit dem letzten. Das zählt als ein Escape. Auf der Seite der Vorlagen erscheinen wieder die Angaben, oder eine Bestätigung wirkt wie {ui:dialog.cancel}. Auf den Angaben schließt der Dialog.
- **Jedes Öffnen:** Der Dialog beginnt mit seinen Angaben. Die Seite der Vorlagen hat dann eine leere Zeile, keine Ablehnung, keine Bestätigung und verfügbare Schaltflächen.
- **Keine Bilder:** Die Seite zeigt nur Namen, Größen und Anzahlen.

Die Seite enthält in dieser Reihenfolge:

1. **Die Überschrift.**
2. **Eine Zeile,** die jedes Ergebnis nennt: eine Vorlage geladen, mit dem Ort, wo sie dann gewählt wird; ersetzt; entfernt; Bilder hinzugefügt, mit ihren Schlüsseln; eine Datei heruntergeladen, durch einen Export oder die Startvorlage. Das Zeigen der Seite leert sie.
3. **Eine Ablehnung,** eine Meldung mit dem Fokus darauf, bis zum nächsten Ergebnis oder zur nächsten Ablehnung, oder bis die Seite wieder erscheint.
4. **{ui:typ.load}** und **{ui:typ.starter}.** {ui:typ.load} öffnet die Dateiauswahl des Browsers für eine `.typ`-Datei. {ui:typ.starter} lädt die Startvorlage herunter.
5. **Eine Hilfezeile:** was zu laden ist, z. B. die geänderte `template-starter.typ` der Startvorlage, und dass die Vorlage dann in {ui:typ.template} gewählt wird.
6. **Die Vorlagen,** in der Reihenfolge des Plans. Ohne Vorlagen nennt ein Absatz die Startvorlage. Über den Vorlagen sagt eine Warnung für alle, was die Warnung unter {ui:typ.template} für eine sagt.

### Die Startvorlage

{ui:typ.starter} lädt ein Typst-Projekt herunter, wie {ui:typ.zip}. Es enthält eine Vorlage mit Kommentaren, in der Sprache der App, und die Daten der Urlaubsübersicht des Beispielplans. Die Datei ist `Startvorlage.zip` auf Deutsch und `Starter-template.zip` auf Englisch. Der zweite Klick eines Doppelklicks und die Wiederholungen einer gehaltenen Taste laden nichts herunter.

### Die Zeile einer Vorlage

- **Der Name,** eine Überschrift.
- **Die Angaben:** der Name des Blatts, wenn die Vorlage eines nennt, die Typst-Version, die sie braucht, ihre Daten-Version und die Zahl der Bilder. Mit Bildern nennt eine zweite Zeile ihre Schlüssel und ihre Größe zusammen in KB.
- **Warum sie sich nicht exportieren lässt:** Ihre ersten beiden Zeilen sind nicht die einer Vorlage, oder ihre Daten-Version ist neuer oder älter als die der App. Eine solche Zeile hat keine Schaltfläche zum Exportieren.
- **Ein Hinweis,** wenn die Vorlage selbst Dateien liest, mit den Aufrufen, die sie nutzt.
- **Schaltflächen:** {ui:typ.addImages}, {ui:typ.exportProject} und {ui:typ.remove}.

### Eine Vorlage laden

{ui:typ.load} liest die gewählte Datei. Eine Datei über 512 KB wird nach ihrer Größe abgelehnt. Die ersten beiden Zeilen der Datei müssen die einer Vorlage sein. Die Daten-Version der Vorlage darf nicht neuer als die der App sein; die Typst-Version wird nicht verglichen.

- **Gleicher Name:** Eine Vorlage, deren Name dem einer Vorlage im Plan gleicht, fragt, ob sie diese ersetzen soll, mit {ui:typ.replace} und {ui:dialog.cancel}. Der Fokus ist auf {ui:dialog.cancel}. Die Bilder der Vorlage bleiben. {ui:typ.replace} ersetzt die Vorlage, und der Fokus geht auf ihren Namen. {ui:dialog.cancel} lässt den Plan, wie er war, und der Fokus geht auf {ui:typ.load}. Das geht auch mit 20 Vorlagen im Plan.
- **Jede andere:** Mit 20 Vorlagen im Plan wird sie abgelehnt, sonst wird sie hinzugefügt.
- **Gespeichert:** Die Vorlage wird im Plan gespeichert und mit seiner Plandatei gesichert.

Während eine Datei gelesen wird, von der Auswahl bis zur Antwort, sind {ui:typ.load}, {ui:typ.starter} und jedes {ui:typ.addImages} nicht verfügbar. Eine zweite Auswahl tut nichts.

### Bilder

{ui:typ.addImages} öffnet die Dateiauswahl des Browsers für PNG-, JPEG- und SVG-Bilder, auch mehrere auf einmal. Jedes Bild bekommt einen Schlüssel aus seinem Dateinamen.

- **Grenzen:** Ein Bild darf 1 MB haben, die Bilder der Vorlage zusammen 2 MB. Eine Auswahl, die über 2 MB käme, wird abgelehnt, bevor ein Bild gelesen wird. Die gespeicherten Bilder zählen mit. Das gilt nicht, wenn der Schlüssel eines gewählten Bilds dem eines gespeicherten ohne Rücksicht auf Groß- und Kleinschreibung gleicht.
- **Prüfungen:** Die Endung gibt den Typ. Das erste Bild mit einem Problem lehnt die ganze Auswahl ab.
- **Ersetzen:** Ein gewähltes Bild mit einem Schlüssel, den die Vorlage hat, ersetzt dieses Bild.

### Exportieren und Entfernen

- **{ui:typ.exportProject}:** lädt ein Typst-Projekt mit der Vorlage herunter. Es enthält das Blatt der Vorlage mit den aktuellen Einstellungen des Dialogs für dieses Blatt, gleich welches Blatt gewählt ist; für eine Vorlage der Urlaubsübersicht die angekreuzten Zeiträume. Der Export macht das Blatt nicht zur Vorgabe. Er folgt den Regeln von {ui:print.submit}. Der zweite Klick eines Doppelklicks und die Wiederholungen einer gehaltenen Taste tun nichts. Eine Vorlage der Urlaubsübersicht wird abgelehnt, wenn der Plan Zeiträume hat und keiner angekreuzt ist. Während die Zeiträume der Urlaubsübersicht berechnet werden, ist die Schaltfläche kurz nicht verfügbar. Die Vorlage eines Wandblatts wartet nie.
- **Der Text der Vorlage:** Der Export holt zuerst den Text und die Bilder der Vorlage. In der Zeit ist die Schaltfläche kurz nicht verfügbar. Lässt sich das Projekt nicht schreiben, hat die Ablehnung den Satz des Hauptbildschirms für einen Fehler. Nichts wird heruntergeladen, und die Schaltfläche ist wieder verfügbar. Nach einem Fehler der Zeiträume versucht es ein Drücken bei einer Vorlage der Urlaubsübersicht neu. Die Meldung des Dialogs zeigt den nächsten Fehler, gleich welches Blatt gewählt ist.
- **{ui:typ.remove}:** fragt zuerst, mit {ui:typ.remove} und {ui:dialog.cancel} und dem Fokus auf {ui:dialog.cancel}. {ui:dialog.cancel} bringt die Schaltflächen zurück, mit dem Fokus auf {ui:typ.remove}. {ui:typ.remove} in der Bestätigung entfernt die Vorlage. Der Fokus geht dann auf den Namen der nächsten Vorlage, sonst der vorigen, sonst auf {ui:typ.load}.

### Ablehnungen

Die Gründe einer Ablehnung:

- eine Vorlagendatei über 512 KB;
- eine Datei, deren Name nicht auf `.typ` endet oder deren erste beiden Zeilen nicht die einer Vorlage sind;
- die Datei `plan.typ` eines Typst-Projekts; die Ablehnung nennt die Datei daneben, deren Name mit `template-` beginnt;
- eine Vorlage einer neueren Daten-Version;
- ein Name in Zeile 2 mit mehr als 200 Zeichen oder mit einem anderen Zeichen als Buchstaben, Ziffern, Leerzeichen, `.`, `_` und `-`;
- eine 21. Vorlage;
- eine Datei, die sich nicht lesen lässt;
- ein Bild, dessen Endung nicht `.png`, `.jpg`, `.jpeg` oder `.svg` ist oder dessen Inhalt nicht seinem Typ entspricht;
- ein SVG mit Teilen, die restlos nicht zulässt;
- ein Bild über 1 MB;
- Bilder, mit denen die Bilder der Vorlage zusammen über 2 MB kämen;
- gewählte Bilder, deren Schlüssel ohne Rücksicht auf Groß- und Kleinschreibung gleich sind;
- ein Bild, dessen Schlüssel sich von einem der Vorlage nur in Groß- und Kleinschreibung unterscheidet;
- eine Änderung, die die Prüfung der Plandatei ablehnt;
- eine Vorlage, die sich geändert hat, bevor ihr Export heruntergeladen wurde;
- eine Änderung, nach der der Plan zu groß wäre, um ihn wieder zu öffnen;
- der Export einer Vorlage der Urlaubsübersicht, wenn der Plan Zeiträume hat und keiner angekreuzt ist;
- eine Vorlage, die nicht mehr im Plan ist oder deren Text nicht kam.

Scheiterte die Berechnung des Plans oder ist der Plan mit einem Speichern beschäftigt, hat die Ablehnung stattdessen den Satz des Hauptbildschirms für einen Fehler. Funktioniert restlos wegen eines Fehlers nicht mehr, zeigt jede Schaltfläche der Seite die Meldung des Dialogs erneut und tut sonst nichts.

### Rückgängig und Reihenfolge

- **Änderungen:** Jede Änderung einer Vorlage ist ein Schritt des Plans, benannt mit dem Namen der Vorlage. {shortcut:undo} und {shortcut:redo} machen die Schritte des Plans rückgängig und wiederholen sie, solange die Seite zu sehen ist. Die Zeile nennt den Schritt.
- **Reihenfolge:** Die Aktionen laufen nacheinander, jede auf dem Plan, wie die vorige ihn gelassen hat. Eine abgelehnte Aktion ändert nichts.
- **Schließen:** Sind die Aktionen fertig, zeigt die Hinweiszeile des Hauptbildschirms die letzte Änderung, die die Seite in diesem Öffnen genannt hat. Ein Rückgängig oder Wiederholen auf der Seite beendet das.
