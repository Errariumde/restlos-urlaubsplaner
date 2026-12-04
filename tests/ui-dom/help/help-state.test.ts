// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { render } from "svelte/server";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import { i18n, registerCatalog } from "../../../src/ui/i18n/i18n.svelte.ts";
import HelpContents from "../../../src/ui/help/HelpContents.svelte";
import { help } from "../../../src/ui/help/help.svelte.ts";
import type { HelpPage } from "../../../src/ui/help/history.ts";
import type { HelpData } from "../../../src/ui/help/tree.ts";

const data: HelpData = {
  topics: {
    colors: { id: "colors", quadrant: "reference", title: "Colors", body: [] },
    privacy: { id: "privacy", quadrant: "reference", title: "Privacy", body: [] },
  },
  order: ["colors", "privacy"],
  aliases: {},
};

/** The Contents page as it renders for the page: each link's index and target. */
function links(page: HelpPage): string[][] {
  if (page.kind !== "contents") throw new Error("not the Contents page");
  const out = render(HelpContents, { props: { data, continueWith: page.continueWith, onfollow: () => undefined, onabout: () => undefined } }).body;
  return [...out.matchAll(/<a href="#([^"]+)" data-help-link="(\d+)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[2]!, match[1]!, match[3]!]);
}

beforeAll(() => {
  registerCatalog("de", de);
  registerCatalog("en", en);
  i18n.override = "en";
});

afterAll(() => {
  i18n.override = undefined;
  help.close();
});

describe("help", () => {
  it("goes back to the Contents page as it was left", () => {
    help.show({}, undefined);
    const left = help.history.page;
    expect(left).toStrictEqual({ kind: "contents", continueWith: undefined });
    const shown = links(left);
    expect(shown[1]).toEqual(["1", "privacy", "Privacy"]);

    help.go(help.history.follow({ kind: "topic", topic: "privacy" }, { scrollTop: 30, linkIndex: 1 }));
    expect(help.lastRead).toBe("privacy");

    const step = help.history.back();
    expect(step).toBeDefined();
    help.go(step!.history);
    expect(help.history.page).toStrictEqual({ kind: "contents", continueWith: undefined });
    expect(links(help.history.page)[step!.entry.linkIndex!]).toEqual(["1", "privacy", "Privacy"]);
  });

  it("shows Weiterlesen on a Contents page opened after a topic", () => {
    help.show({ topic: "privacy" }, undefined);
    help.go(help.history.follow(help.contentsPage(), { scrollTop: 0, linkIndex: undefined }));
    expect(help.history.page).toStrictEqual({ kind: "contents", continueWith: "privacy" });
    expect(links(help.history.page)[0]).toEqual(["0", "privacy", "Continue: Privacy"]);
    help.show({}, undefined);
    expect(help.history.page).toStrictEqual({ kind: "contents", continueWith: "privacy" });
  });
});
