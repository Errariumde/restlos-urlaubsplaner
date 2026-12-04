#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview

// The leave overview of restlos: A4 portrait, the heading, the name, the period and the date,
// the table of the printed rows with gap lines, the sum, the allowance block, the footnote and,
// with the switch, lines for signatures. The library restlos.typ lays out the table.

#let sheet(data: none, body) = {
  rl-check(data, sheet: "overview", api: 1)

  // HIER ÄNDERN / CHANGE HERE: paper and margins.
  set page(paper: "a4", margin: 10mm)
  // HIER ÄNDERN / CHANGE HERE: font and text size.
  set text(font: "Libertinus Serif", size: 10pt, lang: rl-field(data, "language"))
  set par(leading: 0.4em, spacing: 0em)

  // The head: the heading, the name, the period and "Stand".
  let title = rl-field(data, "heading")
  if title.trim() != "" { text(size: 16pt, weight: "bold", rl-wrap(title)) }
  let name = rl-field(data, "overview.name")
  if name != "" { block(above: 2mm, text(size: 12pt, rl-wrap(name))) }
  block(above: 2mm, below: 6mm, grid(columns: (1fr, auto), column-gutter: 6mm, rl-field(data, "period.text"), rl-field(data, "overview.stand")))

  rl-leave-table(data)

  // Below the table, kept together: the sum, the allowance block and the footnote.
  block(above: 4mm, breakable: false, {
    rl-text(data, "overview.sum.text", weight: "bold")
    block(above: 1.5mm, rl-field(data, "overview.allowance.text"))
    block(above: 1.5mm, text(size: 8pt, fill: rl-muted, rl-t(data, "sheet.overview.footnote")))
  })

  // HIER ÄNDERN / CHANGE HERE: the signature lines, with the switch in restlos.
  if rl-field(data, "overview.signatures") {
    block(above: 12mm, breakable: false, grid(
      columns: (1fr, 1fr),
      column-gutter: 12mm,
      row-gutter: 10mm,
      ..("name", "substitute", "signature", "manager").map(line => {
        // At least 7 mm high, as the paper's line, and higher for a name of more lines.
        block(width: 100%, inset: (bottom: 0.8mm), stroke: (bottom: 0.35mm + rl-ink), grid(
          columns: (0mm, 1fr),
          align: (start, start + bottom),
          box(height: 6.2mm),
          if line == "name" { rl-wrap(name) },
        ))
        block(above: 1mm, text(size: 8pt, rl-t(data, "sheet.overview.sign." + line)))
      }),
    ))
  }
  body
}
