<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import "./control.css";

  interface Props {
    label: string;
    value: string;
    /** Each edit's text; the owner keeps it and passes it back as `value`. */
    oninput: (value: string) => void;
    /** The keyboard a touch device shows; the field stays `type="text"`, so the owner reads every text. */
    inputmode?: "text" | "decimal" | "numeric";
    hint?: string | undefined;
    error?: string | undefined;
    /** "short" for a number or a year, "full" for the width of the step. */
    width?: "short" | "full";
    /** The `<input>`, for the owner's focus. */
    element?: HTMLInputElement | undefined;
    /** A key in the field, such as Enter to commit or Escape to restore the text. */
    onkeydown?: ((event: KeyboardEvent) => void) | undefined;
    /** The field loses the focus. */
    onblur?: (() => void) | undefined;
  }

  let { label, value, oninput, inputmode = "text", hint, error, width = "full", element = $bindable(), onkeydown, onblur }: Props = $props();

  const uid = $props.id();
  const describedBy = $derived([hint ? `${uid}-hint` : undefined, error ? `${uid}-error` : undefined].filter(Boolean).join(" ") || undefined);
</script>

<!-- A native text field (docs/dev/en/reference/controls.md, "Form fields"): the label above, the hint and the error below. -->
<div class="field">
  <label class="field-label" for="{uid}-field">{label}</label>
  <input
    bind:this={element}
    id="{uid}-field"
    class={["field-input", width]}
    type="text"
    {inputmode}
    autocomplete="off"
    {value}
    aria-describedby={describedBy}
    aria-invalid={error ? "true" : undefined}
    oninput={(event) => oninput(event.currentTarget.value)}
    {onkeydown}
    onblur={() => onblur?.()}
  />
  {#if hint}
    <p id="{uid}-hint" class="field-hint">{hint}</p>
  {/if}
  {#if error}
    <p id="{uid}-error" class="field-error"><Icon name="warning" /><span>{error}</span></p>
  {/if}
</div>

<style>
  @layer components {
    .short {
      inline-size: 8rem;
    }

    .full {
      inline-size: 100%;
    }
  }
</style>
