// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { HelpHistory } from "../../../src/ui/help/history.ts";
import { describe, expect, it } from "vitest";
import type { HelpTopicId } from "../../../src/ui/help/topics.ts";
import type { HelpData, HelpTopic } from "../../../src/ui/help/tree.ts";
import { landingOf, viewOf } from "../../../src/ui/help/view.ts";

const privacy: HelpTopic = { id: "privacy", quadrant: "reference", title: "Privacy", body: [] };
const data: HelpData = { topics: { privacy }, order: ["privacy"], aliases: {} };

describe("viewOf", () => {
  it("is missing without data", () => {
    expect(viewOf(undefined, { kind: "contents", continueWith: undefined })).toEqual({ kind: "missing" });
    expect(viewOf(undefined, { kind: "topic", topic: "privacy" })).toEqual({ kind: "missing" });
  });

  it("is missing for a topic the data lacks", () => {
    expect(viewOf(data, { kind: "topic", topic: "colors" as HelpTopicId })).toEqual({ kind: "missing" });
  });

  it("gives the topic or the contents", () => {
    expect(viewOf(data, { kind: "topic", topic: "privacy", anchor: "plan" })).toEqual({ kind: "topic", topic: privacy });
    const contents = viewOf(data, { kind: "contents", continueWith: undefined });
    expect(contents).toEqual({ kind: "contents", data });
    expect(contents.kind === "contents" && contents.data).toBe(data);
  });
});

describe("landingOf", () => {
  const contents = { kind: "contents", continueWith: undefined } as const;
  const start = HelpHistory.start(contents);
  const there = start.follow({ kind: "topic", topic: "privacy", anchor: "plan" }, { scrollTop: 40, linkIndex: 2 });

  it("is Schließen on the missing view, also after a page change or Zurück", () => {
    expect(landingOf({ kind: "missing" }, start, undefined)).toEqual({ kind: "close" });
    expect(landingOf({ kind: "missing" }, there, undefined)).toEqual({ kind: "close" });
    const backed = there.back();
    expect(landingOf({ kind: "missing" }, backed?.history ?? start, backed)).toEqual({ kind: "close" });
  });

  it("is the place Zurück returned to, only for the history it made", () => {
    const backed = there.back();
    const history = backed?.history ?? start;
    expect(landingOf({ kind: "contents", data }, history, backed)).toEqual({ kind: "back", scrollTop: 40, linkIndex: 2 });
    expect(landingOf({ kind: "contents", data }, start, backed)).toEqual({ kind: "page", anchor: undefined });
  });

  it("is the page's anchor or its title", () => {
    expect(landingOf({ kind: "topic", topic: privacy }, there, undefined)).toEqual({ kind: "page", anchor: "plan" });
    expect(landingOf({ kind: "contents", data }, start, undefined)).toEqual({ kind: "page", anchor: undefined });
  });
});
