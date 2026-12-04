<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { i18n } from "../i18n/i18n.svelte.ts";

  // The confirmation page of the settings dialog (docs/dev/en/reference/settings.md, "Confirmation page"): that turning
  // the recovery copies off deletes them. The dialog's actions are its "Abbrechen" and "Löschen und ausschalten", which
  // `headingId` and `textId` describe.

  interface Props {
    text: string;
    headingId: string;
    textId: string;
  }

  let { text, headingId, textId }: Props = $props();
</script>

<div class="page">
  <h3 id={headingId} tabindex="-1">{i18n.t("settings.recoveryOff")}</h3>
  <p id={textId}>{text}</p>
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
  }
</style>
