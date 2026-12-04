<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { LIMITS } from "../../../engine/file/limits.ts";
  import type { IcsSourceType } from "../../../engine/file/ics-source.ts";
  import Icon from "../../controls/Icon.svelte";
  import RadioGroup from "../../controls/RadioGroup.svelte";
  import TextField from "../../controls/TextField.svelte";
  import HalfDayTimes from "../../half-days/HalfDayTimes.svelte";
  import type { HalfField } from "../../half-days/half-times.ts";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { settings } from "../../state/settings.svelte.ts";
  import ColorSlots from "./ColorSlots.svelte";
  import { ICS_TYPES, type IcsPageState } from "./ics-page.svelte.ts";
  import IcsGroups from "./IcsGroups.svelte";
  import ReadWindow from "./ReadWindow.svelte";

  // The iCal import page of the Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md, "iCal import"):
  // the file's heading, the meaning of its events, the half-day times, its groups, the months and the zone, the new
  // source's name and colour, and what the read didn't add. The dialog's actions are its "Abbrechen" and
  // "Hinzufügen".

  interface Props {
    ics: IcsPageState;
    /** The place the new source takes, for its line style. */
    place: number;
  }

  let { ics, place }: Props = $props();

  const uid = $props.id();
  const groupErrorId = `${uid}-group-error`;
  const noneId = `${uid}-none`;

  let heading = $state<HTMLHeadingElement>();
  let typeElement = $state<HTMLInputElement>();
  let groupsElement = $state<HTMLDivElement>();
  let nameElement = $state<HTMLInputElement>();
  let halvesElement = $state<HTMLFieldSetElement>();
  let firstMonthElement = $state<HTMLSelectElement>();
  let lastMonthElement = $state<HTMLSelectElement>();

  const typeOptions = $derived(
    ICS_TYPES.map((type) => ({ value: type, label: i18n.t("sources.type", { type }), hint: i18n.t("sources.ics.typeHint", { type }) })),
  );
  const lists = $derived(ics.lists);
  const skipLines = $derived(ics.skipLines());
  const nameError = $derived(
    ics.nameError === undefined ? undefined : i18n.t("sources.nameError", { reason: ics.nameError, max: formatNumber(LIMITS.shortText, i18n.locale) }),
  );

  // The focus the page asks for, once the page is in place.
  $effect(() => {
    const target = ics.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (ics.focus !== target) return;
      ics.focus = undefined;
      const element = {
        heading,
        type: typeElement,
        name: nameElement,
        group: groupsElement?.querySelector<HTMLElement>("input[type=checkbox]") ?? undefined,
        months: ics.monthsError === "order" ? lastMonthElement : firstMonthElement,
        times: halvesElement?.querySelector<HTMLElement>("input") ?? undefined,
      }[target];
      element?.focus();
    });
  });

  // Half-day times another tab set show in the fields and apply to the file.
  $effect(() => {
    void settings.values.halves;
    untrack(() => ics.halvesChanged());
  });

  /** Enter in the name field adds, as "Hinzufügen" does; not while an input method composes. */
  function keydown(event: KeyboardEvent): void {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    void ics.add();
  }
</script>

<div class="page">
  <h3 bind:this={heading} tabindex="-1">{ics.heading}</h3>
  {#if ics.sameName !== undefined}
    <p class="notice">{ics.sameName}</p>
  {/if}
  {#if ics.ownExport !== undefined}
    <!-- In the note style of the other plan's notices: a way that fits better, not an error. -->
    <div class="own">
      <Icon name="warning" />
      <p>{ics.ownExport}</p>
    </div>
  {/if}
  <RadioGroup
    legend={i18n.t("sources.ics.type")}
    options={typeOptions}
    value={ics.type ?? ""}
    error={ics.typeError}
    bind:element={typeElement}
    onchange={(value: string) => ics.setType(value as IcsSourceType)}
  />
  {#if ics.wholeDays !== undefined}
    <p class="field-hint">{ics.wholeDays}</p>
  {/if}
  {#if ics.halvesShown}
    <HalfDayTimes
      fields={ics.times}
      errors={ics.timeErrors}
      line={ics.fullDayLine}
      hint={i18n.t("sources.ics.halvesHint", { storage: settings.storage })}
      defaultsShown={ics.defaultsShown}
      bind:element={halvesElement}
      onset={(field: HalfField, value: string) => ics.setTime(field, value)}
      ondefaults={() => ics.defaultTimes()}
    />
  {/if}
  <div bind:this={groupsElement} class="groups" aria-busy={ics.reading ? "true" : undefined}>
    {#if lists.length === 0}
      <!-- After a "Hinzufügen" without groups, the line is the first month's error. -->
      {#if ics.noneError}
        <p id={noneId} class="field-error"><Icon name="warning" /><span>{i18n.t("sources.ics.noneInMonths")}</span></p>
      {:else}
        <p id={noneId}>{i18n.t("sources.ics.noneInMonths")}</p>
      {/if}
    {/if}
    {#each lists as list (list.kind)}
      <IcsGroups {ics} kind={list.kind} groups={list.groups} heading={lists.length > 1} errorId={ics.groupError === undefined ? undefined : groupErrorId} />
    {/each}
    {#if ics.groupError !== undefined}
      <p id={groupErrorId} class="field-error"><Icon name="warning" /><span>{ics.groupError}</span></p>
    {/if}
  </div>
  <!-- Without groups, the line that says so describes the first month, where "Hinzufügen" then puts the focus with
       the line as its error. -->
  <ReadWindow {ics} describedby={lists.length === 0 ? noneId : undefined} bind:firstMonthElement bind:lastMonthElement />
  <TextField
    label={i18n.t("sources.name")}
    value={ics.name}
    error={nameError}
    bind:element={nameElement}
    oninput={(text: string) => ics.inputName(text)}
    onkeydown={keydown}
  />
  <ColorSlots value={ics.color} {place} onchange={(value: string) => ics.chooseColor(value)} />
  {#if skipLines.length > 0}
    <section class="skipped" aria-labelledby="{uid}-skipped">
      <h4 id="{uid}-skipped">{i18n.t("sources.ics.skipped")}</h4>
      <ul>
        {#each skipLines as line (line)}
          <li>{line}</li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

<style>
  @layer components {
    .page,
    .groups,
    .skipped {
      display: grid;
      gap: var(--space-4);
    }

    .skipped {
      gap: var(--space-2);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
      overflow-wrap: anywhere;
    }

    h4 {
      margin: 0;
      font-size: var(--font-size-2);
    }

    p {
      margin: 0;
    }

    .notice {
      font-weight: 600;
    }

    .own {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    ul {
      margin: 0;
      padding-inline-start: var(--space-4);
      overflow-wrap: anywhere;
    }
  }
</style>
