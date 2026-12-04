// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help dialog's way back (docs/dev/en/reference/help.md, "The dialog"): the page shown and the pages left for it,
// each with where it was scrolled to and which link was followed. Immutable: each step gives a new history.

import type { HelpTopicId } from "./topics.ts";

/**
 * A page of the help: the Contents page, with the topic its "Weiterlesen" links to, fixed when the page is shown so
 * that "Zurück" finds it as it was left; a topic with an optional anchor in it; or the About page.
 */
export type HelpPage =
  | { readonly kind: "contents"; readonly continueWith: HelpTopicId | undefined }
  | { readonly kind: "topic"; readonly topic: HelpTopicId; readonly anchor?: string | undefined }
  | { readonly kind: "about" };

/** A page that was left: where its content was scrolled to, and the index of the link followed from it, if any. */
export interface HelpEntry {
  readonly page: HelpPage;
  readonly scrollTop: number;
  readonly linkIndex: number | undefined;
}

export class HelpHistory {
  /** The page shown. */
  readonly page: HelpPage;
  /** The pages left for it, the last one left at the end. */
  readonly #left: readonly HelpEntry[];

  private constructor(page: HelpPage, left: readonly HelpEntry[]) {
    this.page = page;
    this.#left = left;
  }

  /** A history that shows the page and has nothing to go back to. */
  static start(page: HelpPage): HelpHistory {
    return new HelpHistory(page, []);
  }

  /** Whether there is a page to go back to. */
  get canBack(): boolean {
    return this.#left.length > 0;
  }

  /** Shows the page `to`, keeping the page shown with its scroll position and the followed link for the way back. */
  follow(to: HelpPage, from: { scrollTop: number; linkIndex: number | undefined }): HelpHistory {
    return new HelpHistory(to, [...this.#left, { page: this.page, scrollTop: from.scrollTop, linkIndex: from.linkIndex }]);
  }

  /** The history one page back, with where to scroll and which link to focus there; undefined with nothing to go back to. */
  back(): { history: HelpHistory; entry: HelpEntry } | undefined {
    const entry = this.#left.at(-1);
    if (!entry) return undefined;
    return { history: new HelpHistory(entry.page, this.#left.slice(0, -1)), entry };
  }
}
