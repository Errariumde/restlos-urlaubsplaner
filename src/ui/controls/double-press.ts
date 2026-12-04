// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** The part of a `MouseEvent` or `PointerEvent` that is looked at. */
export interface PressEvent {
  readonly type: string;
  readonly timeStamp: number;
  readonly clientX: number;
  readonly clientY: number;
  /** The number of clicks; 0 for one without a pointer. */
  readonly detail: number;
  readonly pointerId?: number;
  preventDefault(): void;
  stopImmediatePropagation(): void;
}

/** What is under the pointer. */
export interface PressView {
  /** Counts the screens and plans that showed. */
  readonly shows: number;
  /** Counts the dialogs that opened and the other pages they showed. */
  readonly dialogs: number;
  /** Names the buttons of the open dialog; undefined while it doesn't show. */
  readonly dialog: string | undefined;
}

/** A press that does nothing, until its last event. */
interface HeldPress {
  readonly pointerId: number | undefined;
  /** Where its pointer was last. */
  x: number;
  y: number;
  /** When it was released or cancelled. */
  ended: number | undefined;
  cancelled: boolean;
  clicked: boolean;
  /** Its context menu came. */
  menu: boolean;
}

/** How long after a press, in milliseconds, and how far from it, in pixels, the second press of a double one comes. */
const WITHIN_MS = 500;
const WITHIN_PX = 16;

const isNear = (event: PressEvent, { x, y }: { readonly x: number; readonly y: number }): boolean => Math.hypot(event.clientX - x, event.clientY - y) <= WITHIN_PX;

const isOther = (before: PressView, now: PressView): boolean =>
  before.shows !== now.shows || before.dialogs !== now.dialogs || (now.dialog !== undefined && now.dialog !== before.dialog);

/**
 * The second press of a double one does nothing when the first one led to another screen, another plan, a dialog or
 * another page of one, or the open dialog has other buttons: it was meant for what was there before. `event` belongs to
 * the capture phase of the window, before every other listener for `EVENTS`. Keys and assistive technology, whose clicks
 * come without a press, aren't touched.
 */
export class DoublePress {
  static readonly EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel", "mousedown", "mouseup", "click", "dblclick", "contextmenu"] as const;

  readonly #view: () => PressView;
  /** The last press that counted. */
  #last: { readonly at: number; readonly x: number; readonly y: number; readonly view: PressView } | undefined;
  #held: HeldPress | undefined;

  constructor(view: () => PressView) {
    this.#view = view;
  }

  event(event: PressEvent): void {
    if (event.type === "pointerdown") this.#down(event);
    const held = this.#held;
    if (held === undefined || !this.#isOf(held, event)) return;
    event.stopImmediatePropagation();
    // Not the pointer's own events: a touch may still scroll.
    if (!event.type.startsWith("pointer") && event.type !== "mouseup") event.preventDefault();
    if (event.type === "pointermove" || event.type === "pointerup") [held.x, held.y] = [event.clientX, event.clientY];
    if (event.type === "pointerup" || event.type === "pointercancel") held.ended = event.timeStamp;
    if (event.type === "pointercancel") held.cancelled = true;
    else if (event.type === "click") held.clicked = true;
    else if (event.type === "contextmenu") held.menu = true;
    else if (event.type === "dblclick") this.#held = undefined;
  }

  /** A key was pressed: the next press is no second one. */
  key(): void {
    this.#last = undefined;
  }

  #down(event: PressEvent): void {
    const last = this.#last;
    const view = this.#view();
    const isSecond = last !== undefined && event.timeStamp - last.at <= WITHIN_MS && isNear(event, last) && isOther(last.view, view);
    this.#held = isSecond ? { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ended: undefined, cancelled: false, clicked: false, menu: false } : undefined;
    if (!isSecond) this.#last = { at: event.timeStamp, x: event.clientX, y: event.clientY, view };
  }

  /** Whether the event belongs to the press that does nothing. */
  #isOf(held: HeldPress, event: PressEvent): boolean {
    if (event.type.startsWith("pointer")) return event.pointerId === held.pointerId && held.ended === undefined;
    if (held.ended !== undefined && event.timeStamp - held.ended > WITHIN_MS) return false;
    // On the press, on its release or after its cancel; a key's comes elsewhere.
    if (event.type === "contextmenu") return !held.menu && isNear(event, held);
    // Nothing else comes of a cancelled press.
    if (held.cancelled) return false;
    if (event.type === "click") return event.detail > 0 && !held.clicked;
    return true;
  }
}
