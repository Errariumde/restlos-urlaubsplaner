#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Image

// A test template of the compile check: the leave overview's heading and the image "logo.png",
// in a project zip from images/, in the single file from its Base64 through @preview/based.

#let sheet(data: none, body) = {
  rl-check(data, sheet: "overview", api: 1)
  set page(paper: "a4", margin: 10mm)
  set text(font: "Libertinus Serif", lang: rl-field(data, "language"))
  rl-image(data, "logo.png", width: 20mm)
  text(size: 16pt, weight: "bold", rl-field(data, "heading"))
  body
}
