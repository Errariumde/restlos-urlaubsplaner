// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// About data for the gallery's About section, with fixed values so that its images don't change with each release,
// holiday data check or dependency update: one country with two different dates (the range form), two made-up
// components (one with a source, one with a licence expression of two licences) and the EUPL's first paragraph.
// The logo is the real one.
import logo from "../../ui/brand/restlos-logo.svg?raw";
import type { AboutData } from "../../ui/about/types.ts";

/** The EUPL's text cut to its title and first paragraph. */
const EUPL_START = `EUROPEAN UNION PUBLIC LICENCE v. 1.2
EUPL © the European Union 2007, 2016

This European Union Public Licence (the ‘EUPL’) applies to the Work (as defined below) which is provided under the
terms of this Licence. Any use of the Work, other than as authorised under this Licence is prohibited (to the extent such
use is covered by a right of the copyright holder of the Work).`;

/** The sample About data. */
export function aboutSample(): AboutData {
  return {
    version: "1.2.3",
    repository: "https://github.com/errariumde/restlos-urlaubsplaner",
    holidays: [{ country: "DE", nameKey: "country.DE", first: "2026-03-02", last: "2026-11-16" }],
    licence: { id: "EUPL-1.2", text: EUPL_START },
    components: [
      {
        name: "sample-parser",
        version: "2.0.1",
        licence: "MPL-2.0",
        text: "Sample Parser Licence\n\nThis made-up text stands for the licence text of a component whose licence asks for a link to its source.",
        source: "https://example.org/sample-parser",
      },
      {
        name: "sample-icons",
        version: "0.5.0",
        licence: "ISC AND MIT",
        text: "Sample Icons Licence\n\nThis made-up text stands for the two licence texts of a component under two licences.",
      },
    ],
    logo,
  };
}
