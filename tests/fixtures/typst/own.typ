#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Own overview

// A test template of the compile check: an own leave overview with the image "logo.png" above the
// heading, the overview's rows and their sum. Without the image the library draws the key's box.

#let sheet(data: none, body) = {
  rl-check(data, sheet: "overview", api: 1)
  set page(paper: "a4", margin: 10mm)
  set text(font: "Libertinus Serif", size: 10pt, lang: rl-field(data, "language"))
  rl-image(data, "logo.png", width: 20mm, height: 10mm)
  block(above: 4mm, text(size: 16pt, weight: "bold", rl-wrap(rl-field(data, "heading"))))
  rl-leave-table(data)
  block(above: 4mm, rl-text(data, "overview.sum.text", weight: "bold"))
  body
}
