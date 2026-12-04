<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../controls/Button.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { TemplateMeta } from "../worker/protocol.ts";
  import type { TemplateRowControl, TemplatesPageState } from "./templates-page.svelte.ts";

  // A row of the Vorlagen page (docs/dev/en/reference/print.md, "The Vorlagen page"): the template's name, its facts,
  // why it can't be exported, the portability notice, and its buttons, or in their place the inline confirmation of
  // removing it or of replacing it by the loaded file. It shows no image: names, sizes and counts only.

  interface Props {
    template: TemplateMeta;
    page: TemplatesPageState;
    /** The id of the page's warning over the rows, which describes the export too. */
    warningId: string;
  }

  let { template, page, warningId }: Props = $props();

  const uid = $props.id();
  const nameId = `${uid}-name`;
  const callsId = `${uid}-calls`;
  const confirmId = `${uid}-confirm`;

  /** The types the image picker offers; the page checks each picked file again. */
  const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml";

  let nameElement = $state<HTMLHeadingElement>();
  let imagesButton = $state<HTMLButtonElement>();
  let exportButton = $state<HTMLButtonElement>();
  let removeButton = $state<HTMLButtonElement>();
  let cancelButton = $state<HTMLButtonElement>();
  let imagesInput = $state<HTMLInputElement>();

  const name = $derived(page.nameOf(template));
  const unusable = $derived(page.unusable(template));
  const images = $derived(page.images(template));
  const portability = $derived(page.portability(template));
  const confirmation = $derived(page.confirmation?.id === template.id ? page.confirmation : undefined);
  /** What describes the export: the name, the page's warning, and the portability notice. */
  const exportDescribedby = $derived(portability === undefined ? `${nameId} ${warningId}` : `${nameId} ${warningId} ${callsId}`);

  /** The row's control that takes the focus the page asks for. */
  function control(target: TemplateRowControl): HTMLElement | undefined {
    switch (target) {
      case "name":
        return nameElement;
      case "images":
        return imagesButton;
      case "export":
        return exportButton;
      case "remove":
        return removeButton;
      case "cancel":
        return cancelButton;
    }
  }

  // The focus the page asks for in this row, once the row is in place.
  $effect(() => {
    const target = page.focus;
    if (target === undefined || typeof target !== "object" || target.row !== template.id) return;
    void tick().then(() => {
      if (page.focus !== target) return;
      page.focus = undefined;
      control(target.control)?.focus();
    });
  });

  /** The picked images; the input is emptied, so the same files can be picked again. */
  function picked(event: Event & { currentTarget: HTMLInputElement }): void {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    input.value = "";
    void page.pickImages(template.id, files);
  }
</script>

<li class="row">
  <h4 bind:this={nameElement} id={nameId} tabindex="-1">{name}</h4>
  <p class="facts">{page.facts(template)}</p>
  {#if images !== undefined}
    <p class="facts">{images}</p>
  {/if}
  {#if unusable !== undefined}
    <p>{i18n.t("typ.api", { reason: unusable })}</p>
  {/if}
  {#if portability !== undefined}
    <p id={callsId} class="notice">{portability}</p>
  {/if}
  {#if confirmation !== undefined}
    <div class="confirm">
      <p id={confirmId}>
        {confirmation.kind === "remove" ? i18n.t("typ.removeConfirm", { name, doc: page.doc }) : i18n.t("typ.replaceConfirm", { name, doc: page.doc })}
      </p>
      <div class="buttons">
        {#if confirmation.kind === "remove"}
          <Button describedby={confirmId} onclick={() => void page.remove(template.id)}>{i18n.t("typ.remove")}</Button>
        {:else}
          <Button describedby={confirmId} onclick={() => void page.replace()}>{i18n.t("typ.replace")}</Button>
        {/if}
        <Button describedby={confirmId} bind:element={cancelButton} onclick={() => page.cancel()}>{i18n.t("dialog.cancel")}</Button>
      </div>
    </div>
  {:else}
    <input bind:this={imagesInput} type="file" accept={IMAGE_ACCEPT} multiple hidden onchange={picked} />
    <div class="buttons">
      <!-- The picker opens inside the click; while a picked file is read, the button is unavailable for a moment. -->
      <Button ariaDisabled={page.picking} describedby={nameId} bind:element={imagesButton} onclick={() => page.canPick() && imagesInput?.click()}>
        <span class="long">{i18n.t("typ.addImages")}</span>
      </Button>
      <!-- A rule set's row has no export: a rule set has no leave to export. -->
      {#if unusable === undefined && page.exports}
        <Button
          ariaDisabled={page.exportWaiting(template)}
          describedby={exportDescribedby}
          bind:element={exportButton}
          onclick={(event: MouseEvent) => void page.exportRow(template.id, event.detail)}
        >
          <span class="long">{i18n.t("typ.exportProject")}</span>
        </Button>
      {/if}
      <Button describedby={nameId} bind:element={removeButton} onclick={() => page.askRemove(template.id)}>{i18n.t("typ.remove")}</Button>
    </div>
  {/if}
</li>

<style>
  @layer components {
    .row {
      display: grid;
      gap: var(--space-2);
      padding-block: var(--space-3);
      border-block-end: 1px solid var(--r-border);
    }

    h4 {
      margin: 0;
      font-size: var(--font-size-2);
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
    }

    .facts {
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    .notice {
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .confirm {
      display: grid;
      gap: var(--space-2);
    }

    .buttons {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    /* On a phone each button on a line of its own. */
    @media (width < 32.5rem) {
      .buttons {
        flex-direction: column;
        align-items: stretch;
      }
    }
  }
</style>
