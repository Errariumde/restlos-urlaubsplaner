#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Startvorlage

// Deine Vorlage für die Urlaubsübersicht. Zeilen mit // sind Hinweise für dich, nicht fürs PDF.
// Zeile 1 bleibt, wie sie ist. In Zeile 2 änderst du nur den Namen nach name=: bis 200 Zeichen,
// nur Buchstaben, Ziffern, Leerzeichen, . _ und -. Ändere dann die Stellen mit HIER ÄNDERN.

// Kleiner grauer Text, für die Zeilen unter den Unterschriften.
#let klein = text.with(size: 8pt, fill: rl-muted)

// Eine Linie zum Unterschreiben, darüber `inhalt`, darunter, wofür sie ist.
#let linie(data, wofuer, inhalt) = {
  block(width: 100%, inset: (top: 6mm, bottom: 0.8mm), stroke: (bottom: 0.35mm + rl-ink), inhalt)
  block(above: 1mm, klein(rl-t(data, "sheet.overview.sign." + wofuer)))
}

#let sheet(data: none, body) = {
  rl-check(data, sheet: "overview", api: 1)
  // Papier, Rand und Schriftgröße der ganzen Seite.
  set page(paper: "a4", margin: 15mm)
  set text(font: "Libertinus Serif", size: 10pt, lang: rl-field(data, "language"))

  // Die Überschrift und dein Name, wie du sie in restlos eingetragen hast.
  text(size: 16pt, weight: "bold", rl-wrap(rl-field(data, "heading")))
  let name = rl-field(data, "overview.name")
  if name != "" { block(above: 2mm, text(size: 12pt, rl-wrap(name))) }

  // Dein Zeitraum und der Tag, an dem du die Datei heruntergeladen hast.
  block(above: 3mm, grid(columns: (1fr, auto), rl-field(data, "period.text"), rl-field(data, "overview.stand")))
  block(above: 3mm, below: 6mm, grid(columns: (auto, 1fr), column-gutter: 4mm, row-gutter: 2mm,
    // HIER ÄNDERN: deine Personalnummer, zwischen den eckigen Klammern.
    [Personalnummer:], [12345],
    // HIER ÄNDERN: deine Abteilung.
    [Abteilung:], [Verwaltung],
  ))

  // Die Tabelle mit den Zeilen, die du in restlos angehakt hast, und darunter die Summe.
  rl-leave-table(data)
  block(above: 4mm, rl-text(data, "overview.sum.text", weight: "bold"))
  // Hier könnten rl-field(data, "overview.allowance.text") und rl-t(data, "sheet.overview.footnote") stehen.

  // Die Unterschriften, zwei nebeneinander und unten bündig, wenn du sie in restlos eingeschaltet hast.
  if rl-field(data, "overview.signatures") { block(above: 15mm, breakable: false, grid(
    columns: (1fr, 1fr), column-gutter: 12mm, row-gutter: 10mm, align: bottom,
    linie(data, "name", if name != "" { rl-wrap(name) }),
    // HIER ÄNDERN: der Name deiner Vertretung.
    linie(data, "substitute", [Erika Beispiel]),
    linie(data, "signature", none),
    linie(data, "manager", none),
  )) }
  body
}

// Drei häufige Fehler, jeweils erst falsch, dann richtig:
// 1. Im Text in eckigen Klammern beginnt mit # ein Befehl. Ein # als Zeichen schreibst du \#.
//      falsch: [Raum #12]                       richtig: [Raum \#12]
// 2. Die Daten gibst du mit data: weiter, so wie plan.typ es tut.
//      falsch: #show: sheet.with(data)          richtig: #show: sheet.with(data: data)
// 3. Zwischen zwei Angaben in runden Klammern, etwa in .with(…), steht ein Komma.
//      falsch: text.with(size: 8pt fill: gray)  richtig: text.with(size: 8pt, fill: gray)
