// restlos.typ: the helper library of the restlos templates, for the data interface api 1.
// Every field of `data` is described in the field reference of the restlos repository,
// docs/dev/en/reference/typst-data.md. Every function but rl-debug-grid takes the data first.
#assert(sys.version >= version(0, 14, 0), message: "restlos: braucht Typst 0.14 oder neuer / needs Typst 0.14 or later")

// The print colours of the browser sheets: ink, the grid's lines and muted text.
#let rl-ink = black
#let rl-grid-colour = luma(153)
#let rl-muted = luma(102)

// Stops the compile with `message`.
#let _rl-stop(message) = assert(false, message: message)

// `text` with each `{name}` replaced by the named argument's value.
#let _rl-fill(text, args) = {
  let out = text
  for (name, value) in args { out = out.replace("{" + name + "}", str(value)) }
  out
}

// A check's text in the data's language, or both languages when the data has no texts.
#let _rl-check-text(data, key, args) = {
  let texts = if type(data) == dictionary { data.at("texts", default: none) } else { none }
  if type(texts) == dictionary and type(texts.at(key, default: none)) == str {
    _rl-fill(texts.at(key), args)
  } else {
    "restlos: die Daten passen nicht zu dieser Vorlage / the data doesn't fit this template (" + args.values().map(str).join(", ") + ")"
  }
}

// The value at `path`, fields joined by "." and list items by their index; stops with
// `typ.check.field` naming the path up to the first field that is missing. `api` is the data
// version the template needs.
#let rl-field(data, path, api: 1) = {
  let value = data
  let walked = ()
  for part in path.split(".") {
    walked.push(part)
    if type(value) == dictionary and part in value {
      value = value.at(part)
    } else if type(value) == array and part.match(regex("^[0-9]+$")) != none and int(part) < value.len() {
      value = value.at(int(part))
    } else {
      _rl-stop(_rl-check-text(data, "typ.check.field", (path: walked.join("."), api: api)))
    }
  }
  value
}

// The text of `key` in the data's language, with `{name}` filled from the named arguments.
#let rl-t(data, key, ..args) = {
  let texts = rl-field(data, "texts")
  if type(texts.at(key, default: none)) != str {
    _rl-stop(_rl-check-text(data, "typ.check.field", (path: "texts." + key, api: 1)))
  }
  _rl-fill(texts.at(key), args.named())
}

// Stops unless the data is of data version `api` exactly and for `sheet`, which a template names.
// Only a breaking change raises the version, so data of a later version isn't safe for the template.
#let rl-check(data, sheet: none, api: 1) = {
  if type(sheet) != str {
    _rl-stop("restlos: rl-check braucht sheet: / rl-check needs sheet:")
  }
  if type(data) != dictionary {
    _rl-stop("restlos: keine Daten / no data")
  }
  let version = rl-field(data, "api", api: api)
  if type(version) != int or version != api {
    _rl-stop(_rl-check-text(data, "typ.check.api", (api: api, data: if type(version) == int { version } else { repr(version) })))
  }
  for path in ("sheet", "language", "texts", "images") { let _ = rl-field(data, path, api: api) }
  if data.sheet != sheet {
    _rl-stop(rl-t(data, "typ.check.sheet", sheet: rl-t(data, "sheet.name." + sheet)))
  }
}

// `body`, which shows `value`, the text at `path` of the data, with a metadata labelled `<rl-text>`
// that holds both, for the tests: `typst eval "query(<rl-text>)" --in file.typ` (Typst 0.15 or later).
#let _rl-shown(path, value, body) = [#body#metadata((path: path, text: value)) <rl-text>]

// The image `key` of the data: its file in the project zip, or its Base64 in the single file,
// which needs `decode` (the single file sets it). The other arguments go to `image`. For a key
// the data lacks, a framed box with the key, of the `width` and `height` asked for, shows where
// the image belongs.
#let rl-image(data, key, decode: none, ..args) = {
  let images = rl-field(data, "images")
  if key not in images {
    let size = args.named()
    return box(
      width: size.at("width", default: auto),
      height: size.at("height", default: auto),
      stroke: 0.25mm + rl-ink,
      inset: 1mm,
      _rl-shown("images." + key, key, text(fill: rl-muted, key)),
    )
  }
  let entry = images.at(key)
  if "path" in entry {
    image(entry.path, ..args)
  } else if decode == none {
    _rl-stop("restlos: ein Bild in Base64 braucht @preview/based / an image in Base64 needs @preview/based")
  } else {
    image(decode(entry.base64), ..args)
  }
}

// `value`, a text, as a block that breaks at its spaces and, inside a word wider than its line,
// between any two of its characters (a U+200B between them), as the browser's sheets break a long
// word. Other words break only at spaces. For a heading or a name that stands alone: inside a line
// of text, use rl-text. A metadata labelled `<rl-wrap>` holds the text, the room in mm, the text's
// width on one line, the width of its widest piece that can't break, and whether a word was
// broken, for the tests: `typst eval "query(<rl-wrap>)" --in file.typ` (Typst 0.15 or later).
#let rl-wrap(value) = layout(size => {
  let words = value.split(" ")
  let wide = words.map(word => measure(word).width > size.width)
  let pieces = words.zip(wide).map(((word, broken)) => if broken { word.clusters() } else { (word,) }).flatten()
  let widest = calc.max(0pt, ..pieces.map(piece => measure(piece).width))
  let body = words.zip(wide).map(((word, broken)) => if broken { word.clusters().join("\u{200B}") } else { word }).join(" ")
  [#body#metadata((text: value, room: size.width.mm(), width: measure(value).width.mm(), widest: widest.mm(), broken: wide.any(one => one))) <rl-wrap>]
})

// The text at `path` of the data, inline, with the named arguments of `text`:
// `rl-text(data, "heading", size: 16pt)`. The value is set as plain text, never as markup.
#let rl-text(data, path, ..style) = {
  let value = rl-field(data, path)
  _rl-shown(path, value, text(..style, str(value)))
}

// A grid of 10 mm over the page, for laying out a template: `set page(foreground: rl-debug-grid())`.
#let rl-debug-grid() = rect(
  width: 100%,
  height: 100%,
  stroke: none,
  fill: tiling(size: (10mm, 10mm), place(rect(width: 10mm, height: 10mm, stroke: 0.2pt + red.transparentize(50%)))),
)

// The page's size in mm and its number, for the tests: `typst eval "query(<rl-page>)" --in file.typ` (Typst 0.15 or later).
#let _rl-page-size() = context {
  let (width, height) = if page.flipped { (page.height, page.width) } else { (page.width, page.height) }
  [#metadata((width: calc.round(width.mm()), height: calc.round(height.mm()), page: here().page())) <rl-page>]
}

// The table of the leave overview: Von, Bis, Tage, Art, Hinweis, Übrig. Its head repeats on
// every page, a line never splits, and a gap line is grey and in italics. Its rows are as high as
// the browser's paper's: lines of 1.3 em, 1.2 mm above and below, and the line under the row.
#let rl-leave-table(data) = {
  _rl-page-size()
  let lines = rl-field(data, "overview.lines")
  let columns = ("from", "to", "days", "kind", "note", "left")
  let gap(body) = text(fill: rl-muted, style: "italic", body)
  let cells = ()
  for line in lines {
    if line.kind == "gap" {
      cells += ([], [], gap(line.days.text), [], gap(rl-t(data, "sheet.overview.gap")), gap(line.left.text))
    } else {
      cells += (
        line.from.text,
        line.to.text,
        line.days.text,
        rl-t(data, "sheet.overview.kind." + line.kind),
        line.note,
        line.left.text,
      ).map(text)
    }
  }
  set table.cell(breakable: false)
  // A line of 1.3 em, as the paper's line height, with the baseline where the paper has it.
  set text(top-edge: 0.97em, bottom-edge: -0.33em)
  set par(leading: 0em)
  table(
    columns: (auto, auto, auto, auto, 1fr, auto),
    inset: (_, y) => (x: 1.5mm, top: 1.2mm, bottom: 1.2mm + if y == 0 { 0.5mm } else { 0.25mm }),
    align: (x, _) => if x == 2 or x == 5 { end + top } else { start + top },
    stroke: (_, y) => (bottom: if y == 0 { 0.5mm + rl-ink } else { 0.25mm + rl-grid-colour }),
    table.header(..columns.map(column => text(weight: "bold", rl-t(data, "sheet.overview.col." + column)))),
    ..cells,
  )
  _rl-page-size()
}

// The stroke of a calendar source's line in its style on paper: "solid", "dashed" or "dotted".
#let _rl-source-stroke(style) = stroke(
  paint: rl-ink,
  thickness: 0.35mm,
  dash: if style == "dashed" { (0.9mm, 0.6mm) } else if style == "dotted" { (0.35mm, 0.35mm) } else { none },
)

// The fills of the shares of a day not wholly of one kind, as the paper's: own leave light blue,
// mandatory leave violet, both translucent, under the text.
#let _rl-share-fill = (
  own: oklch(64%, 0.14, 252deg).transparentize(55%),
  mandatory: oklch(48%, 0.15, 295deg).transparentize(65%),
)

// The legend of a wall sheet: each mark with its letter in the frame of its kind and its name,
// then each printed calendar source with its line, its number and its name.
#let rl-legend(data) = {
  let legend = rl-field(data, "wall.legend")
  let entries = legend.marks.map(mark => {
    let kind = mark.kind
    let letter = text(weight: "bold", fill: if kind == "off" { rl-muted } else { rl-ink }, mark.letter)
    let framed = if kind == "leave" {
      box(stroke: 0.5mm + rl-ink, inset: (x: 0.6mm, y: 0.6mm), letter)
    } else if kind == "mandatory" {
      box(stroke: 0.35mm + rl-ink, inset: 0.35mm, box(stroke: 0.35mm + rl-ink, inset: (x: 0.3mm, y: 0.3mm), letter))
    } else {
      box(inset: (x: 0.6mm, y: 0.6mm), letter)
    }
    box[#framed #mark.name]
  })
  entries += legend.calendars.map(calendar => box[#box(line(length: 6mm, stroke: _rl-source-stroke(calendar.style)), baseline: -0.4em) #calendar.text])
  set text(size: 7pt)
  set par(leading: 1.2mm)
  block(entries.join(h(4mm, weak: true)))
  context [#metadata((page: here().page())) <rl-legend>]
}

// `body` on one line, cut at the end of the space it has, as a holiday's name in a narrow cell.
#let _rl-cut(body) = box(width: 100%, clip: true, {
  set text(top-edge: "ascender", bottom-edge: "descender")
  box(width: 10cm, body)
})

// The line style of each printed calendar source, by its legend number as a string.
#let _rl-styles(data) = {
  let styles = (:)
  for calendar in rl-field(data, "wall.legend.calendars") { styles.insert(str(calendar.number), calendar.style) }
  styles
}

// One day of a wall sheet. `label` is the weekday or the day of the month; `styles` the sources'
// line styles from `_rl-styles`; `name` the holiday's name where the sheet has room;
// `orientation` "column" draws the source lines down the inline end, "row" along the bottom.
#let _rl-day(data, day, label, width, height, styles, orientation: "column", name: "", week: 0) = {
  let starts = day.sources.filter(source => source.start).map(source => source.number)
  let ink = if day.off { rl-muted } else { rl-ink }
  let marks = day.marks.map(mark => text(weight: "bold", mark.share + mark.letter))
  let lifted = orientation == "row" and day.marks.any(mark => mark.slashed)
  let numbers = if starts.len() > 0 { text(fill: rl-muted, starts.map(str).join(" ")) }
  let frame = if day.frame == "leave" {
    place(rect(width: width, height: height, stroke: 0.5mm + rl-ink))
  } else if day.frame == "mandatory" {
    place(rect(width: width, height: height, stroke: 0.35mm + rl-ink))
    place(dx: 0.65mm, dy: 0.65mm, rect(width: width - 1.3mm, height: height - 1.3mm, stroke: 0.35mm + rl-ink))
  }
  // The shares where they lie in the day, across the cell.
  let shares = day.shares.map(share => place(
    dx: width * share.from / 480,
    rect(width: width * (share.to - share.from) / 480, height: height, fill: _rl-share-fill.at(share.kind), stroke: none),
  ))
  // Each source in its lane from the cell's end, 0.15 mm, 0.75 mm and 1.35 mm in; "more" draws no line.
  let lanes = day.sources.filter(source => source.lane != "more").map(source => {
    let at = 0.15mm + source.lane * 0.6mm + 0.175mm
    let stroke = _rl-source-stroke(styles.at(str(source.number), default: "solid"))
    if orientation == "column" {
      place(dx: width - at, line(start: (0mm, 0mm), end: (0mm, height), stroke: stroke))
    } else {
      place(dy: height - at, line(start: (0mm, 0mm), end: (width, 0mm), stroke: stroke))
    }
  })
  let body = if orientation == "column" {
    let end = ()
    if week != 0 { end.push(text(fill: rl-muted, rl-t(data, "sheet.week." + str(week)))) }
    if numbers != none { end.push(numbers) }
    let name-box = _rl-cut(name)
    grid(
      columns: (auto, auto, 1fr, auto),
      column-gutter: 0.6mm,
      align: start + horizon,
      label, marks.join(h(0.6mm)), name-box, end.join(h(0.6mm)),
    )
  } else if lifted {
    let letters = day.marks.map(mark => text(weight: "bold", mark.letter))
    let amounts = day.marks.map(mark => if mark.slashed { text(weight: "bold", size: 6pt, mark.share) } else { text(weight: "bold", mark.share) })
    stack(
      box(width: 100%)[#label #h(0.4mm) #letters.join(h(0.4mm))],
      box(width: 100%)[#amounts.join(h(0.4mm)) #h(1fr) #numbers],
    )
  } else {
    stack(box(width: 100%, label), box(width: 100%)[#marks.join(h(0.6mm)) #h(1fr) #numbers])
  }
  box(width: width, height: height, clip: true)[
    #shares.join()
    #frame
    #lanes.join()
    #set text(fill: ink, top-edge: "ascender", bottom-edge: "descender")
    #pad(x: 0.8mm, top: if orientation == "row" { 0.3mm } else { 0mm }, block(height: height, width: width - 1.6mm, align(if orientation == "row" { top } else { horizon }, body)))
  ]
}

// The month's weekday position from the week start, 0 to 6.
#let _rl-offset(data, day) = calc.rem(day.weekday - rl-field(data, "wall.weekStart") + 7, 7)

// A month's head, as the data writes it.
#let _rl-month-head(month) = _rl-shown("wall.months[].text", month.text, month.text)

// The year band: 13 months a page as columns, a row per day of the month or, aligned by
// weekday, per weekday position. `head` goes above each page's table.
#let rl-year-band(data, head: none) = {
  let wall = rl-field(data, "wall")
  let months = rl-field(data, "wall.months")
  let align-days = wall.align
  let styles = _rl-styles(data)
  let row-height = if align-days { 4mm } else { 4.9mm }
  let pages = months.chunks(13)
  for (index, page) in pages.enumerate() {
    if index > 0 { pagebreak() }
    _rl-page-size()
    head
    let offsets = page.map(month => if align-days { _rl-offset(data, month.days.first()) } else { 0 })
    let rows = calc.max(..page.zip(offsets).map(((month, offset)) => offset + month.days.len()))
    let cells = ()
    for row in range(rows) {
      let row-head = if align-days {
        rl-t(data, "sheet.weekday." + str(calc.rem(wall.weekStart - 1 + row, 7) + 1))
      } else { str(row + 1) }
      cells.push(table.cell(stroke: none, inset: (right: 1mm), align: end + horizon, text(fill: rl-muted, row-head)))
      for (month, offset) in page.zip(offsets) {
        let at = row - offset
        let day = if at >= 0 and at < month.days.len() { month.days.at(at) }
        cells.push(table.cell(
          if day == none { [] } else {
            let label = if align-days { str(int(day.date.iso.slice(8, 10))) } else { rl-t(data, "sheet.weekday." + str(day.weekday)) }
            _rl-day(
              data, day, label, 20.6mm, row-height, styles,
              name: day.holiday, week: if wall.weeks { day.week } else { 0 },
            )
          },
        ))
      }
    }
    table(
      columns: (9mm,) + (20.6mm,) * page.len(),
      rows: (6mm,) + (row-height,) * rows,
      inset: 0mm,
      stroke: 0.25mm + rl-grid-colour,
      align: start + horizon,
      table.header(
        table.cell(stroke: none)[],
        ..page.map(month => table.cell(stroke: none, inset: (x: 0.8mm), _rl-cut(text(size: 8pt, weight: "bold", _rl-month-head(month))))),
      ),
      ..cells,
    )
    _rl-page-size()
  }
}

// The month tiles: 15 months a page in 3 columns of 5, each month a small calendar with its
// weeks as rows and, with calendar weeks, a column of week numbers. `head` goes above each page.
#let rl-month-tiles(data, head: none) = {
  let wall = rl-field(data, "wall")
  let months = rl-field(data, "wall.months")
  let weeks = wall.weeks
  let width = if weeks { 7.5mm } else { 60mm / 7 }
  let styles = _rl-styles(data)
  let tile(month) = {
    let offset = _rl-offset(data, month.days.first())
    let count = calc.ceil((offset + month.days.len()) / 7)
    let cells = ()
    if weeks { cells.push(text(fill: rl-muted, rl-t(data, "calendar.weekShort"))) }
    for column in range(7) {
      cells.push(text(fill: rl-muted, rl-t(data, "sheet.weekday." + str(calc.rem(wall.weekStart - 1 + column, 7) + 1))))
    }
    for row in range(count) {
      let row-days = range(7).map(column => {
        let at = row * 7 + column - offset
        if at >= 0 and at < month.days.len() { month.days.at(at) }
      })
      if weeks {
        let first = row-days.find(day => day != none)
        let number = if first.week != 0 { _rl-shown("wall.months[].days[].week", str(first.week), str(first.week)) }
        cells.push(grid.cell(align: center + horizon, text(fill: rl-muted, number)))
      }
      for (column, day) in row-days.enumerate() {
        if day == none { cells.push([]) } else {
          cells.push(grid.cell(
            stroke: 0.25mm + rl-grid-colour,
            align: start + top,
            _rl-day(data, day, str(int(day.date.iso.slice(8, 10))), width, 6.2mm, styles, orientation: "row"),
          ))
        }
      }
    }
    block(width: 60mm, height: 46mm, grid(
      columns: (width,) * (if weeks { 8 } else { 7 }),
      rows: (4.8mm, 4mm) + (6.2mm,) * count,
      align: center + horizon,
      grid.cell(colspan: if weeks { 8 } else { 7 }, align: start + horizon, _rl-cut(text(size: 8pt, weight: "bold", _rl-month-head(month)))),
      ..cells,
    ))
  }
  for (index, page) in months.chunks(15).enumerate() {
    if index > 0 { pagebreak() }
    _rl-page-size()
    head
    for (row, tiles) in page.chunks(3).enumerate() {
      if row > 0 { v(3mm, weak: true) }
      block(breakable: false, grid(columns: (60mm,) * 3, column-gutter: 5mm, ..tiles.map(tile)))
    }
    _rl-page-size()
  }
}
