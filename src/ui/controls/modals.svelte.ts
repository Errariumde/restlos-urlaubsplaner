// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { untrack } from "svelte";

/**
 * How many `<dialog>` elements opened with `showModal()` are open; a `Dialog` counts until it gave the focus
 * back. The page behind each of them is inert, and a live region there is not announced, so the hint line waits for 0
 * before it announces the resting text (docs/dev/en/reference/calendar-interaction.md, "First steps"). `Dialog` and
 * `Sheet` count themselves.
 */
class Modals {
  #count = $state(0);
  #shows = 0;

  get count(): number {
    return this.#count;
  }

  /** Counts the dialogs that opened and the other pages they showed, for `DoublePress`. Not reactive; a close doesn't change it. */
  get shows(): number {
    return this.#shows;
  }

  /** A `Dialog` opened or went on to another page. */
  shown(): void {
    this.#shows += 1;
  }

  /**
   * Counts a modal dialog that just opened; returns the function for its close, which lowers the count once. Both
   * are called from the dialogs' effects, which must not come to depend on the count they change.
   */
  opened(): () => void {
    this.#count = untrack(() => this.#count) + 1;
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      this.#count = untrack(() => this.#count) - 1;
    };
  }
}

export const modals = new Modals();
