<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Create your own PDF template

A template of your own lays out a sheet for Typst, the program that makes the PDF. You write it with Typst outside restlos, then load it on the [templates page](print#templates) of the dialog {ui:print.title}. Typst 0.14 or later reads the templates.

## Get the starter template {#starter}

1. Open {ui:toolbar.print} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar.
2. Open {ui:typ.heading} and press {ui:typ.templates}.
3. Press {ui:typ.starter}.

You get a Typst project as a `.zip`: `Starter-template.zip` in English, `Startvorlage.zip` in German. It holds a template for the leave overview with comments, in the language of the app, and the data of the example plan's leave overview.

To start from the year band or the month tiles instead, choose that sheet in {ui:print.sheet}. Then download {ui:typ.zip} with its built-in template. The project holds the template as `template-band.typ` or `template-tiles.typ`.

## Edit it on your computer {#local}

1. Install the Typst program, version 0.14 or later. It is on github.com/typst/typst.
2. Unpack the `.zip` into a new, empty folder. A template can read every file in its folder, and through a symbolic link files outside it.
3. In a terminal, in that folder, run:

   ```sh
   typst watch plan.typ
   ```

   Typst makes `plan.pdf` and makes it again after each change.
4. Open `plan.pdf` in a PDF viewer that reloads the file after each change.
5. Change the template: the file whose name starts with `template-`, such as `template-starter.typ`. Its comments mark the places to change with `CHANGE HERE`, in German `HIER ÄNDERN`.
6. Keep line 1 as it is. On line 2, change only the name after `name=`. It may have up to 200 characters: letters, digits, spaces, `.`, `_` and `-`.
7. Show the data where the sheet needs it, inside the braces of `sheet`, where the starter's own calls stand. There a call needs no `#`. `rl-text` sets the text of a field, with the settings of Typst's `text`:

   ```typst
   rl-text(data, "heading", size: 16pt)
   ```

   A path joins fields with `.` and gives a list's items by their index from 0, such as `"overview.lines.0.days"`. Every field is in the [table of the Typst data](typst-data#fields).
8. For a text of the sheets, such as the leave overview's footnote, use `rl-t` with its key from the [texts](typst-data#texts):

   ```typst
   rl-t(data, "sheet.overview.footnote")
   ```

When a field is missing, Typst stops and its message names the field's path. For data of your own plan, download a project of the same sheet with {ui:typ.zip} and unpack it into a new folder. Then copy only its `data.json` into your folder.

## Edit it on typst.app {#typst-app}

On typst.app you upload your leave to another service. In restlos itself it stays on your device ([Privacy](privacy#plan)).

1. Sign in to typst.app and create an empty project.
2. Upload the unpacked files of the project to it.
3. Make `plan.typ` the main file.
4. Change the template as in steps 5 to 8 [on your computer](#local).
5. Download the changed template file, the one whose name starts with `template-`, from the project to your computer.

Use the project for a template, not {ui:typ.one}. The single file holds the library and the data too, and {ui:typ.load} doesn't take it.

## Load the template into restlos {#load}

1. On the [templates page](print#templates), press {ui:typ.load}.
2. Choose the changed template file, such as `template-starter.typ`. Don't choose `plan.typ`: restlos refuses it and says to load the file beside it whose name starts with `template-`.
3. Press {ui:dialog.back}, then choose the template in {ui:typ.template} in {ui:typ.heading} and press {ui:typ.download}.

For a [rule set on screen](rule-sets#edit), {ui:typ.templates} in the menu {ui:toolbar.ruleSet} opens the templates page in a dialog of its own, and the template goes into the rule set. restlos stores the template in the plan and saves it with the plan file. The file may have up to 512 KB. Its data version may not be newer than the app's. A template of an older data version loads, but it is unavailable in {ui:typ.template} and can't be exported. A plan holds up to 20 templates, and a 21st is refused. A template with the name of one in the plan replaces that one when you press {ui:typ.replace}, and its images stay.

For an image, such as a logo, press {ui:typ.addImages} on the template's row. It takes PNG, JPEG and SVG images, each up to 1 MB and together up to 2 MB. The row shows each image's key, which the template reads:

```typst
rl-image(data, "logo.png", width: 3cm)
```

Without the image, `rl-image` draws a box with the key in it. {ui:typ.exportProject} downloads a project with the template, its images and the data of the plan on screen.

## Lay it over your employer's form {#overlay}

A template can also lay the data over a form that you have as a PDF. According to Typst's documentation, Typst 0.14 and later use a PDF page as an image, and a page's `background` lies behind its content. It also says that the PDF may not be protected by a password.

1. Copy the form into the project's folder, such as `form.pdf`.
2. In the template, replace the starter's `set page(…)` line with this one. It sets the page without a margin, the form behind it and a grid of 10 mm over it:

   ```typst
   set page(paper: "a4", margin: 0mm, background: image("form.pdf", width: 100%), foreground: rl-debug-grid())
   ```

   `image` takes the PDF's first page. For another page, add `page:` with its number, such as `page: 2`.
3. Remove the starter's content between `set text(…)` and `body`: the heading, the name, the period, the personnel number and department, the table, the sum and the signatures. Keep `rl-check`, `set text(…)` and `body`.
4. Put each field on the form with Typst's `place`. According to Typst's documentation, `place` puts the field in the page's text area, where its alignment says, and `dx` and `dy` move it from there. With `top + left` and without a margin, that is the page's top left corner. Read `dx` and `dy` off the grid:

   ```typst
   place(top + left, dx: 40mm, dy: 30mm, rl-text(data, "overview.name"))
   ```

   The numbers are only an example.
5. When every field sits right, remove `foreground: rl-debug-grid()`.

restlos stores no PDF with a template, only images of the types `.png`, `.jpg`, `.jpeg` and `.svg`. Its downloads hold no other file of your folder, so they don't hold `form.pdf`. For the way back into restlos:

1. Save an image of the form in one of these types, of up to 1 MB, such as `form.png`.
2. In the `set page(…)` line, read it with `rl-image` in place of `image`:

   ```typst
   background: rl-image(data, "form.png", width: 100%)
   ```

3. Load the template, then add the image with {ui:typ.addImages} on its row.
4. Your folder's `data.json` has no `form.png`, so the PDF in your folder shows a box with the key in place of the form. For a project with the image, press {ui:typ.exportProject} on the template's row.
