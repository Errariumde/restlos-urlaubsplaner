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
    /** The visible lines; the field takes the full width and the user can make it taller. */
    rows: number;
    hint?: string | undefined;
    error?: string | undefined;
    /** A line below the field, such as how many characters are left; part of the field's description. */
    counter?: string | undefined;
    /** The ids of texts outside the field that describe it too, before its hint (`aria-describedby`). */
    describedby?: string | undefined;
    /** The value is invalid while no error shows yet, such as a text over its limit: sets `aria-invalid` as `error` does. */
    invalid?: boolean;
    /** The `<textarea>`, for the owner's focus. */
    element?: HTMLTextAreaElement | undefined;
  }

  let { label, value, oninput, rows, hint, error, counter, describedby, invalid = false, element = $bindable() }: Props = $props();

  const uid = $props.id();
  const describedBy = $derived(
    [describedby, hint ? `${uid}-hint` : undefined, counter ? `${uid}-counter` : undefined, error ? `${uid}-error` : undefined].filter(Boolean).join(" ") ||
      undefined,
  );
</script>

<!-- A native multi-line field (docs/dev/en/reference/controls.md, "Form fields"): the label above, the hint, the counter and the error below. -->
<div class="field">
  <label class="field-label" for="{uid}-field">{label}</label>
  <textarea
    bind:this={element}
    id="{uid}-field"
    class="field-input"
    {rows}
    autocomplete="off"
    dir="auto"
    {value}
    aria-describedby={describedBy}
    aria-invalid={error || invalid ? "true" : undefined}
    oninput={(event) => oninput(event.currentTarget.value)}
  ></textarea>
  {#if hint}
    <p id="{uid}-hint" class="field-hint">{hint}</p>
  {/if}
  {#if counter}
    <p id="{uid}-counter" class="field-hint">{counter}</p>
  {/if}
  {#if error}
    <p id="{uid}-error" class="field-error"><Icon name="warning" /><span>{error}</span></p>
  {/if}
</div>

<style>
  @layer components {
    textarea {
      inline-size: 100%;
      resize: vertical;
    }
  }
</style>
