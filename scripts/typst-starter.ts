// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The data of the starter template (docs/dev/en/reference/typst-export.md, "The templates"): the example plan's leave
// overview with every row ticked, as the print dialog's download builds it, its date fixed at the first day of the
// plan's period so the committed files don't change with the day they are made. `npm run reference:typst` writes it.
import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { dayFromYmd } from "../src/engine/days.ts";
import de from "../src/ui/i18n/de.json";
import en from "../src/ui/i18n/en.json";
import type { Catalog } from "../src/ui/i18n/locale.ts";
import type { I18n } from "../src/ui/print/overview-text.ts";
import { yearsOf, type PrintSheet } from "../src/ui/print/sheet.ts";
import { typstData } from "../src/ui/print/typst/data.ts";
import { Session } from "../src/ui/worker/session.ts";

/** The plan the starter's data comes from. */
export const STARTER_PLAN = "examples/plans/beispiel-gmbh-2027.urlaub.json";

/** The committed file of the starter's data in `language`. */
export const starterDataPath = (language: "de" | "en"): string => `templates/typst/starter-data-${language}.json`;

const catalogs: Record<"de" | "en", Catalog> = { de, en };

/** The starter's data in `language`, as the text of its JSON file: indented by two spaces, with a final line break. */
export function starterData(language: "de" | "en"): string {
  const i18n: I18n = {
    t: (key, args) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args)),
    locale: language,
  };
  const session = new Session();
  const outcome = session.open(readFileSync(STARTER_PLAN, "utf8"), false, "saved");
  if (outcome.kind !== "plan") throw new Error(`${STARTER_PLAN} doesn't open as a plan`);
  const { result, meta } = outcome.state;
  const period = meta.period;
  const sheet: PrintSheet = {
    sheet: "overview",
    heading: i18n.t("print.overview.headingDefault", { years: yearsOf(period) }),
    name: "",
    signatures: true,
    date: dayFromYmd(period.from.year, period.from.month, 1),
    overview: session.printOverview(undefined),
  };
  return `${JSON.stringify(typstData(sheet, { result, meta, period, language, ...i18n }), null, 2)}\n`;
}
