// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The shape of the About page's data: the build collects it from the repository and node_modules
// (scripts/build/about/collect.ts) and embeds it as one JSON data block that the page reads.

/** A bundled component with its licence: its name, version, SPDX expression and licence text. */
export interface AboutComponent {
  readonly name: string;
  readonly version: string;
  /** The SPDX expression, as the component states it. */
  readonly licence: string;
  /** The licence text, followed by the text of a NOTICE file where the component has one. */
  readonly text: string;
  /** The HTTPS URL of the component's source, where its licence asks for one (MPL-2.0). */
  readonly source?: string;
}

/** The data status of one country's holiday rules: the oldest and the newest `checked` date of its sources. */
export interface HolidayStatus {
  readonly country: string;
  readonly nameKey: string;
  /** ISO date. */
  readonly first: string;
  /** ISO date. */
  readonly last: string;
}

/** Everything the About page shows that the build knows. */
export interface AboutData {
  /** The version of restlos, from package.json. */
  readonly version: string;
  /** The HTTPS URL of restlos's source repository. */
  readonly repository: string;
  readonly holidays: readonly HolidayStatus[];
  /** restlos's own licence: its SPDX identifier and full text. */
  readonly licence: { readonly id: string; readonly text: string };
  /** The bundled components, in the order the page lists them. */
  readonly components: readonly AboutComponent[];
  /** The SVG text of the logo. */
  readonly logo: string;
}
