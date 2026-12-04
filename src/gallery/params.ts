// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { Locale } from "../ui/i18n/locale.ts";
import { SCHEMES, type Scheme } from "../ui/state/schemes.ts";

/** The gallery's sections. */
export const SECTIONS = [
  "controls",
  "form",
  "popover",
  "sheet",
  "dialog",
  "dialog-scroll",
  "help",
  "about",
  "toolbar",
  "file-status",
  "day-cell",
  "day-detail",
  "allowance",
  "main-tiles",
  "main-columns",
  "selection-bar",
] as const;
export type SectionId = (typeof SECTIONS)[number];

export const LOCALES: readonly Locale[] = ["de", "en", "en-XA", "en-XB"];
export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/** One section in one locale, mode and colour scheme: what a gallery frame, a test or a screenshot shows. */
export interface Combination {
  section: SectionId;
  locale: Locale;
  mode: Mode;
  scheme: Scheme;
}

function oneOf<T extends string>(values: readonly T[], value: string | undefined): T | undefined {
  return values.find((candidate) => candidate === value);
}

/**
 * The combination from `?section=…&locale=…&mode=…&scheme=…`, or undefined unless all four name a known value: the
 * gallery then shows the overview of every combination. Without `scheme` the scheme is "standard".
 */
export function combinationFrom(search: string): Combination | undefined {
  // Read by hand: this module is also type-checked without the DOM types (tests/), where URLSearchParams is missing.
  const params = new Map<string, string>();
  for (const pair of search.replace(/^\?/, "").split("&")) {
    const [name = "", value = ""] = pair.split("=").map((part) => decodeURIComponent(part.replaceAll("+", " ")));
    if (name !== "" && !params.has(name)) params.set(name, value);
  }
  const section = oneOf(SECTIONS, params.get("section"));
  const locale = oneOf(LOCALES, params.get("locale"));
  const mode = oneOf(MODES, params.get("mode"));
  const scheme = oneOf(SCHEMES, params.get("scheme") ?? "standard");
  return section && locale && mode && scheme ? { section, locale, mode, scheme } : undefined;
}

/** The query string that shows `combination` alone; it leaves out the scheme "standard". */
export function searchFor(combination: Combination): string {
  const { section, locale, mode, scheme } = combination;
  const search = `?section=${encodeURIComponent(section)}&locale=${encodeURIComponent(locale)}&mode=${encodeURIComponent(mode)}`;
  return scheme === "standard" ? search : `${search}&scheme=${encodeURIComponent(scheme)}`;
}

/**
 * Every combination, section by section: "standard" in every mode and locale, then each other scheme in every mode in
 * `de` only, as colours don't depend on the locale.
 */
export function allCombinations(): Combination[] {
  return SECTIONS.flatMap((section) => [
    ...MODES.flatMap((mode) => LOCALES.map((locale): Combination => ({ section, locale, mode, scheme: "standard" }))),
    ...SCHEMES.filter((scheme) => scheme !== "standard").flatMap((scheme) =>
      MODES.map((mode): Combination => ({ section, locale: "de", mode, scheme })),
    ),
  ]);
}
