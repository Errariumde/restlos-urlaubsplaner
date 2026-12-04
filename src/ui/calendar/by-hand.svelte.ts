// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { DayNumber } from "../../engine/days.ts";
import type { DayByHand } from "../worker/protocol.ts";

/**
 * The note and the change by hand of the day the day detail shows, loaded through `load` (`app.dayByHand`, or a
 * session's in the gallery). The owner calls `show` with the day and the plan state on screen, from an effect: a new
 * state (an edit, an undo or a redo while the detail is open) loads the day again, and an answer for a day or a state
 * shown before is dropped. While the same day loads for a new state, the answer before stays; another day shows
 * nothing until its answer comes. A rule set's loader gives `undefined`, and so does one that rejects.
 *
 * It also holds the dialog the person asked for (`want`): it is `open` once the day's value is there, and `waiting`
 * until then. Another day, no day, or a load that ends without a value forgets it, so a dialog never opens after the
 * person has moved on.
 */
export class DayByHandState<Dialog extends string = string> {
  readonly #load: (day: DayNumber) => Promise<DayByHand | undefined>;
  #value = $state<DayByHand | undefined>();
  #wanted = $state<Dialog>();
  /** The day and the state of the newest `show`, not reactive, so the owner's effect depends on neither. */
  #day: DayNumber | undefined;
  #key: unknown;
  /** Counts the loads; only the newest one's answer is taken. */
  #run = 0;

  constructor(load: (day: DayNumber) => Promise<DayByHand | undefined>) {
    this.#load = load;
  }

  get value(): DayByHand | undefined {
    return this.#value;
  }

  /** The dialog asked for, once the day's value is there. */
  get open(): Dialog | undefined {
    return this.#value === undefined ? undefined : this.#wanted;
  }

  /** The dialog asked for while the day's value is still on its way. */
  get waiting(): Dialog | undefined {
    return this.#value === undefined ? this.#wanted : undefined;
  }

  /** Asks for `dialog` on the day shown; nothing without a day. */
  want(dialog: Dialog): void {
    if (this.#day !== undefined) this.#wanted = dialog;
  }

  /** The dialog closed, or the wish goes. */
  forget(): void {
    this.#wanted = undefined;
  }

  /** Shows `day` (`undefined` for none) for the plan state `stateKey`; loads when either differs from the last call. */
  show(day: DayNumber | undefined, stateKey: unknown): void {
    if (day === this.#day && stateKey === this.#key) return;
    const otherDay = day !== this.#day;
    this.#day = day;
    this.#key = stateKey;
    const run = ++this.#run;
    if (day === undefined || otherDay) {
      this.#value = undefined;
      this.#wanted = undefined;
    }
    if (day === undefined) return;
    this.#load(day).then(
      (value) => {
        if (run !== this.#run) return;
        this.#value = value;
        if (value === undefined) this.#wanted = undefined;
      },
      () => {
        if (run !== this.#run) return;
        this.#value = undefined;
        this.#wanted = undefined;
      },
    );
  }
}
