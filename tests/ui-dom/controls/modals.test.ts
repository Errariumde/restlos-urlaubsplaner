// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { modals } from "../../../src/ui/controls/modals.svelte.ts";

// `Dialog` and `Sheet` call `opened()` at `showModal()` and the returned function at the close or when they are
// destroyed while open; the e2e tests cover that. Each test here lowers what it raised, so the count starts at 0.
describe("modals", () => {
  it("two open dialogs count two, and each close lowers by one", () => {
    expect(modals.count).toBe(0);
    const closeFirst = modals.opened();
    const closeSecond = modals.opened();
    expect(modals.count).toBe(2);
    closeFirst();
    expect(modals.count).toBe(1);
    closeSecond();
    expect(modals.count).toBe(0);
  });

  it("counts what dialogs show, which a close doesn't change", () => {
    const before = modals.shows;
    const close = modals.opened();
    expect(modals.shows).toBe(before);
    modals.shown();
    expect(modals.shows).toBe(before + 1);
    close();
    expect(modals.shows).toBe(before + 1);
  });

  it("a returned function lowers only once", () => {
    const close = modals.opened();
    close();
    close();
    expect(modals.count).toBe(0);
  });
});
