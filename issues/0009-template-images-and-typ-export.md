---
status: done
priority: 3
area: templates, export
branch: typst-templates
created: 2026-10-18
closed: 2026-11-27
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Template images and the `.typ` export

## Problem

PDF templates may contain images such as a company logo (decided for the file-format branch: `templates[].images` with `name`, `type` and Base64 `data`, PNG, JPEG or SVG, at most 1 MB each and 2 MB per template). The standard HTML exports a `.typ` file that the user compiles with Typst; with images, that export has to deliver more than one file, and a single download can't.

## Context

- `docs/dev/en/reference/file-format.md`, "Templates" and "Limits".
- `docs/dev/en/explanation/pdf-with-typst.md`.
- `docs/SPEC.md`, "Own templates: workflow and help".

## Acceptance criteria

- [x] It is decided how the `.typ` export delivers a template's images (for example several downloads, an archive written without a new package, or SVG inlined into the `.typ` text where possible), and the help explains it.
  - As built: the print dialog downloads either one `.typ` file, which holds each image as Base64 that `@preview/based` decodes, or a Typst project as a store-only zip written by the app, with the images under `images/` (`docs/dev/en/reference/typst-export.md`, "Downloads", "The single file" and "The project zip"). The help's explanation stays for the help package.
- [x] The template interface says how a template refers to its images.
  - As built: a template shows an image with `rl-image(data, key)` of the library, and the data's `images` maps each key to `{path}` in the zip or `{base64}` in the single file (`docs/dev/en/reference/typst-export.md`, "The library"; `docs/dev/en/reference/typst-data.md`).
- [x] Images reach only Typst or an `<img>` element; an SVG is never inserted into the page as markup.
  - As built: the page shows no image at all, only names, sizes and counts (`docs/dev/en/reference/print.md`, "The Vorlagen page"); an image reaches only the downloaded Typst file, as Base64 in the single file's data or under `images/` in the zip (`docs/dev/en/reference/typst-export.md`, "Own templates").

## Notes

Typst can read an SVG from a string in the `.typ` text itself (`image(bytes("<svg …>"))`), but a PNG or JPEG needs a file next to it.

- Decided on 2026-10-23 to settle with this issue: an invalid image, or one over its size limit, dropped its whole template. When the export is built, decide whether only the image is dropped and the export reports it missing, in line with `textTooLong`, where an over-long optional text drops only the text.
- Decided on 2026-11-27 for the own templates: an image that fails a check drops only itself, with the Error `imageDropped` and its reason, so the open asks before it opens the file without the image and a save never loses it silently. The reader checks each image's size, the kept images' total, its key, its magic bytes and, for an SVG, anything that could load another file or run code (`docs/dev/en/reference/file-format.md`, "Templates"). An image of a broken shape, such as invalid Base64, still drops its template, since that is a broken file. A template that asks `rl-image` for a key the data lacks draws a framed box with the key, so a dropped image shows where it belongs and the template still compiles (`docs/dev/en/reference/typst-export.md`, "The library").
