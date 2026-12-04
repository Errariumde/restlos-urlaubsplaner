#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Starter template

// Your template for the leave overview. Lines that start with // are notes for you, not the PDF.
// Keep line 1 as it is. On line 2 change only the name after name=: up to 200 characters, only
// letters, digits, spaces, . _ and -. Then change the places marked CHANGE HERE.

// Small grey text, for the lines under the signatures.
#let small = text.with(size: 8pt, fill: rl-muted)

// A line to sign on, with `content` above it and what it is for below it.
#let sign-line(data, purpose, content) = {
  block(width: 100%, inset: (top: 6mm, bottom: 0.8mm), stroke: (bottom: 0.35mm + rl-ink), content)
  block(above: 1mm, small(rl-t(data, "sheet.overview.sign." + purpose)))
}

#let sheet(data: none, body) = {
  rl-check(data, sheet: "overview", api: 1)
  // The paper, the margin and the font size of the whole page.
  set page(paper: "a4", margin: 15mm)
  set text(font: "Libertinus Serif", size: 10pt, lang: rl-field(data, "language"))

  // The heading and your name, as you entered them in restlos.
  text(size: 16pt, weight: "bold", rl-wrap(rl-field(data, "heading")))
  let name = rl-field(data, "overview.name")
  if name != "" { block(above: 2mm, text(size: 12pt, rl-wrap(name))) }

  // Your period and the day you downloaded the file.
  block(above: 3mm, grid(columns: (1fr, auto), rl-field(data, "period.text"), rl-field(data, "overview.stand")))
  block(above: 3mm, below: 6mm, grid(columns: (auto, 1fr), column-gutter: 4mm, row-gutter: 2mm,
    // CHANGE HERE: your personnel number, between the square brackets.
    [Personnel number:], [12345],
    // CHANGE HERE: your department.
    [Department:], [Administration],
  ))

  // The table with the rows you ticked in restlos, and the sum below it.
  rl-leave-table(data)
  block(above: 4mm, rl-text(data, "overview.sum.text", weight: "bold"))
  // Here rl-field(data, "overview.allowance.text") and rl-t(data, "sheet.overview.footnote") could go.

  // The signatures, two side by side and level at the bottom, when you switched them on in restlos.
  if rl-field(data, "overview.signatures") { block(above: 15mm, breakable: false, grid(
    columns: (1fr, 1fr), column-gutter: 12mm, row-gutter: 10mm, align: bottom,
    sign-line(data, "name", if name != "" { rl-wrap(name) }),
    // CHANGE HERE: the name of your substitute.
    sign-line(data, "substitute", [Jane Example]),
    sign-line(data, "signature", none),
    sign-line(data, "manager", none),
  )) }
  body
}

// Three common mistakes, each first wrong, then right:
// 1. In text in square brackets, # starts a command. For a # as a character, write \#.
//      wrong: [Room #12]                       right: [Room \#12]
// 2. Pass the data on with data:, as plan.typ does.
//      wrong: #show: sheet.with(data)          right: #show: sheet.with(data: data)
// 3. Between two settings in round brackets, such as in .with(…), stands a comma.
//      wrong: text.with(size: 8pt fill: gray)  right: text.with(size: 8pt, fill: gray)
