<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import { announced } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Icon from "../controls/Icon.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { shortcut } from "../state/keys.ts";
  import TemplateRow from "./TemplateRow.svelte";
  import type { TemplatesPageState } from "./templates-page.svelte.ts";

  // The print dialog's Vorlagen page (docs/dev/en/reference/print.md, "The Vorlagen page"): the heading, the live line,
  // the refusal, the add area with "Vorlage laden…" and "Startvorlage herunterladen" and its help line, then the
  // warning and a row per own template, or the text for none. The dialog's action is its "Zurück". Ctrl+Z and Ctrl+Y
  // undo and redo the plan's steps here. The dialog "Vorlagen" of a rule set shows the page alone, under its own
  // title, without the heading ("The Vorlagen dialog").

  interface Props {
    page: TemplatesPageState;
    /** The page's heading "Vorlagen"; the dialog "Vorlagen" has the same words as its title. */
    heading?: boolean;
  }

  let { page, heading: withHeading = true }: Props = $props();

  const uid = $props.id();
  const noneId = `${uid}-none`;
  const helpId = `${uid}-help`;
  const warningId = `${uid}-warning`;

  let heading = $state<HTMLHeadingElement>();
  let refusalElement = $state<HTMLDivElement>();
  let loadButton = $state<HTMLButtonElement>();
  let loadInput = $state<HTMLInputElement>();

  const templates = $derived(page.templates);

  // The focus the page asks for outside the rows, once the page is in place.
  $effect(() => {
    const target = page.focus;
    if (target === undefined || typeof target === "object") return;
    void tick().then(() => {
      if (page.focus !== target) return;
      page.focus = undefined;
      ({ heading, refusal: refusalElement, load: loadButton })[target]?.focus();
    });
  });

  /** The picked template file; the input is emptied, so the same file can be picked again. */
  function picked(event: Event & { currentTarget: HTMLInputElement }): void {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (file !== undefined) void page.pickTemplate(file);
  }

  /** Undo and redo of the plan, which the main screen leaves to an open dialog. */
  function keydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const action = shortcut(event, false);
    if (action !== "undo" && action !== "redo") return;
    event.preventDefault();
    void page.undo(action === "redo");
  }
</script>

<svelte:window onkeydown={keydown} />

<div class="page">
  {#if withHeading}
    <h3 bind:this={heading} tabindex="-1">{i18n.t("typ.templatesHeading")}</h3>
  {/if}
  <p role="status">{page.live === "" ? "" : announced(page.live, page.liveCount)}</p>
  {#if page.refusal !== undefined}
    {#key page.refusalCount}
      <div bind:this={refusalElement} class="alert" role="alert" tabindex="-1">
        <p><Icon name="warning" /><span>{page.refusal}</span></p>
      </div>
    {/key}
  {/if}
  <input bind:this={loadInput} type="file" accept=".typ" hidden onchange={picked} />
  <!-- While a picked file is read, the add area is unavailable for a moment: its buttons keep the focus. -->
  <div class="add" aria-busy={page.picking ? "true" : undefined}>
    <Button
      ariaDisabled={page.picking}
      describedby={templates.length === 0 ? `${helpId} ${noneId}` : helpId}
      bind:element={loadButton}
      onclick={() => page.canPick() && loadInput?.click()}
    >
      <span class="long">{i18n.t("typ.load")}</span>
    </Button>
    <Button ariaDisabled={page.picking} onclick={(event: MouseEvent) => page.starter(event.detail)}><span class="long">{i18n.t("typ.starter")}</span></Button>
  </div>
  <p id={helpId} class="field-hint">{page.loadHelp}</p>
  {#if templates.length === 0}
    <p id={noneId}>{i18n.t("typ.none")}</p>
  {:else}
    <div class="list">
      <p id={warningId} class="notice">{page.warning}</p>
      <ul>
        {#each templates as template (template.id)}
          <TemplateRow {template} {page} {warningId} />
        {/each}
      </ul>
    </div>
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

    /* On a narrow page a long label wraps inside its button: on the page and in its rows (TemplateRow.svelte). */
    .page :global(.long) {
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    .alert > p {
      display: flex;
      align-items: start;
      gap: var(--space-1);
    }

    .add {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .list {
      display: grid;
      gap: var(--space-2);
    }

    .notice {
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
  }
</style>
