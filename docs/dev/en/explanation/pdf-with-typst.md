<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# PDF with Typst

PDF output and the .ics export are planned for version 1, and the Pro HTML for version 2 ([Roadmap](roadmap.md)). restlos is planned to generate the .ics itself. Typst is planned as the only template language for the PDF. The standard HTML is planned to export a standalone `.typ` file for the user to compile with Typst outside the app, and to offer a browser print view. The Pro HTML is planned to contain Typst as WebAssembly and to create the PDF with one click. Templates are planned to be made outside the app with Typst's own tools, such as `typst watch`, and loaded ready-made, with no template editor in the app.

## Why

- **One template language:** it serves both planned outputs, the `.typ` export compiled with Typst outside the app and the Pro HTML's one-click PDF. A template the user writes works in both.
- **A `.typ` file and a print view in the standard HTML:** the reason is size. The standard HTML has a size budget of 600 KB ([Single-file build](../reference/architecture.md#single-file-build)), which is planned to hold the help, the templates and one font as well. The size of Typst as WebAssembly is still to be measured in the feasibility test before version 2, and the [roadmap's risks](roadmap.md#risks) name it: "Typst WASM large or not runnable offline". The planned print view gives a PDF to users without Typst.
- **A separate Pro HTML:** the standard HTML stays small and complete while the Pro HTML waits for its feasibility test.

## Rejected alternatives

- **pdfmake, pdf-lib or jsPDF:** they bring a second template language beside Typst, or templates written as JavaScript.
