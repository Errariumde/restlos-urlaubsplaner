// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { SvelteMap } from "svelte/reactivity";
import type { DayNumber } from "../../engine/days.ts";

/**
 * The note dialog's unsaved drafts, one per date, in page memory only: never in the file, gone when the page closes.
 * `forDocument` takes the key of the document on screen (`app.shows`); another key empties the drafts, so a draft
 * never shows in another plan.
 */
export class NoteDrafts {
  readonly #drafts = new SvelteMap<DayNumber, string>();
  #key: unknown;

  /** The draft of `day`; an empty text is a draft too, `undefined` is none. */
  get(day: DayNumber): string | undefined {
    return this.#drafts.get(day);
  }

  set(day: DayNumber, text: string): void {
    this.#drafts.set(day, text);
  }

  drop(day: DayNumber): void {
    this.#drafts.delete(day);
  }

  /** The document on screen is `key`; when it differs from the last one, the drafts are emptied. */
  forDocument(key: unknown): void {
    if (key === this.#key) return;
    this.#key = key;
    this.#drafts.clear();
  }
}

/** The page's drafts. */
export const noteDrafts = new NoteDrafts();
