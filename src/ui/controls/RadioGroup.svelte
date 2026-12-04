<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import "./control.css";

  interface Option {
    value: string;
    label: string;
    /** A line below the option's label, part of its accessible name. */
    hint?: string | undefined;
    /** A line below the option, always shown, that describes its radio (`aria-describedby`) and is not part of its name. */
    description?: string | undefined;
    /** The option's column, from 1, in the "row" layout with `columns`. */
    column?: number | undefined;
  }

  interface Props {
    legend: string;
    options: readonly Option[];
    value: string;
    onchange: (value: string) => void;
    /** A line below the group that describes it as a whole. */
    hint?: string | undefined;
    /** A second line below the hint that describes the group too, such as one that shows only in a passing state. */
    note?: string | undefined;
    /** An error below the hint, which describes the group and each radio too. */
    error?: string | undefined;
    /**
     * "column" puts the options below the legend, one per row; "row" puts the legend and the options on one line,
     * the legend in a column of `legendSize` so that rows of groups line up, and wraps the options below it when the
     * line is too narrow; "wrap" puts the options below the legend side by side, wrapping where the line ends.
     */
    layout?: "column" | "row" | "wrap";
    /** The legend's width in the "row" layout. */
    legendSize?: string;
    /**
     * In the "row" layout, a grid of option columns, one per label, so that the options of rows of groups line up;
     * a column no option names stays empty, with its label's width kept by an invisible copy. The options then don't
     * wrap.
     */
    columns?: readonly string[] | undefined;
    /** The radio that Tab reaches, the chosen one or else the first, for the owner's focus. */
    element?: HTMLInputElement | undefined;
    /** A picture between an option's radio and its label, such as a colour swatch; hidden from screen readers. */
    swatch?: Snippet<[string]> | undefined;
  }

  let { legend, options, value, onchange, hint, note, error, layout = "column", legendSize = "8rem", columns, element = $bindable(), swatch }: Props = $props();

  const uid = $props.id();
  const describedBy = $derived([hint ? `${uid}-hint` : undefined, note ? `${uid}-note` : undefined, error ? `${uid}-error` : undefined].filter(Boolean).join(" ") || undefined);
  let inputs = $state<HTMLInputElement[]>([]);

  $effect(() => {
    const chosen = options.findIndex((option) => option.value === value);
    const reached = inputs[chosen === -1 ? 0 : chosen];
    if (element !== reached) element = reached;
  });

  /** Fully controlled, as Checkbox is: a change only asks the owner, and the radios then show the owner's value. */
  function change(chosen: string): void {
    onchange(chosen);
    for (const input of inputs) input.checked = input.value === value;
  }
</script>

<!-- Native radios in a fieldset (docs/dev/en/reference/controls.md, "Form fields"): one Tab stop, the arrow keys choose. -->
<fieldset
  class={["radio-group", layout, { columns: columns !== undefined }]}
  style:--legend-size={legendSize}
  style:--columns={columns?.length}
  aria-describedby={describedBy}
>
  <legend class="field-label">{legend}</legend>
  <div class="options">
    {#each options as option, index (option.value)}
      <label class="radio" style:grid-column={columns === undefined ? undefined : option.column}>
        <input
          bind:this={inputs[index]}
          type="radio"
          name="{uid}-radio"
          value={option.value}
          checked={option.value === value}
          aria-describedby={[option.description ? `${uid}-description-${String(index)}` : undefined, error ? `${uid}-error` : undefined].filter(Boolean).join(" ") || undefined}
          onchange={() => change(option.value)}
        />
        {#if swatch}
          <span class="swatch" aria-hidden="true">{@render swatch(option.value)}</span>
        {/if}
        <span class="text">
          <span>{option.label}</span>
          {#if option.hint}
            <span class="field-hint">{option.hint}</span>
          {/if}
        </span>
      </label>
      {#if option.description}
        <p id="{uid}-description-{index}" class="field-hint description">{option.description}</p>
      {/if}
    {/each}
    {#each columns ?? [] as label, index (index)}
      {#if !options.some((option) => option.column === index + 1)}
        <!-- An empty column keeps the width of its options in the other rows. -->
        <span class="radio placeholder" aria-hidden="true" style:grid-column={index + 1}>
          <span class="box"></span><span>{label}</span>
        </span>
      {/if}
    {/each}
  </div>
  {#if hint}
    <p id="{uid}-hint" class="field-hint">{hint}</p>
  {/if}
  {#if note}
    <p id="{uid}-note" class="field-hint">{note}</p>
  {/if}
  {#if error}
    <p id="{uid}-error" class="field-error"><Icon name="warning" /><span>{error}</span></p>
  {/if}
</fieldset>

<style>
  @layer components {
    .radio-group {
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .options {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    /* A floated legend is laid out as an ordinary box beside the options, which the browser can't do with the
       legend of a fieldset otherwise. */
    .row > legend {
      float: inline-start;
      inline-size: var(--legend-size);
      min-block-size: 2.25rem;
      padding-block: var(--space-1);
    }

    .row > .options {
      flex-direction: row;
      flex-wrap: wrap;
      column-gap: var(--space-3);
      row-gap: 0;
    }

    .wrap > .options {
      flex-direction: row;
      flex-wrap: wrap;
      column-gap: var(--space-3);
      row-gap: 0;
    }

    .swatch {
      display: flex;
      flex: none;
    }

    .row > .field-hint {
      clear: inline-start;
    }

    /* Columns as wide as their options beside the legend: every row has the same labels, so the columns line up.
       A grid avoids the floated legend, so it takes the rest of the line. */
    .row.columns > .options {
      display: grid;
      grid-template-columns: repeat(var(--columns), max-content);
      column-gap: var(--space-3);
    }

    /* One line: an option with an explicit column never moves to a row of its own. */
    .row.columns .radio {
      grid-row: 1;
    }

    .placeholder {
      visibility: hidden;
    }

    .box {
      flex: none;
      inline-size: 1.125rem;
    }

    /* On a phone the legend is narrower and the options sit closer, so that four columns fit beside it. */
    @media (width < 32.5rem) {
      .row.columns > legend {
        inline-size: min(var(--legend-size), 6rem);
      }

      .row.columns > .options {
        column-gap: var(--space-1);
      }

      .row.columns .radio {
        gap: var(--space-1);
      }
    }

    .radio-group > .field-hint {
      margin: 0;
      margin-block-start: var(--space-1);
    }

    .radio {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      min-block-size: 2.25rem;
      padding-block: var(--space-1);
      cursor: pointer;
    }

    @media (pointer: coarse) {
      .radio,
      .row > legend {
        min-block-size: 2.5rem;
      }
    }

    /* Below its option's label, beside the radio's column. */
    .description {
      margin: 0;
      margin-block-start: calc(-1 * var(--space-1));
      padding-inline-start: calc(1.125rem + var(--space-2));
    }

    .text {
      display: flex;
      flex-direction: column;
    }

    input {
      flex: none;
      inline-size: 1.125rem;
      block-size: 1.125rem;
      /* Centred on the label's first line. */
      margin: 0;
      margin-block-start: 0.1875rem;
      accent-color: var(--r-primary);
      cursor: inherit;
    }

    :global([data-force="focus"]) input:checked {
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }
  }
</style>
