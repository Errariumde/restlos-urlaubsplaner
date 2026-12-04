<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import { LIMITS } from "../../../engine/file/limits.ts";
  import Icon from "../../controls/Icon.svelte";
  import TextField from "../../controls/TextField.svelte";
  import { formatNumber } from "../../i18n/format.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import ColorSlots from "./ColorSlots.svelte";
  import type { OtherPlanPageState } from "./other-page.svelte.ts";

  // The Kalenderquellen dialog's page for another plan's leave (docs/dev/en/reference/calendar-sources.md, "Leave
  // from another plan"): the file's heading, what the page is for, the days that lie in this plan's period, the new
  // source's name and colour or the line of "Ersetzen", and the read's notices. The dialog's actions are its
  // "Abbrechen" and "Hinzufügen" or "Ersetzen", which `replaceId` and `noticesId` describe.

  interface Props {
    other: OtherPlanPageState;
    /** The place the new source takes, for its line style. */
    place: number;
    /** The id of the line above "Ersetzen". */
    replaceId: string;
    /** The id of the notices. */
    noticesId: string;
  }

  let { other, place, replaceId, noticesId }: Props = $props();

  let heading = $state<HTMLHeadingElement>();
  let nameElement = $state<HTMLInputElement>();

  const notices = $derived(other.notices);
  const nameError = $derived(
    other.nameError === undefined ? undefined : i18n.t("sources.nameError", { reason: other.nameError, max: formatNumber(LIMITS.shortText, i18n.locale) }),
  );

  // The focus the page asks for, once the page is in place.
  $effect(() => {
    const target = other.focus;
    if (target === undefined) return;
    void tick().then(() => {
      if (other.focus !== target) return;
      other.focus = undefined;
      (target === "heading" ? heading : nameElement)?.focus();
    });
  });

  /** Enter in the name field adds, as "Hinzufügen" does; not while an input method composes. */
  function keydown(event: KeyboardEvent): void {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    void other.submit();
  }
</script>

<div class="page">
  <h3 bind:this={heading} tabindex="-1">{other.heading}</h3>
  {#if other.intro !== undefined}
    <p>{other.intro}</p>
  {/if}
  <p>{other.daysLine}</p>
  {#if other.replaceLine === undefined}
    <TextField
      label={i18n.t("sources.name")}
      value={other.name}
      error={nameError}
      bind:element={nameElement}
      oninput={(text: string) => other.inputName(text)}
      onkeydown={keydown}
    />
    <ColorSlots value={other.color} {place} onchange={(value: string) => other.chooseColor(value)} />
  {:else}
    <p id={replaceId}>{other.replaceLine}</p>
  {/if}
  {#if notices.length > 0}
    <div id={noticesId} class="notices">
      <Icon name="warning" />
      <div class="lines">
        {#each notices as line (line)}
          <p>{line}</p>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  @layer components {
    .page {
      display: grid;
      gap: var(--space-4);
    }

    h3 {
      margin: 0;
      font-size: var(--font-size-3);
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
    }

    /* The notices in the note style of the Plan settings warnings. */
    .notices {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .lines {
      display: grid;
      gap: var(--space-2);
    }
  }
</style>
