// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** The part of a `KeyboardEvent` that is looked at. */
export interface KeyPress {
  readonly code: string;
  readonly key: string;
  readonly repeat: boolean;
  preventDefault(): void;
  stopImmediatePropagation(): void;
}

const keyOf = (event: Pick<KeyPress, "code" | "key">): string => (event.code === "" ? event.key : event.code);

/** The keys that press a button. Others, such as the arrows in a radio group, repeat on purpose. */
const PRESSING: readonly string[] = ["Enter", "NumpadEnter", "Space", " "];

/**
 * A key that pressed a button and is still held: until its release its repeated presses do nothing, also on what has
 * the focus by then. The listeners belong to the window's capture phase, `blur` to its blur.
 */
export class HeldKey {
  #down: string | undefined;
  #holding: string | undefined;

  /** A button was pressed, by the key that is down, if it is one that presses. */
  hold(): void {
    this.#holding = this.#down !== undefined && PRESSING.includes(this.#down) ? this.#down : undefined;
  }

  keydown(event: KeyPress): void {
    const key = keyOf(event);
    if (event.repeat && key === this.#holding) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (key === this.#holding) this.#holding = undefined;
    this.#down = key;
  }

  keyup(event: Pick<KeyPress, "code" | "key">): void {
    const key = keyOf(event);
    if (key === this.#holding) this.#holding = undefined;
    if (key === this.#down) this.#down = undefined;
  }

  /** Without the window, a key's release doesn't come. */
  blur(): void {
    this.#down = this.#holding = undefined;
  }
}
