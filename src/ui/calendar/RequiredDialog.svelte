<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import type { Part } from "../../engine/counting/types.ts";
  import type { DayNumber } from "../../engine/days.ts";
  import type { EditFailure } from "../../engine/file/edit.ts";
  import type { Units } from "../../engine/weight.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import RadioGroup from "../controls/RadioGroup.svelte";
  import Select from "../controls/Select.svelte";
  import type { HelpAnchor } from "../help/topics.ts";
  import { formatDate } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { DayByHand } from "../worker/protocol.ts";
  import { RequiredDialogState } from "./required-dialog.svelte.ts";

  // The dialog that changes a day's required work (docs/dev/en/reference/day-detail.md).
  // Mounted while it is open: it opens once its choice is on the page, with the focus on the chosen radio or the
  // select, and `onclose` unmounts it.

  interface Props {
    day: DayNumber;
    /** The day's note, change and computed value. */
    byHand: DayByHand;
    /** The plan's smallest leave unit. */
    minUnit: Units;
    /** Saves a fixed value with its free part, or `null` to follow the rules: true when saved, the reason when refused. */
    onsave: (required: Units | null, part: Part | undefined) => Promise<boolean | EditFailure>;
    onclose: () => void;
  }

  let { day, byHand, minUnit, onsave, onclose }: Props = $props();

  const dialog = untrack(() => new RequiredDialogState({ byHand: () => byHand, minUnit, onsave: (required, part) => onsave(required, part), i18n }));

  let radio = $state<HTMLInputElement>();
  let select = $state<HTMLSelectElement>();
  const choiceElement = $derived(dialog.asRadios ? radio : select);

  const title = $derived(i18n.t("override.title", { date: formatDate(day, i18n.locale, "long") }));

  async function finish(saved: Promise<boolean>): Promise<void> {
    if (await saved) {
      onclose();
      return;
    }
    // The refusal shows below the choice, which takes the focus so it is read with it.
    await tick();
    choiceElement?.focus();
  }
</script>

<Dialog open={choiceElement !== undefined} {title} help={{ topic: "day-detail", anchor: "by-hand" satisfies HelpAnchor<"day-detail"> }} onescape={onclose} initialFocus={choiceElement}>
  <div class="content">
    {#if dialog.asRadios}
      <RadioGroup
        legend={i18n.t("override.legend")}
        options={dialog.options}
        value={dialog.choice}
        onchange={(value: string) => dialog.choose(value)}
        hint={i18n.t("override.hint")}
        error={dialog.error}
        bind:element={radio}
      />
    {:else}
      <Select
        label={i18n.t("override.legend")}
        options={dialog.options}
        value={dialog.choice}
        onchange={(value: string) => dialog.choose(value)}
        hint={i18n.t("override.hint")}
        error={dialog.error}
        bind:element={select}
      />
    {/if}
    {#if dialog.showsPart}
      <RadioGroup
        legend={i18n.t("override.partLegend")}
        options={dialog.partOptions}
        value={dialog.part}
        onchange={(value: string) => dialog.choosePart(value === "start" ? "start" : "end")}
        hint={i18n.t("override.partHint")}
      />
    {/if}
  </div>
  {#snippet actions()}
    {#if dialog.hasChange}
      <Button onclick={() => void finish(dialog.remove())}>{i18n.t("override.remove")}</Button>
    {/if}
    <Button onclick={onclose}>{i18n.t("dialog.cancel")}</Button>
    <Button variant="primary" onclick={() => void finish(dialog.save())}>{i18n.t("override.save")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    .content {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
    }
  }
</style>
