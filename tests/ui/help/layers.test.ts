// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { pushLayer, topLayer, type HelpTarget } from "../../../src/ui/help/layers.svelte";

describe("the layer stack", () => {
  it("keeps the order and removes the right layer", () => {
    expect(topLayer()).toBeUndefined();
    const removeDialog = pushLayer(() => ({ topic: "privacy" }));
    const removeMenu = pushLayer(() => undefined);
    expect(topLayer()).toEqual({ target: undefined });
    // A layer below closes first: the top stays.
    removeDialog();
    expect(topLayer()).toEqual({ target: undefined });
    // A second removal changes nothing.
    removeDialog();
    expect(topLayer()).toEqual({ target: undefined });
    removeMenu();
    expect(topLayer()).toBeUndefined();
  });

  it("reads the target when asked", () => {
    let target: HelpTarget | undefined = { topic: "keyboard-shortcuts" };
    const remove = pushLayer(() => target);
    expect(topLayer()).toEqual({ target: { topic: "keyboard-shortcuts" } });
    target = { topic: "privacy", anchor: "browser" };
    expect(topLayer()).toEqual({ target: { topic: "privacy", anchor: "browser" } });
    target = undefined;
    expect(topLayer()).toEqual({ target: undefined });
    remove();
    expect(topLayer()).toBeUndefined();
  });

  it("reads the opener when asked, and a layer without one has none", () => {
    // Node has no DOM: two distinct objects stand for two elements.
    const first = {};
    const second = {};
    let anchor: object | undefined = first;
    const removeSheet = pushLayer(() => ({ topic: "privacy" }));
    expect(topLayer()?.opener).toBeUndefined();
    const removePopover = pushLayer(
      () => ({ topic: "keyboard-shortcuts" }),
      () => anchor,
    );
    expect(topLayer()?.opener).toBe(first);
    anchor = second;
    expect(topLayer()?.opener).toBe(second);
    removePopover();
    expect(topLayer()).toEqual({ target: { topic: "privacy" }, opener: undefined });
    removeSheet();
  });
});
