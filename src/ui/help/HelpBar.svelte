<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The help dialog's bar (docs/dev/en/reference/help.md, "The dialog"): "Zurück" and "Inhalt" at the start, "Schließen"
  // at the end. A button that can't act is hidden but keeps its space, so nothing moves when it shows; it is disabled
  // too, so the dialog's first focus passes over it.
  import Button from "../controls/Button.svelte";
  import { i18n } from "../i18n/i18n.svelte.ts";

  interface Props {
    canBack: boolean;
    atContents: boolean;
    onback: () => void;
    oncontents: () => void;
    onclose: () => void;
    /** The "Inhalt" button, which takes the focus when "Zurück" returns to a page that "Inhalt" left. */
    contentsButton?: HTMLButtonElement | undefined;
    /** The "Schließen" button, which takes the focus on the missing view. */
    closeButton?: HTMLButtonElement | undefined;
  }

  let { canBack, atContents, onback, oncontents, onclose, contentsButton = $bindable(), closeButton = $bindable() }: Props = $props();
</script>

<div class="bar">
  <span class={[!canBack && "hidden"]}><Button disabled={!canBack} onclick={onback}>{i18n.t("help.back")}</Button></span>
  <span class={[atContents && "hidden"]}><Button bind:element={contentsButton} disabled={atContents} onclick={oncontents}>{i18n.t("help.contents")}</Button></span>
  <span class="end"><Button bind:element={closeButton} onclick={onclose}>{i18n.t("dialog.close")}</Button></span>
</div>

<style>
  @layer components {
    /* All of the dialog's actions row. */
    .bar {
      display: flex;
      flex: 1 1 auto;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .hidden {
      visibility: hidden;
    }

    .end {
      margin-inline-start: auto;
    }
  }
</style>
