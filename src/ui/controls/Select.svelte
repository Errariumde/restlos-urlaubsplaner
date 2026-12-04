<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import "./control.css";

  interface Option {
    value: string;
    label: string;
    /** Shown but not choosable, such as an option whose text says why. */
    disabled?: boolean | undefined;
  }

  interface Props {
    label: string;
    options: readonly Option[];
    /** The chosen option's value; undefined shows the placeholder. */
    value: string | undefined;
    onchange: (value: string) => void;
    hint?: string | undefined;
    error?: string | undefined;
    /** The text of the disabled option that shows while nothing is chosen. */
    placeholder?: string | undefined;
    /** The `<select>`, for the owner's focus. */
    element?: HTMLSelectElement | undefined;
    /** The ids of texts outside the field that describe it too, before its hint and error (`aria-describedby`). */
    describedby?: string | undefined;
    /** An error outside the field, which `describedby` names: sets `aria-invalid` as `error` does. */
    invalid?: boolean;
    /** The ids of texts the select's name starts with, before its label, such as the item it sets (`aria-labelledby`). */
    labelledby?: string | undefined;
  }

  let { label, options, value, onchange, hint, error, placeholder = "", element = $bindable(), describedby, invalid = false, labelledby }: Props = $props();

  const uid = $props.id();
  const describedBy = $derived([describedby, hint ? `${uid}-hint` : undefined, error ? `${uid}-error` : undefined].filter(Boolean).join(" ") || undefined);

  /** Fully controlled, as Checkbox is: a change only asks the owner, and the field then shows the owner's value. */
  function change(event: Event & { currentTarget: HTMLSelectElement }): void {
    const select = event.currentTarget;
    onchange(select.value);
    select.value = value ?? "";
  }

  // The options' `selected` attributes alone don't choose an option the user or the line above has chosen
  // before: the browser then keeps the option it last chose by script (an option's dirtiness). So the field
  // follows the owner's value itself.
  $effect(() => {
    if (element !== undefined) element.value = value ?? "";
  });
</script>

<!-- A native <select> (docs/dev/en/reference/controls.md, "Form fields"): the label above, the hint and the error below. -->
<div class="field">
  <label id="{uid}-label" class="field-label" for="{uid}-field">{label}</label>
  <select
    bind:this={element}
    id="{uid}-field"
    class="field-input"
    aria-labelledby={labelledby === undefined ? undefined : `${labelledby} ${uid}-label`}
    aria-describedby={describedBy}
    aria-invalid={error || invalid ? "true" : undefined}
    onchange={change}
  >
    {#if value === undefined}
      <option value="" disabled selected>{placeholder}</option>
    {/if}
    {#each options as option (option.value)}
      <option value={option.value} selected={option.value === value} disabled={option.disabled}>{option.label}</option>
    {/each}
  </select>
  {#if hint}
    <p id="{uid}-hint" class="field-hint">{hint}</p>
  {/if}
  {#if error}
    <p id="{uid}-error" class="field-error"><Icon name="warning" /><span>{error}</span></p>
  {/if}
</div>

<style>
  @layer components {
    select {
      min-inline-size: 12rem;
      max-inline-size: 100%;
    }
  }
</style>
