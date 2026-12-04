// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The built-in colour schemes (docs/dev/en/reference/colors.md, "Colour schemes"), in a module free of Svelte's runes
// so the gallery's parameters and the tests in Node can import them.

/** The built-in colour schemes. */
export const SCHEMES = ["standard", "contrast", "cvd"] as const;
export type Scheme = (typeof SCHEMES)[number];
