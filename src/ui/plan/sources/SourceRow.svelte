<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import { LIMITS } from "../../../engine/file/limits.ts";
  import { lineStyle, sourceAccent } from "../../calendar/cell-lanes.ts";
  import Button from "../../controls/Button.svelte";
  import Checkbox from "../../controls/Checkbox.svelte";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import TextField from "../../controls/TextField.svelte";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import type { SourceMeta } from "../../worker/protocol.ts";
  import { FILE_COLOR, type RowControl, type SourcesPage } from "./sources.svelte.ts";

  // One row of the Kalenderquellen dialog's list (docs/dev/en/reference/calendar-sources.md, "Rows"): the lane line,
  // the checkbox that shows the source in the calendar, and "Bearbeiten", which opens the panel with the name, the
  // colour, the move buttons, "Als .ics exportieren…" (for leave from another plan a hint in its place) and "Entfernen".

  interface Props {
    source: SourceMeta;
    /** The source's place in the plan's sources, from 0. */
    index: number;
    count: number;
    page: SourcesPage;
    /** "Als .ics exportieren…": the export page for the source. */
    onexport: (id: string) => void;
    /** The source is a rule set's: the removal's confirmation speaks of the rule set. */
    ruleSet?: boolean;
  }

  let { source, index, count, page, onexport, ruleSet = false }: Props = $props();

  const uid = $props.id();
  const panelId = `${uid}-panel`;
  const typeId = `${uid}-type`;
  const hintId = `${uid}-hint`;
  const orderId = `${uid}-order`;
  const confirmId = `${uid}-confirm`;

  let visibleBox = $state<HTMLInputElement>();
  let editButton = $state<HTMLButtonElement>();
  let nameField = $state<HTMLInputElement>();
  let upButton = $state<HTMLButtonElement>();
  let downButton = $state<HTMLButtonElement>();
  let cancelButton = $state<HTMLButtonElement>();
  let exportButton = $state<HTMLButtonElement>();

  /** The row's control that takes the focus the page asks for. */
  function control(name: RowControl): HTMLElement | undefined {
    switch (name) {
      case "visible":
        return visibleBox;
      case "edit":
        return editButton;
      case "name":
        return nameField;
      case "up":
        return upButton;
      case "down":
        return downButton;
      case "cancel":
        return cancelButton;
      case "export":
        return exportButton;
    }
  }

  const name = $derived(page.nameOf(source));
  const open = $derived(page.openRow === source.id);
  const accent = $derived(sourceAccent(source, index));
  const style = $derived(lineStyle(index));
  /** A source of type "Nur anzeigen" counts nothing, so hiding it changes nothing but the calendar. */
  const counts = $derived(source.type !== "info");
  /** A name with texts in several languages, which a rename replaces with one. */
  const languages = $derived(typeof source.name === "object" && Object.keys(source.name).length > 1);
  /** The place's slot, which the calendar uses for a source's own colour. */
  const placeSlot = $derived((index % 8) + 1);

  const colorOptions = $derived(
    page.colorValues(source.id).map((value, slot) => ({
      value,
      label: value === FILE_COLOR ? i18n.t("sources.fileColor", { n: placeSlot }) : i18n.t("sources.slot", { n: slot + 1 }),
    })),
  );

  const nameError = $derived(
    page.nameError === undefined ? undefined : i18n.t("sources.nameError", { reason: page.nameError, max: formatNumber(LIMITS.shortText, i18n.locale) }),
  );

  /** The swatch's accent: its slot, or for the source's own colour the one of its place. */
  function swatchAccent(value: string): number {
    const slot = /^accent-([1-8])$/.exec(value);
    return slot ? Number(slot[1]) : placeSlot;
  }

  // The focus the page asks for in this row, once the row is in place: a keyed move puts the row's nodes back,
  // which drops their focus.
  $effect(() => {
    const target = page.focus;
    if (target === undefined || typeof target !== "object" || !("row" in target) || target.row !== source.id) return;
    void tick().then(() => {
      if (page.focus !== target) return;
      page.focus = undefined;
      control(target.control)?.focus();
    });
  });

  /** Enter commits the name, except while an input method composes; Escape restores it. */
  function keydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      if (event.isComposing) return;
      event.preventDefault();
      void page.commitName();
    } else if (event.key === "Escape" && page.escapeName()) {
      // The field's Escape: the dialog stays open.
      event.preventDefault();
    }
  }
</script>

{#snippet swatch(value: string)}
  <span class="swatch"><span class="line {style}" style:--lane-color="var(--r-accent-{swatchAccent(value)})"></span></span>
{/snippet}

<li class="row">
  <div class="head">
    <span class="line {style}" aria-hidden="true" style:--lane-color="var(--r-accent-{accent})"></span>
    <div class="check">
      <Checkbox
        label={name}
        checked={source.visible}
        describedby={counts ? `${typeId} ${hintId}` : typeId}
        bind:element={visibleBox}
        onchange={(visible: boolean) => void page.setVisible(source.id, visible)}
      />
      <p id={typeId} class="type">{i18n.t("sources.type", { type: source.type })}</p>
      {#if counts}
        <p id={hintId} class="field-hint">{i18n.t("sources.hiddenCounts")}</p>
      {/if}
    </div>
    <Button
      expanded={open}
      controls={panelId}
      label={i18n.t("sources.editLabel", { name })}
      bind:element={editButton}
      onclick={() => page.toggle(source.id)}
    >
      {i18n.t("sources.edit")}
    </Button>
  </div>
  <div id={panelId} class="panel" hidden={!open}>
    {#if open}
      <TextField
        label={i18n.t("sources.name")}
        value={page.draft}
        hint={languages ? i18n.t("sources.nameHint") : undefined}
        error={nameError}
        bind:element={nameField}
        oninput={(text: string) => page.input(text)}
        onkeydown={keydown}
        onblur={() => void page.commitName()}
      />
      <RadioGroup
        legend={i18n.t("sources.color")}
        layout="wrap"
        options={colorOptions}
        value={page.colorValue(source)}
        onchange={(value: string) => void page.chooseColor(source.id, value)}
        {swatch}
      />
      <div class="order">
        <div class="buttons">
          <Button
            describedby={orderId}
            disabled={index === 0}
            bind:element={upButton}
            onclick={() => void page.move(source.id, -1)}
          >
            {i18n.t("sources.up")}
          </Button>
          <Button
            describedby={orderId}
            disabled={index === count - 1}
            bind:element={downButton}
            onclick={() => void page.move(source.id, 1)}
          >
            {i18n.t("sources.down")}
          </Button>
        </div>
        <p id={orderId} class="field-hint">{i18n.t("sources.orderHint")}</p>
      </div>
      {#if page.confirming}
        <div class="confirm">
          <p id={confirmId}>{i18n.t("sources.removeConfirm", { name, doc: ruleSet ? "ruleSet" : "plan" })}</p>
          <div class="buttons">
            <Button describedby={confirmId} onclick={() => void page.remove(source.id)}>{i18n.t("sources.remove")}</Button>
            <Button describedby={confirmId} bind:element={cancelButton} onclick={() => page.cancelRemove()}>
              {i18n.t("dialog.cancel")}
            </Button>
          </div>
        </div>
      {:else}
        <!-- Leave from another plan has no file of its own: the hint stands in place of the export. -->
        {#if source.type === "otherPlan"}
          <p class="field-hint">{i18n.t("sources.export.otherPlan")}</p>
        {/if}
        <div class="buttons">
          {#if source.type !== "otherPlan"}
            <Button bind:element={exportButton} onclick={() => onexport(source.id)}>{i18n.t("sources.export")}</Button>
          {/if}
          <Button onclick={() => page.askRemove()}>{i18n.t("sources.remove")}</Button>
        </div>
      {/if}
    {/if}
  </div>
</li>

<style>
  @layer components {
    .row {
      display: grid;
      gap: var(--space-3);
      padding-block: var(--space-3);
      border-block-end: 1px solid var(--r-border);
    }

    /* The line, the checkbox with its lines, and "Bearbeiten" at the end. */
    .head {
      display: flex;
      align-items: start;
      gap: var(--space-2);
    }

    .head > .line {
      margin-block-start: 1.0625rem;
    }

    .check {
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
    }

    .type {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    /* A source's lane: its accent in its line style, as the legend draws it. */
    .line {
      flex: none;
      inline-size: 1.25rem;
      block-size: 3px;
      background: var(--lane-color);
    }

    .line.dashed {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 7px, transparent 7px 10px);
    }

    .line.dotted {
      background: repeating-linear-gradient(in srgb 90deg, var(--lane-color) 0 3px, transparent 3px 6px);
    }

    /* A colour radio's swatch: a small cell with the lane across it. */
    .swatch {
      display: flex;
      align-items: center;
      justify-content: center;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      border-radius: 3px;
      background: var(--r-surface);
      box-shadow: inset 0 0 0 1px var(--r-border);
    }

    .swatch > .line {
      inline-size: 1.125rem;
    }

    .panel {
      display: grid;
      gap: var(--space-4);
      padding-inline-start: var(--space-4);
    }

    .panel[hidden] {
      display: none;
    }

    .order,
    .confirm {
      display: grid;
      gap: var(--space-2);
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    /* On a phone the panel's controls stack, each button on a line of its own. */
    @media (width < 32.5rem) {
      .panel {
        padding-inline-start: 0;
      }

      .buttons {
        flex-direction: column;
        align-items: stretch;
      }
    }

    @media (forced-colors: active) {
      .line {
        forced-color-adjust: none;
        background: CanvasText;
      }
    }
  }
</style>
