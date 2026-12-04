// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "svelte/server";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import { i18n, registerCatalog, type Locale } from "../../../src/ui/i18n/i18n.svelte.ts";
import HelpContents from "../../../src/ui/help/HelpContents.svelte";
import type { HelpTopicId } from "../../../src/ui/help/topics.ts";
import type { HelpData, HelpTopic, Quadrant } from "../../../src/ui/help/tree.ts";

const topic = (id: string, quadrant: Quadrant, title: string): HelpTopic => ({ id, quadrant, title, body: [] });

const data: HelpData = {
  topics: {
    privacy: topic("privacy", "reference", "Privacy"),
    colors: topic("colors", "reference", "Colors"),
    "first-plan": topic("first-plan", "tutorials", "Your first plan"),
    "why-units": topic("why-units", "explanation", "Why units"),
  },
  order: ["first-plan", "colors", "why-units", "privacy"],
  aliases: {},
};

function html(continueWith: HelpTopicId | undefined, locale: Locale = "en"): string {
  i18n.override = locale;
  return render(HelpContents, { props: { data, continueWith, onfollow: () => undefined, onabout: () => undefined } })
    .body.replace(/<!--[^]*?-->/g, "")
    .replace(/ class="svelte-[a-z0-9]+"/g, "")
    .replace(/ svelte-[a-z0-9]+"/g, '"');
}

beforeAll(() => {
  registerCatalog("de", de);
  registerCatalog("en", en);
});

afterAll(() => {
  i18n.override = undefined;
});

describe("HelpContents", () => {
  it("lists the quadrants in order and leaves empty ones out", () => {
    const out = html(undefined);
    expect(out).toContain('<h2 tabindex="-1" data-help-title="">Contents</h2>');
    const headings = [...out.matchAll(/<h3>([^<]*)<\/h3>/g)].map((match) => match[1]);
    expect(headings).toEqual(["Getting started", "Reference", "Background", "About restlos"]);
    expect([...html(undefined, "de").matchAll(/<h[23][^>]*>([^<]*)<\/h[23]>/g)].map((match) => match[1])).toEqual(["Inhalt", "Erste Schritte", "Nachschlagen", "Hintergrund", "Über restlos"]);
    const links = [...out.matchAll(/<a href="#([^"]+)" data-help-link="(\d+)">([^<]*)<\/a>/g)].map((match) => match.slice(1));
    expect(links).toEqual([
      ["first-plan", "0", "Your first plan"],
      ["colors", "1", "Colors"],
      ["privacy", "2", "Privacy"],
      ["why-units", "3", "Why units"],
      ["about", "4", "Version, holiday data and licenses"],
    ]);
  });

  it("ends with the link to the About page, numbered after the topics", () => {
    /** The list after the last heading, which ends the page. */
    const last = (out: string): string | undefined => out.slice(out.lastIndexOf("</h3>")).match(/^<\/h3>\s*<ul>([^]*)<\/ul>\s*<\/div>$/)?.[1];
    expect(last(html(undefined, "de"))).toBe('<li><a href="#about" data-help-link="4">Version, Feiertagsdaten und Lizenzen</a></li>');
    expect(last(html("colors" as HelpTopicId))).toBe('<li><a href="#about" data-help-link="5">Version, holiday data and licenses</a></li>');
  });

  it("shows Weiterlesen only after a topic", () => {
    expect(html(undefined)).not.toContain("Continue");
    const out = html("colors" as HelpTopicId);
    expect(out).toContain('<p><a href="#colors" data-help-link="0">Continue: Colors</a></p>');
    expect(out).toContain('<a href="#first-plan" data-help-link="1">Your first plan</a>');
    expect(html("colors" as HelpTopicId, "de")).toContain('<p><a href="#colors" data-help-link="0">Weiterlesen: Colors</a></p>');
  });
});
