<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { pushLayer, type HelpTarget } from "../help/layers.svelte.ts";

  interface Props {
    /**
     * The element id. It also names the anchor (`anchor-name: --popover-<id>`), so it must be a CSS ident:
     * a letter, `_` or `-` first, then letters, digits, `_` and `-`.
     */
    id: string;
    /**
     * The element the popover opens next to; focus returns to it on close. An anchor serves one popover at a
     * time: a second popover on the same anchor would overwrite its anchor-name.
     */
    anchor: HTMLElement | undefined;
    open: boolean;
    /** Called when the popover closes: Escape, a click outside, or `open` set to false. */
    onclose: () => void;
    /** The dialog's accessible name. */
    label: string;
    /**
     * Where the key `?` leads while the popover is the top layer, read at the press; unset: the key does nothing. The
     * help it opens gives the focus to the anchor when it closes.
     */
    help?: HelpTarget | undefined;
    children: Snippet;
  }

  let { id, anchor, open, onclose, label, help, children }: Props = $props();

  /** What `id` must look like to be used in `anchor-name` (ASCII only, which is all the app needs). */
  const IDENT = /^-?[A-Za-z_][\w-]*$/;

  /**
   * Browsers without CSS anchor positioning get a best-effort JS placement next to the anchor instead. Firefox
   * ESR 153, current Firefox, Chromium and WebKit take the CSS path; every browser falls back to the script while
   * its CSS placement leaves the popover partly outside the window (`scripted`).
   */
  const anchorPositioning = typeof CSS !== "undefined" && CSS.supports("position-area: block-end");

  /**
   * The space between the anchor and the popover, and the least space to the window's edges, in px: `--space-1`
   * (0.25rem, as the CSS margin), so it grows with the text size.
   */
  function gap(): number {
    return Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 4;
  }

  let element = $state<HTMLDivElement>();
  let fallback = $state<{ block: number; inline: number }>();
  /**
   * The CSS placement left the popover partly outside the window, so the script places it until it closes. That
   * happens in every browser when neither side of the anchor has room, or when a scroll moves the popover partly
   * out of the window. WebKit also doesn't flip a popover on a page that scrolls: it measures the room against the
   * page, not the window.
   */
  let scripted = $state(false);
  const anchorName = $derived(`--popover-${id}`);

  $effect(() => {
    if (import.meta.env.DEV && !IDENT.test(id)) console.warn(`Popover: the id "${id}" is not a CSS ident, so anchor-name won't work.`);
  });

  $effect(() => {
    if (!anchor) return;
    const target = anchor;
    target.style.setProperty("anchor-name", anchorName);
    return () => target.style.removeProperty("anchor-name");
  });

  /**
   * The fallback: below the anchor, or above it when only there is room for it, starting at its inline start (its
   * right edge in right-to-left text), kept inside the window. The popover is position: fixed, so the values are
   * viewport coordinates. With CSS anchor positioning it first checks the CSS placement and takes over when that
   * leaves the popover partly outside the window.
   */
  function place(): void {
    if (!anchor || !element) return;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (anchorPositioning && !scripted) {
      const shown = element.getBoundingClientRect();
      // Half a pixel for rounding.
      if (shown.top >= -0.5 && shown.left >= -0.5 && shown.bottom <= height + 0.5 && shown.right <= width + 0.5) return;
      scripted = true;
    }
    const box = anchor.getBoundingClientRect();
    const size = element.getBoundingClientRect();
    const rtl = getComputedStyle(anchor).direction === "rtl";
    const inline = rtl ? width - box.right : box.left;
    const space = gap();
    // A popover taller than the window keeps its start at the gap and runs past the window's end.
    const clamp = (value: number, room: number) => Math.max(space, Math.min(value, room - space));
    const below = box.bottom + space;
    const above = box.top - space - size.height;
    const block = below + size.height > height - space && above >= space ? above : below;
    fallback = { block: clamp(block, height - size.height), inline: clamp(inline, width - size.width) };
  }

  /** Takes the popover's layer off the stack the key `?` reads; set while it is open. */
  let removeLayer: (() => void) | undefined;

  function leaveLayers(): void {
    removeLayer?.();
    removeLayer = undefined;
  }

  // A popover removed from the page while open fires no toggle event.
  $effect(() => leaveLayers);

  $effect(() => {
    if (!element) return;
    const shown = element.matches(":popover-open");
    if (open && !shown) {
      // `source` keeps a click on the anchor from closing and reopening the popover (where supported).
      element.showPopover(anchor ? { source: anchor } : undefined);
      leaveLayers();
      // The help that the key opens closes the popover, so the focus goes to the anchor when the help closes.
      removeLayer = pushLayer(
        () => help,
        () => anchor,
      );
      // A disabled control can't take the focus, nor does a help button (`data-help-button`) in the content, nor a
      // control in an element marked `data-not-first`, such as the day detail's buttons at its end; the popover itself
      // does when nothing else can.
      const first = [
        ...element.querySelectorAll<HTMLElement>(
          "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
        ),
      ].find((control) => control.closest("[data-help-button], [data-not-first]") === null);
      // Placed after showing, when the popover has a size, and before the focus moves in. The script's insets come
      // with the next update, so the focus doesn't scroll the page: the popover is fixed.
      place();
      (first ?? element).focus({ preventScroll: true });
    } else if (open) {
      // Again when the anchor arrives after the popover opened.
      place();
    } else if (shown) {
      element.hidePopover();
    }
  });

  // While the popover is open, the placement follows the anchor and the popover's size: scrolling anywhere
  // (capture), resizing the window and a change of the content. With CSS anchor positioning, `place()` only checks it.
  $effect(() => {
    if (!open || !element) return;
    const update = () => place();
    window.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update, { passive: true });
    const resized = new ResizeObserver(update);
    resized.observe(element);
    return () => {
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
      resized.disconnect();
    };
  });

  /**
   * Whether the focus should go back to the anchor when the popover closes: only when it was inside the
   * popover or nowhere (on the body). A click elsewhere, say on another day cell, keeps the focus there.
   */
  let returnFocus = false;

  function onbeforetoggle(event: ToggleEvent): void {
    if (event.newState !== "closed" || !element) return;
    // At once, also when a modal dialog's opening closes the popover: the dialog's layer comes on top.
    leaveLayers();
    const active = document.activeElement;
    returnFocus = active === null || active === document.body || element.contains(active);
  }

  function ontoggle(event: ToggleEvent): void {
    if (event.newState !== "closed") return;
    // The next opening tries the CSS placement again.
    scripted = false;
    fallback = undefined;
    onclose();
    // A popover removed from the page (its owner went away) leaves the focus to whatever comes next.
    if (returnFocus && element?.isConnected) {
      const active = document.activeElement;
      if (active === null || active === document.body || element.contains(active)) anchor?.focus();
    }
    returnFocus = false;
  }
</script>

<div
  bind:this={element}
  {id}
  popover="auto"
  role="dialog"
  aria-label={label}
  tabindex="-1"
  class="popover"
  data-placement={anchorPositioning && !scripted ? "anchor" : "fallback"}
  style:position-anchor={anchorName}
  style:inset-block-start={fallback ? `${fallback.block}px` : undefined}
  style:inset-inline-start={fallback ? `${fallback.inline}px` : undefined}
  {onbeforetoggle}
  {ontoggle}
>
  {@render children()}
</div>

<style>
  @layer components {
    .popover {
      position-area: block-end span-inline-end;
      position-try-fallbacks: flip-block, flip-inline;
      inset: auto;
      margin: 0;
      margin-block: var(--space-1);
      max-inline-size: min(24rem, calc(100vw - 2 * var(--space-2)));
      padding: var(--space-3);
      border: 1px solid var(--r-border-strong);
      border-radius: var(--radius-control);
      background: var(--r-surface-raised);
      box-shadow: 0 4px 16px var(--r-shadow);
      color: var(--r-text);
    }

    /*
     * Placed by script, the inline style sets the start corner; the margin would add to it, and the position area
     * would place it relative to the anchor.
     */
    .popover[data-placement="fallback"] {
      position-area: none;
      position-try-fallbacks: none;
      margin: 0;
    }
  }
</style>
