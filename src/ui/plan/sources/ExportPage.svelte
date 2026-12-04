<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Icon from "../../controls/Icon.svelte";
  import HalfDayTimes from "../../half-days/HalfDayTimes.svelte";
  import type { HalfField } from "../../half-days/half-times.ts";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { app } from "../../state/app.svelte.ts";
  import { settings } from "../../state/settings.svelte.ts";
  import type { ExportPageState } from "./export-page.svelte.ts";
  import ReadWindow from "./ReadWindow.svelte";

  // The Kalenderquellen dialog's page that exports one calendar source (docs/dev/en/reference/calendar-sources.md,
  // "Export"): the heading, the months, the half-day times and the zone while an event has a time, the preview and
  // what to know before the import. The dialog's actions are its "Zurück" and "Exportieren".

  interface Props {
    exp: ExportPageState;
    /** The id of the preview, which describes "Exportieren" with the line of what is left out. */
    previewId: string;
    leftOutId: string;
  }

  let { exp, previewId, leftOutId }: Props = $props();

  let heading = $state<HTMLHeadingElement>();
  let halvesElement = $state<HTMLFieldSetElement>();
  let previewElement = $state<HTMLParagraphElement>();
  let firstMonthElement = $state<HTMLSelectElement>();
  let lastMonthElement = $state<HTMLSelectElement>();

  // The focus the page asks for, once the page is in place.
  $effect(() => {
    const target = exp.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (exp.focus !== target) return;
      exp.focus = undefined;
      const element = {
        heading,
        months: exp.monthsError === "order" ? lastMonthElement : firstMonthElement,
        times: halvesElement?.querySelector<HTMLElement>("[aria-invalid='true']") ?? undefined,
        preview: previewElement,
      }[target];
      element?.focus();
    });
  });

  // A change of the plan that was on its way, or of the half-day times in another tab.
  $effect(() => {
    void [app.state, app.halves];
    untrack(() => exp.refresh());
  });

  /** "Standardzeiten" goes with its press, so the focus moves to the first field. */
  function defaultTimes(): void {
    halvesElement?.querySelector("input")?.focus();
    exp.defaultTimes();
  }
</script>

<div class="page">
  <h3 bind:this={heading} tabindex="-1">{exp.heading}</h3>
  <ReadWindow ics={exp} hint={i18n.t("sources.export.months")} zoneHint={i18n.t("ics.zoneHint")} bind:firstMonthElement bind:lastMonthElement>
    {#if exp.timed}
      <HalfDayTimes
        fields={exp.fields}
        errors={exp.timeErrors}
        line={exp.fullDayLine}
        hint={i18n.t("ics.halvesHint", { storage: settings.storage })}
        defaultsShown={exp.times.defaultsShown}
        bind:element={halvesElement}
        onset={(field: HalfField, value: string) => exp.setTime(field, value)}
        ondefaults={defaultTimes}
        onleave={() => exp.leaveTimes()}
      />
    {/if}
  </ReadWindow>
  <p bind:this={previewElement} id={previewId} class="preview" role="status" tabindex="-1" aria-busy={exp.busy ? "true" : undefined}>
    {exp.failed === "dead" ? i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" }) : exp.failed === "other" ? i18n.t("ics.failed") : exp.previewText}
  </p>
  {#if exp.leftOut > 0}
    <p id={leftOutId}>{i18n.t("sources.export.leftOut", { count: exp.leftOut, number: formatNumber(exp.leftOut, i18n.locale) })}</p>
  {/if}
  <p class="field-hint">{i18n.t("ics.note")}</p>
  {#if exp.unsaved !== undefined}
    <p class="notice"><Icon name="warning" /><span>{i18n.t("ics.unsaved", { kind: exp.unsaved })}</span></p>
  {/if}
  {#if exp.noHash}
    <p class="notice"><Icon name="warning" /><span>{i18n.t("ics.noHash")}</span></p>
  {/if}
</div>

<style>
  @layer components {
    .page {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
      overflow-wrap: anywhere;
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
    }

    p {
      margin: 0;
    }

    /* Room for its text before the first answer. */
    .preview {
      min-block-size: 1lh;
      font-weight: 600;
    }

    .notice {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }
  }
</style>
