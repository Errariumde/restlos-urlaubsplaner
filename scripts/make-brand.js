// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Developer command: draws the logo and the icon into src/ui/brand/ (docs/dev/en/reference/controls.md, "Logo and icon").
// Usage: npm run brand -- <path to Lexend-Medium.ttf>
//
// Get the font with
//   nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend
// and pass <out>/share/fonts/truetype/lexend/lexend/Lexend-Medium.ttf. The font is only read here:
// the wordmark becomes path data, so no font ships with the app.
/* global console, process */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BRAND_DIR, brandFiles } from "./brand.ts";
import { outline } from "./brand-font.ts";

const fontFile = process.argv[2];
if (fontFile === undefined) {
  console.error("Usage: npm run brand -- <path to Lexend-Medium.ttf>");
  process.exit(1);
}
const name = outline(readFileSync(fontFile), "restlos", 46, 0.46);
for (const [file, text] of brandFiles(name)) {
  writeFileSync(join(BRAND_DIR, file), text);
  console.log(`wrote ${join(BRAND_DIR, file)}`);
}
