// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/**
 * Whether a pointer is pressed on the calendar or the leave bar, from the press on: what would move the calendar
 * under it waits. It ends with the gesture and with the pointer's release. A release the page never hears of ends it
 * too, at the pointer's next move without a button or the next press.
 */
class PointerGesture {
  #current = $state.raw<{ readonly stop: () => void }>();

  get active(): boolean {
    return this.#current !== undefined;
  }

  /** A gesture of the pointer begins, in its pointerdown; returns the function that ends it. */
  begin(pointerId: number): () => void {
    this.#current?.stop();
    const ended = (event: PointerEvent): void => {
      const ends =
        event.type === "pointerdown" ? event.isPrimary : event.pointerId === pointerId && (event.type !== "pointermove" || event.buttons === 0);
      if (ends) stop();
    };
    const types = ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const;
    const stop = (): void => {
      for (const type of types) window.removeEventListener(type, ended, true);
      if (this.#current === gesture) this.#current = undefined;
    };
    const gesture = { stop };
    this.#current = gesture;
    for (const type of types) window.addEventListener(type, ended, true);
    return stop;
  }
}

export const pointerGesture = new PointerGesture();
