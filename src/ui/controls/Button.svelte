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
    /** One filled primary button per area (docs/dev/en/reference/controls.md, "Buttons"). */
    variant?: "default" | "primary";
    /** An icon before the text, which stays the button's name; the icon is decorative. */
    icon?: IconName | undefined;
    /** "submit" for a form's primary button; with `form` it may sit outside the form, as in a dialog's actions. */
    type?: "button" | "submit";
    /** The id of the form a submit button belongs to. */
    form?: string | undefined;
    /** A toggle button: sets aria-pressed. Leave it out for a plain button. */
    pressed?: boolean;
    disabled?: boolean;
    /** A disclosure button: sets aria-expanded, and aria-controls to the id of what it shows. */
    expanded?: boolean;
    controls?: string;
    onclick?: (event: MouseEvent) => void;
    /** The rendered <button>, for anchoring a popover to it. */
    element?: HTMLButtonElement | undefined;
    children: Snippet;
  }

  let { variant = "default", icon, type = "button", form, pressed, disabled = false, expanded, controls, onclick, element = $bindable(), children }: Props = $props();
</script>

<button bind:this={element} {type} {form} class={["control", variant === "primary" && "primary"]} aria-pressed={pressed} aria-expanded={expanded} aria-controls={controls} {disabled} {onclick}>
  {#if icon}
    <Icon name={icon} />
  {/if}
  {@render children()}
</button>
