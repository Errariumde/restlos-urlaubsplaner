// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { HelpHistory, type HelpPage } from "../../../src/ui/help/history.ts";
import type { HelpTopicId } from "../../../src/ui/help/topics.ts";

const contents: HelpPage = { kind: "contents", continueWith: undefined };
const privacy: HelpPage = { kind: "topic", topic: "privacy" };
const shortcuts: HelpPage = { kind: "topic", topic: "keyboard-shortcuts" as HelpTopicId, anchor: "file" };

describe("HelpHistory", () => {
  it("starts without Back", () => {
    const history = HelpHistory.start(privacy);
    expect(history.page).toBe(privacy);
    expect(history.canBack).toBe(false);
    expect(history.back()).toBeUndefined();
  });

  it("follows and goes back with the scroll and the link", () => {
    const first = HelpHistory.start(contents).follow(privacy, { scrollTop: 120, linkIndex: 3 });
    expect(first.page).toBe(privacy);
    expect(first.canBack).toBe(true);
    const second = first.follow(shortcuts, { scrollTop: 40, linkIndex: undefined });
    expect(second.page).toBe(shortcuts);

    const one = second.back();
    expect(one?.entry).toEqual({ page: privacy, scrollTop: 40, linkIndex: undefined });
    expect(one?.history.page).toBe(privacy);
    expect(one?.history.canBack).toBe(true);

    const two = one?.history.back();
    expect(two?.entry).toEqual({ page: contents, scrollTop: 120, linkIndex: 3 });
    expect(two?.history.page).toBe(contents);
    expect(two?.history.canBack).toBe(false);
    expect(two?.history.back()).toBeUndefined();
  });

  it("leaves the old history unchanged", () => {
    const start = HelpHistory.start(contents);
    const next = start.follow(privacy, { scrollTop: 10, linkIndex: 0 });
    expect(start.page).toBe(contents);
    expect(start.canBack).toBe(false);
    next.back();
    expect(next.page).toBe(privacy);
    expect(next.canBack).toBe(true);
  });
});
