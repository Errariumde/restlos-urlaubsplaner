// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "svelte/server";
import AboutPage from "../../../src/ui/about/AboutPage.svelte";
import type { AboutData } from "../../../src/ui/about/types.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import { i18n, registerCatalog, type Locale } from "../../../src/ui/i18n/i18n.svelte.ts";

const DATA: AboutData = {
  version: "1.2.3",
  repository: "https://github.com/errariumde/restlos-urlaubsplaner",
  holidays: [{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-10-18" }],
  licence: { id: "EUPL-1.2", text: "EUPL <text> & more" },
  components: [
    { name: "ical.js", version: "2.2.1", licence: "MPL-2.0", text: "MPL </script> text", source: "https://github.com/kewisch/ical.js" },
    { name: "Lucide", version: "1.60.0", licence: "ISC AND MIT", text: "ISC text" },
  ],
  logo: '<svg><path fill="currentColor"/></svg>',
};

function html(locale: Locale, data: AboutData = DATA): string {
  i18n.override = locale;
  return render(AboutPage, { props: { data, locale } })
    .body.replace(/<!--[^]*?-->/g, "")
    .replace(/ class="svelte-[a-z0-9]+"/g, "")
    .replace(/ svelte-[a-z0-9]+"/g, '"');
}

/** The texts of the page's paragraphs, tags removed. */
function paragraphs(out: string): string[] {
  return [...out.matchAll(/<p>([^]*?)<\/p>/g)].map((match) => match[1]!.replace(/<[^>]+>/g, ""));
}

const count = (out: string, text: string): number => out.split(text).length - 1;

beforeAll(() => {
  registerCatalog("de", de);
  registerCatalog("en", en);
});

afterAll(() => {
  i18n.override = undefined;
});

describe("AboutPage", () => {
  it("shows the title, version, data status and links in German", () => {
    const out = html("de");
    const headings = [...out.matchAll(/<(h[234])[^>]*>([^<]*)<\/h[234]>/g)].map((match) => [match[1], match[2]]);
    expect(headings).toEqual([
      ["h2", "Über restlos"],
      ["h3", "Lizenz"],
      ["h3", "Enthaltene Software"],
      ["h4", "ical.js 2.2.1"],
      ["h4", "Lucide 1.60.0"],
    ]);
    expect(out).toContain('<h2 tabindex="-1" data-help-title="">Über restlos</h2>');
    const texts = paragraphs(out);
    expect(texts).toContain("Version 1.2.3");
    expect(texts).toContain("Feiertage in Deutschland: Quellen geprüft am 18. Oktober 2026");
    for (const url of ["https://github.com/errariumde/restlos-urlaubsplaner", "https://github.com/errariumde/restlos-urlaubsplaner/issues/new/choose"]) {
      const text = url.slice("https://".length);
      expect(out).toContain(`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} <span>(Webseite, öffnet einen neuen Tab)</span></a>`);
    }
    expect(texts).toContain("Quellcode und neue Versionen: github.com/errariumde/restlos-urlaubsplaner (Webseite, öffnet einen neuen Tab)");
    expect(texts).toContain("Fehler melden: github.com/errariumde/restlos-urlaubsplaner/issues/new/choose (Webseite, öffnet einen neuen Tab)");
  });

  it("names the copyright holder right after the licence, in both languages", () => {
    for (const [language, licence, copyright] of [
      ["de", "restlos ist freie Software unter der EUPL 1.2 und kommt ohne jede Gewährleistung.", "© 2026 Die Autorinnen und Autoren von restlos-urlaubsplaner"],
      ["en", "restlos is free software under the EUPL 1.2 and comes without any warranty.", "© 2026 The restlos-urlaubsplaner authors"],
    ] as const) {
      const texts = paragraphs(html(language));
      expect(texts[texts.indexOf(licence) + 1]).toBe(copyright);
    }
  });

  it("gives the range when the dates differ, in English", () => {
    const data: AboutData = { ...DATA, holidays: [{ ...DATA.holidays[0]!, last: "2026-12-01" }] };
    expect(paragraphs(html("en", data))).toContain("Holidays in Germany: sources checked between 18 October 2026 and 1 December 2026");
  });

  it("puts each licence text in a closed details with an English pre", () => {
    const out = html("de");
    const details = [...out.matchAll(/<details([^>]*)>([^]*?)<\/details>/g)];
    expect(details).toHaveLength(3);
    for (const [, attributes] of details) expect(attributes).not.toContain("open");
    const summaries = [...out.matchAll(/<summary>([^]*?)<\/summary>/g)].map((match) => match[1]);
    expect(summaries).toEqual(["Lizenztext der EUPL 1.2 (Englisch)", "Lizenztext von ical.js (Englisch)", "Lizenztext von Lucide (Englisch)"]);
    expect(summaries.join("")).not.toMatch(/<h\d/);
    const pres = [...out.matchAll(/<pre([^>]*)>([^]*?)<\/pre>/g)];
    expect(pres.map((match) => match[1])).toEqual([' lang="en"', ' lang="en"', ' lang="en"']);
    expect(pres.map((match) => match[2])).toEqual(["EUPL &lt;text> &amp; more", "MPL &lt;/script> text", "ISC text"]);
  });

  it("names each component's licence in English and links ical.js's source only", () => {
    const out = html("en");
    expect(out).toContain('<span lang="en">ISC AND MIT</span>');
    expect(out).toContain('<span lang="en">MPL-2.0</span>');
    expect(count(out, 'href="https://github.com/kewisch/ical.js"')).toBe(1);
    expect(paragraphs(out)).toContain("Source code: github.com/kewisch/ical.js (web page, opens a new tab)");
    expect(count(out, "Source code:")).toBe(1);
  });

  it("links the EUPL's languages and the four licences", () => {
    const out = html("en");
    for (const [url, text] of [
      ["https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12", "interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12"],
      ["https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"],
      ["https://spdx.org/licenses/MIT-0.html", "MIT-0"],
      ["https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0"],
      ["https://openfontlicense.org/", "SIL Open Font License 1.1"],
    ]) {
      expect(count(out, `href="${url}"`)).toBe(1);
      expect(out).toContain(`<a href="${url}" target="_blank" rel="noopener noreferrer">${text} <span>(web page, opens a new tab)</span></a>`);
    }
    const items = [...out.matchAll(/<li>([^]*?)<\/li>/g)].map((match) => match[1]!.replace(/<[^>]+>/g, ""));
    expect(items).toEqual([
      "Help texts: CC BY 4.0 (web page, opens a new tab)",
      "Templates, examples and rule sets from restlos: MIT-0 (web page, opens a new tab)",
      "restlos's logo and app icon: CC BY-SA 4.0 (web page, opens a new tab)",
      "The logo's wordmark, drawn from the Lexend typeface: SIL Open Font License 1.1 (web page, opens a new tab)",
    ]);
  });

  it("renders no image before the colour is read", () => {
    expect(html("en")).not.toContain("<img");
  });
});
