<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import RadioGroup from "../../ui/controls/RadioGroup.svelte";
  import Select from "../../ui/controls/Select.svelte";
  import TextField from "../../ui/controls/TextField.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";

  // Every form field plain, with a hint, with an error and focused, one row per control that wraps on narrow
  // screens. A cell's data-force="focus" shows the focus ring without the keyboard (src/ui/controls/control.css).
  type State = "default" | "chosen" | "hint" | "error" | "focus";

  function stateName(state: State): string {
    switch (state) {
      case "default":
        return i18n.t("gallery.state.default");
      case "chosen":
        return i18n.t("gallery.state.chosen");
      case "hint":
        return i18n.t("gallery.state.hint");
      case "error":
        return i18n.t("gallery.state.error");
      case "focus":
        return i18n.t("gallery.state.focus");
    }
  }

  const regions = $derived([
    { value: "BY", label: i18n.t("gallery.form.bavaria") },
    { value: "BE", label: i18n.t("gallery.form.berlin") },
    { value: "SN", label: i18n.t("gallery.form.saxony") },
  ]);

  const units = $derived([
    { value: "whole", label: i18n.t("gallery.form.wholeDays") },
    { value: "half", label: i18n.t("gallery.form.halfDays") },
  ]);

  const unitsWithHints = $derived([
    { value: "whole", label: i18n.t("gallery.form.wholeDays"), hint: i18n.t("gallery.form.wholeDaysHint") },
    { value: "half", label: i18n.t("gallery.form.halfDays"), hint: i18n.t("gallery.form.halfDaysHint") },
  ]);

  const week = $derived([
    { value: "0", label: i18n.t("gallery.form.free") },
    { value: "240", label: i18n.t("gallery.form.half") },
    { value: "480", label: i18n.t("gallery.form.full") },
  ]);

  let region = $state("BY");
  let allowance = $state("30");
  let unit = $state("half");
  let monday = $state("480");
</script>

{#snippet row(title: string, shown: readonly State[], control: Snippet<[State]>, wide = false)}
  <section class="stack">
    <h2>{title}</h2>
    <div class="states">
      {#each shown as shownState (shownState)}
        <div class={["cell", { wide }]} data-force={shownState === "focus" ? "focus" : undefined} data-state={shownState}>
          <span class="state">{stateName(shownState)}</span>
          {@render control(shownState)}
        </div>
      {/each}
    </div>
  </section>
{/snippet}

{#snippet select(shown: State)}
  <Select
    label={i18n.t("gallery.form.state")}
    options={regions}
    value={shown === "default" || shown === "error" ? undefined : region}
    placeholder={i18n.t("gallery.form.statePlaceholder")}
    hint={shown === "hint" || shown === "error" ? i18n.t("gallery.form.stateHint") : undefined}
    error={shown === "error" ? i18n.t("gallery.form.stateError") : undefined}
    onchange={(value: string) => (region = value)}
  />
{/snippet}

{#snippet textField(shown: State)}
  <TextField
    label={i18n.t("gallery.form.allowance")}
    value={shown === "error" ? "450" : allowance}
    inputmode="decimal"
    width="short"
    hint={shown === "hint" || shown === "error" ? i18n.t("gallery.form.allowanceHint") : undefined}
    error={shown === "error" ? i18n.t("gallery.form.allowanceError") : undefined}
    oninput={(value: string) => (allowance = value)}
  />
{/snippet}

{#snippet radioGroup(shown: State)}
  <RadioGroup
    legend={i18n.t("gallery.form.unit")}
    options={shown === "hint" ? unitsWithHints : units}
    value={unit}
    onchange={(value: string) => (unit = value)}
  />
{/snippet}

{#snippet radioRow(shown: State)}
  <RadioGroup
    legend={i18n.t("gallery.form.monday")}
    layout="row"
    legendSize="6.5rem"
    options={week}
    value={monday}
    hint={shown === "hint" ? i18n.t("gallery.form.mondayHint") : undefined}
    onchange={(value: string) => (monday = value)}
  />
{/snippet}

<div class="stack">
  {@render row(i18n.t("gallery.row.select"), ["default", "chosen", "hint", "error", "focus"], select)}
  {@render row(i18n.t("gallery.row.textField"), ["default", "hint", "error", "focus"], textField)}
  {@render row(i18n.t("gallery.row.radioGroup"), ["default", "hint", "focus"], radioGroup)}
  {@render row(i18n.t("gallery.row.radioRow"), ["default", "hint", "focus"], radioRow, true)}
</div>

<style>
  @layer components {
    h2 {
      font-size: var(--font-size-2);
    }

    .states {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .cell {
      display: flex;
      flex-direction: column;
      align-items: start;
      gap: var(--space-2);
      inline-size: 16rem;
      max-inline-size: 100%;
      padding-block: var(--space-2);
      padding-inline: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
    }

    /* Wide enough for a row layout's legend and its three options on one line. */
    .cell.wide {
      inline-size: 22rem;
    }

    .state {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }
  }
</style>
