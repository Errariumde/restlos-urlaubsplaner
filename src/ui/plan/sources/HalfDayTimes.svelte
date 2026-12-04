<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../../controls/Button.svelte";
  import Icon from "../../controls/Icon.svelte";
  import "../../controls/control.css";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { HALF_FIELDS, type IcsPageState } from "./ics-page.svelte.ts";

  // The iCal import page's "Halbtagszeiten" (docs/dev/en/reference/calendar-sources.md, "Half-day times"): four
  // native time fields, each committed on `change`, the full day's line, the hint and "Standardzeiten". The fields'
  // step sets only the spinner's increment; any whole minute counts, so the browser's step validity is ignored.

  interface Props {
    ics: IcsPageState;
    /** The fieldset, for the focus on its first time field. */
    element?: HTMLFieldSetElement | undefined;
  }

  let { ics, element = $bindable() }: Props = $props();

  const uid = $props.id();
  const errors = $derived(ics.timeErrors);
</script>

<fieldset bind:this={element} class="halves" aria-describedby="{uid}-full {uid}-hint">
  <legend class="field-label">{i18n.t("sources.ics.halves")}</legend>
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
          value={ics.times[field]}
          aria-describedby={error === undefined ? undefined : `${uid}-${field}-error`}
          aria-invalid={error === undefined ? undefined : "true"}
          onchange={(event) => ics.setTime(field, event.currentTarget.value)}
        />
        {#if error !== undefined}
          <p id="{uid}-{field}-error" class="field-error"><Icon name="warning" /><span>{i18n.t("sources.ics.timeError", { reason: error })}</span></p>
        {/if}
      </div>
    {/each}
  </div>
  <p id="{uid}-full">{ics.fullDayLine}</p>
  <p id="{uid}-hint" class="field-hint">{i18n.t("sources.ics.halvesHint")}</p>
  {#if ics.defaultsShown}
    <div>
      <Button onclick={() => ics.defaultTimes()}>{i18n.t("sources.ics.defaultTimes")}</Button>
    </div>
  {/if}
</fieldset>

<style>
  @layer components {
    .halves {
      display: grid;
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

    /* Morning and afternoon in two equal columns, as the months' selects are; an error below one field doesn't push the other. */
    .fields {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 12rem));
      align-items: start;
      gap: var(--space-2);
    }

    .fields .field-input {
      inline-size: 100%;
      min-inline-size: 0;
    }

    p {
      margin: 0;
    }
  }
</style>
