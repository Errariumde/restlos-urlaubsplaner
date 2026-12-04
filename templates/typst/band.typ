#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=band name=Year band

// The year band of restlos: A4 landscape, 13 months a page as columns, a row per day of the
// month or, aligned by weekday, per weekday position. The library restlos.typ lays out the months.

// The head of each page: the heading at the start and, with the switch in restlos, the
// allowance line at the end, then the legend.
// HIER ÄNDERN / CHANGE HERE: the head and the legend of each page.
#let head(data) = {
  let title = rl-field(data, "heading")
  let allowance = rl-field(data, "wall.allowance")
  // At least 9 mm high: the empty first column holds the height.
  block(width: 100%, below: 2mm, grid(
    columns: (0mm, 1fr, auto),
    column-gutter: (0mm, 4mm),
    align: (start, start + top, end + top),
    box(height: 9mm),
    if title.trim() != "" { text(size: 14pt, weight: "bold", rl-wrap(title)) },
    if allowance != none { text(size: 9pt, allowance.text) },
  ))
  block(below: 2mm, rl-legend(data))
}

#let sheet(data: none, body) = {
  rl-check(data, sheet: "band", api: 1)
  // HIER ÄNDERN / CHANGE HERE: paper and margins.
  set page(paper: "a4", flipped: true, margin: 10mm)
  // HIER ÄNDERN / CHANGE HERE: font and text size.
  set text(font: "Libertinus Serif", size: 7pt, lang: rl-field(data, "language"))
  set par(leading: 0.3em, spacing: 0em)
  rl-year-band(data, head: head(data))
  body
}
