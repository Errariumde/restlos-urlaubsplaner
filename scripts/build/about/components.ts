// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The components bundled into the app whose licences the About page carries, and the licences the build accepts
// (docs/dev/en/reference/about.md, "Components").

/** The bundle a package's code goes into: the page's chunk or the engine worker's. */
export type Bundle = "page" | "worker";

/**
 * The npm packages bundled into the app, in the order the About page lists them. A package counts as bundled exactly
 * when one of its files is among a chunk's module IDs. A newly bundled package fails the build until it is listed here.
 */
export const PACKAGES: readonly { readonly name: string; readonly bundle: Bundle }[] = [
  { name: "@formatjs/fast-memoize", bundle: "page" },
  { name: "@formatjs/icu-messageformat-parser", bundle: "page" },
  { name: "@formatjs/icu-skeleton-parser", bundle: "page" },
  { name: "clsx", bundle: "page" },
  { name: "ical.js", bundle: "worker" },
  { name: "intl-messageformat", bundle: "page" },
  { name: "svelte", bundle: "page" },
];

/** The Lucide icons in src/ui/icons/, listed after the packages; the licence file is lucide-static's, copied unchanged. */
export const LUCIDE = { name: "Lucide", version: "1.60.0", licence: "ISC AND MIT", file: "src/ui/icons/LICENSE.txt" } as const;

/**
 * The SPDX licences a bundled package may have. Before adding one, check what it asks of an app delivered as a single
 * file; a package with another licence fails the build.
 */
export const KNOWN_LICENCES: ReadonlySet<string> = new Set(["MIT", "ISC", "BSD-3-Clause", "MPL-2.0"]);
