<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { IconName } from "../icons/index.ts";
  import Icon from "./Icon.svelte";
  import "./control.css";

  interface Props {
    /** One filled primary button per area; "link" looks like a muted link (docs/dev/en/reference/controls.md, "Buttons"). */
    variant?: "default" | "primary" | "link";
    /** An icon before the text, which stays the button's name; the icon is decorative. */
    icon?: IconName | undefined;
    /** "submit" for a form's primary button; with `form` it may sit outside the form, as in a dialog's actions. */
    type?: "button" | "submit";
    /** The id of the form a submit button belongs to. */
    form?: string | undefined;
    /** A toggle button: sets aria-pressed. Leave it out for a plain button. */
    pressed?: boolean;
    /** Unavailable only for a moment (`aria-disabled`): the button keeps the focus, looks disabled and ignores clicks. */
    ariaDisabled?: boolean;
    disabled?: boolean;
    /** A disclosure button: sets aria-expanded, and aria-controls to the id of what it shows. */
    expanded?: boolean;
    controls?: string;
    /** The id of an element that describes the button (`aria-describedby`), such as a dialog's warnings. */
    describedby?: string | undefined;
    /** The accessible name (`aria-label`) when it says more than the text, which it must contain, such as the item a button acts on. */
    label?: string | undefined;
    /** The keys that press it, for `aria-keyshortcuts` (`ariaKeyshortcuts` in src/ui/state/shortcut-table.ts). */
    keyshortcuts?: string | undefined;
    /** The hover title, apart from the name, such as the key that presses it ("Strg+S"). */
    title?: string | undefined;
    onclick?: (event: MouseEvent) => void;
    /** The rendered <button>, for anchoring a popover to it. */
    element?: HTMLButtonElement | undefined;
    children: Snippet;
  }

  let { variant = "default", icon, type = "button", form, pressed, ariaDisabled = false, disabled = false, expanded, controls, describedby, label, keyshortcuts, title, onclick, element = $bindable(), children }: Props = $props();

  /** While `ariaDisabled`, a click does nothing, not even submit a form. */
  function click(event: MouseEvent): void {
    if (ariaDisabled) {
      event.preventDefault();
      return;
    }
    onclick?.(event);
  }
</script>

<button bind:this={element} {type} {form} class={["control", variant === "primary" && "primary", variant === "link" && "link"]} aria-pressed={pressed} aria-expanded={expanded} aria-controls={controls} aria-describedby={describedby} aria-label={label} aria-keyshortcuts={keyshortcuts} {title} aria-disabled={ariaDisabled ? "true" : undefined} {disabled} onclick={click}>
  {#if icon}
    <Icon name={icon} />
  {/if}
  {@render children()}
</button>
