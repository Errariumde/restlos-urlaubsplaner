// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Planning leave with the pointer (docs/dev/en/reference/calendar-interaction.md, "Mouse" and "Touch"): drag to
// paint a range, click to toggle a day, Shift-click to extend from the anchor; on touch a tap toggles
// and a long press opens the detail. Every gesture ends in exactly one `apply` (one undo step) or none. In the
// selection mode (`app.selectMode`) a drag or two taps only select a range (`app.selection`, with its hint); the
// selection bar applies it. A long press still opens the detail there. A drag held near the edge of the visible
// calendar scrolls it, and the range follows the day under the pointer as the calendar moves. A rule set on screen
// has no leave: a click or a tap opens the day's detail, and a drag or a Shift-click says why in the hint line.
import type { PlanResult } from "../../engine/counting/plan.ts";
import type { DayNumber } from "../../engine/days.ts";
import type { app as appState } from "../state/app.svelte.ts";
import { isMac } from "../state/platform.ts";
import { pointerGesture } from "../state/pointer-gesture.svelte.ts";
import type { LeaveChange } from "../worker/protocol.ts";
import { POINTER_SLOP_PX } from "./pointer.ts";
import { actionForDrag, rangeChanges, toggleDay } from "./range.ts";

/** How long a touch must rest on a day to open its detail; it may move by `POINTER_SLOP_PX` meanwhile. */
const LONG_PRESS_MS = 500;

/** How close to an edge of the visible calendar a drag scrolls, and its step per frame right at the edge. */
const EDGE_ZONE_PX = 40;
const EDGE_STEP_PX = 24;

/** The scroll step for a pointer `inside` px inside an edge (negative beyond it): faster closer to the edge. */
function edgeStep(inside: number): number {
  if (inside >= EDGE_ZONE_PX) return 0;
  return Math.ceil(Math.min(1, (EDGE_ZONE_PX - inside) / EDGE_ZONE_PX) * EDGE_STEP_PX);
}

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

/** The range a drag is painting: the days that would change, so the cells follow the pointer at once. */
class DragPreview {
  range = $state.raw<{ readonly action: "full" | "remove"; readonly days: ReadonlySet<DayNumber> } | undefined>(undefined);
}

/** The drag going on in the calendar, for the cells' `previewed` state. There is one calendar at a time. */
export const dragPreview = new DragPreview();

export interface GestureOptions {
  readonly getResult: () => PlanResult;
  readonly app: typeof appState;
  /**
   * Opens the detail of a day (long press, right-click), with the pointer type that asked for it ("touch"
   * gets the sheet). Unset: the browser's context menu stays.
   */
  readonly onDetail?: ((day: DayNumber, pointerType: string) => void) | undefined;
}

interface MousePress {
  readonly kind: "mouse";
  readonly id: number;
  readonly start: DayNumber;
  readonly action: "full" | "remove";
  readonly shift: boolean;
  /** Where a Shift-click extends from: the last plain-clicked day, else the focused day. */
  readonly anchor: DayNumber | undefined;
  readonly x: number;
  readonly y: number;
  /** The pointer's last position, where the day is looked up again when the calendar scrolls under it. */
  lastX: number;
  lastY: number;
  current: DayNumber;
  moved: boolean;
}

interface TouchPress {
  readonly kind: "touch";
  readonly id: number;
  readonly start: DayNumber;
  readonly x: number;
  readonly y: number;
  readonly timer: ReturnType<typeof setTimeout>;
  /** The long press opened the detail: lifting the finger doesn't toggle the day any more. */
  done: boolean;
}

/**
 * A press in the selection mode: a drag selects the days it passes, a tap sets the first day of a range
 * and the next tap its last day. Nothing is applied; the selection bar does that.
 */
interface SelectPress {
  readonly kind: "select";
  readonly id: number;
  readonly touch: boolean;
  readonly start: DayNumber;
  readonly x: number;
  readonly y: number;
  /** The long press of a finger; undefined for a mouse or a pen, and once the finger has moved. */
  timer: ReturnType<typeof setTimeout> | undefined;
  lastX: number;
  lastY: number;
  current: DayNumber;
  moved: boolean;
  /** The long press opened the detail: lifting the finger selects nothing. */
  done: boolean;
}

/** The day of the calendar cell an element is in, or undefined outside the cells of `node`. */
function dayOf(node: HTMLElement, target: EventTarget | null): DayNumber | undefined {
  if (!(target instanceof Element)) return undefined;
  const cell = target.closest<HTMLElement>("[data-day]");
  if (cell === null || !node.contains(cell)) return undefined;
  return Number(cell.dataset.day);
}

/** A Svelte action on the calendar grid. */
export function calendarGestures(node: HTMLElement, initial: GestureOptions): { update(options: GestureOptions): void; destroy(): void } {
  let options = initial;
  let press: MousePress | TouchPress | SelectPress | undefined;
  /** Ends the press for what waits for it (`pointerGesture`). */
  let endGesture = (): void => {};
  let lastClicked: DayNumber | undefined;
  /**
   * The selection a first tap in the selection mode made (as `app.selection` returns it). While it is still
   * the selection, the next tap sets its last day; any other selection, or none, makes the next tap a first one.
   */
  let tapSelection: object | undefined;
  /** A Mac Ctrl+click opened the detail; the contextmenu event that follows it opens nothing more. */
  let ctrlClickDetail = false;
  /** Counts the drags; a preview asked for by an earlier one never shows (it may arrive after the drag ended). */
  let generation = 0;
  /** Stops waiting for the release of the button that asked for a detail. */
  let stopWaiting: (() => void) | undefined;
  /** The next frame of the edge autoscroll, while one is going. */
  let frame: number | undefined;

  /** A rule set is on screen: it has no leave, so no gesture books or previews any. */
  const leaveless = (): boolean => options.app.state?.meta.kind === "ruleSet";

  /**
   * The part of the window where the calendar shows: below the sticky region and above the selection bar (the
   * cells' scroll margins, which follow their real heights), and in the month columns beside the sticky day
   * column. `sideways` tells whether the grid scrolls sideways itself.
   */
  function visibleArea(): { top: number; bottom: number; left: number; right: number; sideways: boolean } {
    const box = node.getBoundingClientRect();
    const sample = node.querySelector("[data-day]");
    const cell = sample ? getComputedStyle(sample) : undefined;
    const grid = getComputedStyle(node);
    const sideways = node.scrollWidth > node.clientWidth;
    const dayColumn = sideways ? parseFloat(grid.scrollPaddingInlineStart) || 0 : 0;
    const rtl = grid.direction === "rtl";
    return {
      top: Math.max(0, box.top, parseFloat(cell?.scrollMarginBlockStart ?? "") || 0),
      bottom: Math.min(window.innerHeight - (parseFloat(cell?.scrollMarginBlockEnd ?? "") || 0), box.bottom),
      left: Math.max(0, box.left + (rtl ? 0 : dayColumn)),
      right: Math.min(window.innerWidth, box.right - (rtl ? dayColumn : 0)),
      sideways,
    };
  }

  /** The day under the pointer's last position, held inside the visible calendar (the pointer may be past it). */
  function dayUnderPointer(drag: MousePress | SelectPress): DayNumber | undefined {
    const area = visibleArea();
    const x = clamp(drag.lastX, area.left + 1, area.right - 1);
    const y = clamp(drag.lastY, area.top + 1, area.bottom - 1);
    return dayOf(node, document.elementFromPoint(x, y));
  }

  /** One frame of the edge autoscroll; it goes on while the pointer stays near an edge. */
  function autoscroll(): void {
    frame = undefined;
    const drag = press;
    if (drag === undefined || drag.kind === "touch" || (drag.kind === "select" && drag.done)) return;
    const area = visibleArea();
    const down = edgeStep(area.bottom - drag.lastY);
    const up = edgeStep(drag.lastY - area.top);
    const right = area.sideways ? edgeStep(area.right - drag.lastX) : 0;
    const left = area.sideways ? edgeStep(drag.lastX - area.left) : 0;
    if (down === 0 && up === 0 && right === 0 && left === 0) return;
    // The scroll event that follows looks up the day under the pointer again (onScroll).
    if (down !== up) window.scrollBy(0, down - up);
    if (right !== left) node.scrollBy(right - left, 0);
    frame = requestAnimationFrame(autoscroll);
  }

  /** Starts the autoscroll once the pointer has left the spot where it was pressed. */
  function autoscrollFrom(drag: MousePress | SelectPress): void {
    if (frame !== undefined) return;
    if (!drag.moved && Math.hypot(drag.lastX - drag.x, drag.lastY - drag.y) <= POINTER_SLOP_PX) return;
    frame = requestAnimationFrame(autoscroll);
  }

  /**
   * Opens the detail once the mouse button is up. A popover shown while the button is still down (the
   * contextmenu event comes on the press in Linux and macOS) would be closed again by the browser's light
   * dismiss on its release.
   */
  function detailAfterRelease(day: DayNumber, event: MouseEvent): void {
    stopWaiting?.();
    const pointer = event instanceof PointerEvent ? event : undefined;
    const pointerType = pointer?.pointerType || "mouse";
    if (event.buttons === 0) {
      options.onDetail?.(day, pointerType);
      return;
    }
    // The release of the same pointer; an event without a pointer id (an older browser) waits for any.
    const ours = (other: PointerEvent): boolean => pointer === undefined || other.pointerId === pointer.pointerId;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const released = (up: PointerEvent): void => {
      if (!ours(up)) return;
      removeListeners();
      // After the release has been handled, light dismiss included.
      timer = setTimeout(() => {
        stopWaiting = undefined;
        options.onDetail?.(day, pointerType);
      });
    };
    // The pointer went elsewhere (cancelled, the window lost the focus) or the user changed their mind.
    const cancelled = (other: Event): void => {
      if (other instanceof PointerEvent && !ours(other)) return;
      if (other instanceof KeyboardEvent && other.key !== "Escape") return;
      stopWaiting?.();
    };
    function removeListeners(): void {
      window.removeEventListener("pointerup", released, true);
      window.removeEventListener("pointercancel", cancelled, true);
      window.removeEventListener("keydown", cancelled, true);
      window.removeEventListener("blur", cancelled);
    }
    window.addEventListener("pointerup", released, true);
    window.addEventListener("pointercancel", cancelled, true);
    window.addEventListener("keydown", cancelled, true);
    window.addEventListener("blur", cancelled);
    stopWaiting = () => {
      removeListeners();
      clearTimeout(timer);
      stopWaiting = undefined;
    };
  }

  function showPreview(drag: MousePress): void {
    const changes = rangeChanges(options.getResult(), drag.start, drag.current, drag.action);
    // A new set each time in a raw state, never changed in place: no SvelteSet needed.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    dragPreview.range = { action: drag.action, days: new Set(changes.map((change) => change.day)) };
    const mine = generation;
    void options.app.preview(changes, () => generation === mine);
  }

  /** Selects the days from `anchor` to `head` and previews setting them, as the keyboard's selection does. */
  function select(anchor: DayNumber, head: DayNumber): void {
    const app = options.app;
    app.selection = { anchor, head };
    const mine = app.selection;
    tapSelection = undefined;
    // A preview that arrives after the selection changed or ended doesn't refill the hint.
    void app.preview(rangeChanges(options.getResult(), anchor, head, "full"), () => app.selection === mine);
  }

  /**
   * Ends the press: the drag preview and its hint go, and nothing else happens. A press in the selection mode
   * keeps its selection and the selection's hint.
   */
  function finish(): void {
    const ended = press;
    if (ended === undefined) return;
    press = undefined;
    endGesture();
    generation += 1;
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("scroll", onScroll, true);
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    if (ended.kind !== "mouse") clearTimeout(ended.timer);
    if (node.hasPointerCapture(ended.id)) node.releasePointerCapture(ended.id);
    if (ended.kind === "select") return;
    dragPreview.range = undefined;
    options.app.hint = undefined;
  }

  function startSelect(event: PointerEvent, day: DayNumber): void {
    // The grid has touch-action: none in the mode, so the finger doesn't scroll; no text selection either.
    event.preventDefault();
    const touch = event.pointerType === "touch";
    // A finger has an implicit capture to the cell it started on; the mouse and the pen take the grid's.
    if (!touch) {
      (event.target as Element).closest<HTMLElement>("[data-day]")?.focus({ preventScroll: true });
      node.setPointerCapture(event.pointerId);
    }
    press = {
      kind: "select",
      id: event.pointerId,
      touch,
      start: day,
      x: event.clientX,
      y: event.clientY,
      timer: touch ? setTimeout(onLongPress, LONG_PRESS_MS) : undefined,
      lastX: event.clientX,
      lastY: event.clientY,
      current: day,
      moved: false,
      done: false,
    };
    endGesture = pointerGesture.begin(event.pointerId);
    generation += 1;
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  }

  function onPointerDown(event: PointerEvent): void {
    // While a change is being applied, the result is about to be replaced: input computed from it would be stale.
    if (press !== undefined || !event.isPrimary || options.app.applying) return;
    // A button in a cell (the week marker of the month columns) is not a press on the day.
    if (event.target instanceof Element && event.target.closest("button") !== null) return;
    const day = dayOf(node, event.target);
    if (day === undefined) return;
    ctrlClickDetail = false;
    // On a Mac, Ctrl+click is the right-click: it opens the detail and doesn't toggle the day.
    if (event.pointerType === "mouse" && event.button === 0 && event.ctrlKey && isMac() && options.onDetail) {
      event.preventDefault();
      ctrlClickDetail = true;
      detailAfterRelease(day, event);
      return;
    }
    if (options.app.selectMode) {
      if (event.button === 0) startSelect(event, day);
      return;
    }
    if (event.pointerType === "touch") {
      // No capture and no preventDefault: moving the finger scrolls the page (touch-action: auto).
      const timer = setTimeout(onLongPress, LONG_PRESS_MS);
      press = { kind: "touch", id: event.pointerId, start: day, x: event.clientX, y: event.clientY, timer, done: false };
      endGesture = pointerGesture.begin(event.pointerId);
      return;
    }
    if (event.button !== 0) return;
    // No text selection and no focus by the browser: the cell takes the focus below, before the capture moves events to the grid.
    event.preventDefault();
    // Shift-click extends from the keyboard's selection anchor when there is one (keyboard.svelte.ts), else
    // from the last clicked day. Any press ends the keyboard selection.
    const anchor = options.app.selection?.anchor ?? lastClicked ?? options.app.focusDay;
    if (options.app.selection !== undefined) {
      options.app.selection = undefined;
      options.app.hint = undefined;
    }
    (event.target as Element).closest<HTMLElement>("[data-day]")?.focus({ preventScroll: true });
    press = {
      kind: "mouse",
      id: event.pointerId,
      start: day,
      action: leaveless() ? "full" : actionForDrag(options.getResult(), day),
      shift: event.shiftKey,
      anchor,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      current: day,
      moved: false,
    };
    endGesture = pointerGesture.begin(event.pointerId);
    generation += 1;
    node.setPointerCapture(event.pointerId);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  }

  function onPointerMove(event: PointerEvent): void {
    const current = press;
    if (current === undefined || event.pointerId !== current.id) return;
    if (current.kind === "touch") {
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > POINTER_SLOP_PX) finish();
      return;
    }
    if (current.kind === "select") {
      if (current.done) return;
      if (current.timer !== undefined && Math.hypot(event.clientX - current.x, event.clientY - current.y) > POINTER_SLOP_PX) {
        clearTimeout(current.timer);
        current.timer = undefined;
      }
    }
    current.lastX = event.clientX;
    current.lastY = event.clientY;
    follow(current);
    autoscrollFrom(current);
  }

  /**
   * Moves the drag to the day under the pointer. The capture sends every move to the grid; between tiles there
   * is no day, so the last day found stays.
   */
  function follow(current: MousePress | SelectPress): void {
    if (current.kind === "select" && current.done) return;
    const day = dayUnderPointer(current);
    if (day === undefined || day === current.current) return;
    current.current = day;
    current.moved = true;
    if (current.kind === "mouse") {
      if (!leaveless()) showPreview(current);
      return;
    }
    // On another day the press is a drag, never a long press any more.
    clearTimeout(current.timer);
    current.timer = undefined;
    if (!options.app.selectMode) return;
    select(current.start, day);
  }

  /** The calendar moved under a still pointer (the autoscroll, a wheel turn): the range follows. */
  function onScroll(): void {
    if (press !== undefined && press.kind !== "touch") follow(press);
  }

  function onPointerUp(event: PointerEvent): void {
    const ended = press;
    if (ended === undefined || event.pointerId !== ended.id) return;
    if (ended.kind === "select") {
      finish();
      // The mode was left during the press: its selection is gone, and the tap selects nothing.
      if (ended.done || ended.moved || !options.app.selectMode) return;
      // A tap: the second one sets the last day of the range the first one began, a third begins anew.
      const selection = options.app.selection;
      if (tapSelection !== undefined && selection === tapSelection) {
        select(selection.anchor, ended.start);
      } else {
        select(ended.start, ended.start);
        tapSelection = options.app.selection;
      }
      return;
    }
    if (leaveless()) {
      finish();
      ruleSetRelease(ended, event.pointerType || "mouse");
      return;
    }
    const result = options.getResult();
    let changes: LeaveChange[] = [];
    if (ended.kind === "touch") {
      if (!ended.done) {
        changes = toggleDay(result, ended.start);
        lastClicked = ended.start;
      }
    } else if (ended.moved) {
      changes = rangeChanges(result, ended.start, ended.current, ended.action);
    } else if (ended.shift && ended.anchor !== undefined) {
      changes = rangeChanges(result, ended.anchor, ended.start, "full");
    } else {
      changes = toggleDay(result, ended.start);
      lastClicked = ended.start;
    }
    finish();
    void options.app.apply(changes);
  }

  /**
   * The end of a press on a rule set: a click or a tap opens the day's detail, after the release has been handled
   * (light dismiss included, as `detailAfterRelease` waits for); a drag and a Shift-click, which book a range in a
   * plan, say why nothing happens. A long press has opened the detail already.
   */
  function ruleSetRelease(ended: MousePress | TouchPress, pointerType: string): void {
    const day = ended.start;
    if (ended.kind === "touch") {
      if (!ended.done) setTimeout(() => options.onDetail?.(day, "touch"));
      return;
    }
    if (ended.moved || ended.shift) {
      options.app.report({ kind: "ruleSetNoLeave" });
      return;
    }
    setTimeout(() => options.onDetail?.(day, pointerType));
  }

  /** The browser took the pointer (pointercancel), or the capture went without a pointerup: nothing is applied. */
  function onCancel(): void {
    finish();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || press === undefined || press.kind === "touch") return;
    event.preventDefault();
    event.stopPropagation();
    const selecting = press.kind === "select";
    finish();
    // Escape during a selection drag drops what it selected.
    if (selecting) {
      options.app.selection = undefined;
      options.app.hint = undefined;
    }
  }

  function onLongPress(): void {
    if (press === undefined || press.kind === "mouse" || press.done) return;
    press.done = true;
    options.onDetail?.(press.start, "touch");
  }

  function onContextMenu(event: MouseEvent): void {
    const day = dayOf(node, event.target);
    if (day === undefined || press?.kind === "mouse" || (press?.kind === "select" && !press.touch)) return;
    // The Mac's Ctrl+click has opened the detail on pointerdown already; only the browser's menu is left.
    if (ctrlClickDetail) {
      ctrlClickDetail = false;
      event.preventDefault();
      return;
    }
    if (press !== undefined) {
      clearTimeout(press.timer);
      // The long press has opened the detail already.
      if (press.done) {
        if (options.onDetail) event.preventDefault();
        return;
      }
      press.done = true;
      if (!options.onDetail) return;
      // The browser's own long press: the sheet opens while the finger is down, like ours.
      event.preventDefault();
      options.onDetail(day, "touch");
      return;
    }
    if (!options.onDetail) return;
    event.preventDefault();
    detailAfterRelease(day, event);
  }

  node.addEventListener("pointerdown", onPointerDown);
  node.addEventListener("pointermove", onPointerMove);
  node.addEventListener("pointerup", onPointerUp);
  node.addEventListener("pointercancel", onCancel);
  node.addEventListener("lostpointercapture", onCancel);
  node.addEventListener("contextmenu", onContextMenu);

  return {
    update(next) {
      options = next;
    },
    destroy() {
      finish();
      stopWaiting?.();
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("pointermove", onPointerMove);
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("pointercancel", onCancel);
      node.removeEventListener("lostpointercapture", onCancel);
      node.removeEventListener("contextmenu", onContextMenu);
    },
  };
}
