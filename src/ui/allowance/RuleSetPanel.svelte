<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The panel of a rule set on screen, in the place of the allowance panel (docs/dev/en/reference/rule-sets.md, "The
  // rule set on screen"): the note that a rule set has no period, allowance or leave, with the preview year, the
  // nationwide holidays without a state and the way to a plan; then the legend with the button that opens the
  // Kalenderquellen dialog. In the sidebar, below the compact bar and in its sheet.
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { PlanMeta } from "../worker/protocol.ts";
  import LegendList from "./Legend.svelte";
  import type { Legend } from "./legend.ts";
  import { ruleSetNote } from "./rule-set-note.ts";

  interface Props {
    /** The rule set's meta: its preview year, its state and its sources. */
    meta: Pick<PlanMeta, "previewYear" | "period" | "terms" | "sources">;
    /** What the calendar draws in the preview year. */
    legend: Legend;
    /** Opens the Kalenderquellen dialog with the legend's button as the opener. */
    onsources: (opener: HTMLElement) => void;
  }

  let { meta, legend, onsources }: Props = $props();

  // Per instance: the compact bar's details and the sidebar never show at once, but the gallery may.
  const uid = $props.id();
  const legendId = `${uid}-legend`;

  const note = $derived(
    ruleSetNote({ previewYear: meta.previewYear ?? meta.period.from.year, state: meta.terms.state }, (key, args) => i18n.t(key, args)),
  );
</script>

<div class="panel stack">
  <div class="note stack" style:--gap="var(--space-2)">
    {#each note as paragraph, index (index)}
      <p>{paragraph}</p>
    {/each}
  </div>
  <section class="stack" style:--gap="var(--space-2)">
    <h3 id={legendId}>{i18n.t("legend.heading")}</h3>
    <LegendList {legend} labelledby={legendId} sourceCount={meta.sources.length} {onsources} />
  </section>
</div>

<style>
  @layer components {
    .panel {
      --gap: var(--space-4);
      min-inline-size: 0;
    }

    .note {
      font-size: var(--font-size-1);
      overflow-wrap: anywhere;
    }

    /* As the allowance panel's section headings. */
    h3 {
      color: var(--r-text);
      font-size: var(--font-size-1);
      font-weight: 700;
    }
  }
</style>
