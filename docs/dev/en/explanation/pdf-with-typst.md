<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# PDF with Typst

The standard HTML has a browser print view and the Typst export; the Pro HTML is planned for version 2 ([Roadmap](roadmap.md)). restlos generates the .ics itself. Typst is the only template language for the PDF. The standard HTML exports a standalone `.typ` file, or a Typst project as a zip, for the user to compile with Typst outside the app, and offers the browser print view. The Pro HTML is planned to contain Typst as WebAssembly and to create the PDF with one click. Templates are made outside the app with Typst's own tools, such as `typst watch`, and loaded ready-made, with no template editor in the app.

## Why

- **One template language:** it serves both outputs, the `.typ` export compiled with Typst outside the app and the planned Pro HTML's one-click PDF. A template the user writes works in both.
- **A `.typ` file and a print view in the standard HTML:** the reason is size. The standard HTML has a size budget of 2.5 MB ([Single-file build](../reference/architecture.md#single-file-build)), which holds the bundled Typst templates and the help. No font is embedded in version 1: Typst has Libertinus Serif built in, which the bundled templates use, the print view uses the app's sans-serif font, and a font would cost size budget. Whether the print view gets an embedded font, and whether users can give Typst fonts of their own, are questions for version 2: issue 0124 (version 2: an embedded font for the print view) and issue 0125 (version 2: fonts users give to Typst). The size of Typst as WebAssembly is still to be measured in the feasibility test before version 2, and the [roadmap's risks](roadmap.md#risks) name it: "Typst WASM large or not runnable offline". The print view gives a PDF to users without Typst.
- **A separate Pro HTML:** the standard HTML stays small and complete while the Pro HTML waits for its feasibility test.

## Why the export has this form

The form itself is in [Typst export](../reference/typst-export.md).

- **One file, and a zip beside it:** most people want a PDF, not a project. One `.typ` file is one download, and typst.app or `typst compile` takes it as it is, with nothing to unpack and no folder to keep together. Someone who adapts or writes a template needs the template, the library and the data as files of their own, to edit one and keep the others, and to replace only `data.json` when the plan changes. A zip carries them in one download too, so the dialog never starts several downloads, which browsers ask about or block. The zip is written without compression by the app itself, so it needs no new package.
- **Images as Base64 through `@preview/based`:** a single text file can't hold an image's bytes, and Typst has no Base64 decoder of its own. `based` is a small package that decodes Base64 in Typst. Only a file that holds an image imports it, so a file without images compiles offline with Typst alone, and a file with images needs the network once, when Typst fetches the package. The zip holds images as files and needs no package.
- **ASCII JSON in a raw block:** the data must reach Typst as data, never as markup or code. A raw block's text is taken literally, and only a run of backticks can end it. JSON that escapes every backtick and every character outside printable ASCII has the same value and holds neither a backtick nor a line break, so no text of the plan can end the block, whatever it holds. Without non-ASCII characters no bidirectional control can make the file look different from what Typst reads, and an editor's encoding can't change the data.

## Rejected alternatives

- **pdfmake, pdf-lib or jsPDF:** they bring a second template language beside Typst, or templates written as JavaScript.
