<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import Icon from "../controls/Icon.svelte";
  import "../controls/control.css";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { HalfFields, TimeErrors } from "./half-times.svelte.ts";
  import { HALF_FIELDS, type HalfField } from "./half-times.ts";

  // "Halbtagszeiten" of the iCal import page (docs/dev/en/reference/calendar-sources.md, "Half-day times"), of the settings
  // dialog (docs/dev/en/reference/settings.md, "Half-day times") and of the dialog of the calendar file
  // (docs/dev/en/reference/calendar-file.md, "The dialog"): four native time fields, each committed on `change`, the
  // line of the times that apply, the hint and "Standardzeiten". The fields' step sets only the spinner's increment;
  // any whole minute counts, so the browser's step validity is ignored.

  interface Props {
    fields: HalfFields;
    errors: TimeErrors;
    /** The times that apply; with the hint it describes the fieldset. */
    line: string;
    hint: string;
    /** Shows "Standardzeiten". */
    defaultsShown: boolean;
    onset: (field: HalfField, value: string) => void;
    ondefaults: () => void;
    /** The focus left the fieldset. */
    onleave?: (() => void) | undefined;
    /** The legend holds a level-3 heading. */
    heading?: boolean;
    /** The fieldset, for the focus on its first time field. */
    element?: HTMLFieldSetElement | undefined;
  }

  let { fields, errors, line, hint, defaultsShown, onset, ondefaults, onleave, heading = false, element = $bindable() }: Props = $props();

  const uid = $props.id();

  /** A switch to another window or tab, which leaves the document's active element where it is, isn't a leave. */
  function focusout({ currentTarget, relatedTarget }: FocusEvent & { currentTarget: HTMLFieldSetElement }): void {
    if (relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) return;
    if (!currentTarget.contains(document.activeElement)) onleave?.();
  }
</script>

<fieldset bind:this={element} class="halves" aria-describedby="{uid}-line {uid}-hint" onfocusout={focusout}>
  <legend class={heading ? "heading" : "field-label"}>
    {#if heading}
      <h3>{i18n.t("sources.ics.halves")}</h3>
    {:else}
      {i18n.t("sources.ics.halves")}
    {/if}
  </legend>
  <div class="fields">
    {#each HALF_FIELDS as field (field)}
      {@const error = errors[field]}
      <div class="field">
        <label class="field-label" for="{uid}-{field}">{i18n.t("sources.ics.halfField", { field })}</label>
        <input
          id="{uid}-{field}"
          class="field-input"
          type="time"
          step="300"
          value={fields[field]}
          aria-describedby={error === undefined ? undefined : `${uid}-${field}-error`}
          aria-invalid={error === undefined ? undefined : "true"}
          onchange={(event) => onset(field, event.currentTarget.value)}
        />
        {#if error !== undefined}
          <p id="{uid}-{field}-error" class="field-error"><Icon name="warning" /><span>{i18n.t("sources.ics.timeError", { reason: error })}</span></p>
        {/if}
      </div>
    {/each}
  </div>
  <p id="{uid}-line">{line}</p>
  <p id="{uid}-hint" class="field-hint">{hint}</p>
  {#if defaultsShown}
    <div>
      <Button onclick={ondefaults}>{i18n.t("sources.ics.defaultTimes")}</Button>
    </div>
  {/if}
</fieldset>

<style>
  @layer components {
    .halves {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }

    .halves > legend {
      padding: 0;
      margin-block-end: var(--space-1);
    }

    .halves > legend.heading {
      margin-block-end: var(--space-3);
    }

    /*
     * Morning and afternoon in two equal columns of at most 12rem, where 8rem fit each, else in one; the greatest width
     * leaves no room for a third. An error below one field doesn't push the other.
     */
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
      max-inline-size: calc(24rem + var(--space-2));
      align-items: start;
      gap: var(--space-2);
    }

    .fields .field-input {
      inline-size: 100%;
      min-inline-size: 0;
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }
  }
</style>
