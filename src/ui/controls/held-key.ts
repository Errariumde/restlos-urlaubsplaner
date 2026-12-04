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
  #repeating = false;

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
    this.#repeating = event.repeat;
  }

  /**
   * The key that is down now came as a repeat: it went down while nothing took its press, such as a button that was
   * unavailable then. A click it makes is no press of its own.
   */
  get repeating(): boolean {
    return this.#repeating;
  }

  keyup(event: Pick<KeyPress, "code" | "key">): void {
    const key = keyOf(event);
    if (key === this.#holding) this.#holding = undefined;
    if (key === this.#down) {
      this.#down = undefined;
      this.#repeating = false;
    }
  }

  /** Without the window, a key's release doesn't come. */
  blur(): void {
    this.#down = this.#holding = undefined;
    this.#repeating = false;
  }
}

/**
 * A click with the click's `detail` is a press: false for the second click of a double click, which belongs to the
 * first press, and for a click of a key's repeat, which went down while nothing took its press and does nothing until
 * it is released. A press holds the key in `held`, so its repeats click nothing.
 */
export function isPress(detail: number, held: HeldKey): boolean {
  if (detail > 1 || (detail === 0 && held.repeating)) return false;
  held.hold();
  return true;
}
