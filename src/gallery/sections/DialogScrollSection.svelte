<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../../ui/controls/Button.svelte";
  import Dialog from "../../ui/controls/Dialog.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";

  // Content taller than the window, as a long report: the content box scrolls, so axe checks it as a Tab stop.
  const LINES = Array.from({ length: 40 }, (_, index) => index + 1);

  let opener = $state<HTMLButtonElement>();
  let open = $state(true);
</script>

<div>
  <Button bind:element={opener} onclick={() => (open = true)}>{i18n.t("gallery.dialog.open")}</Button>
</div>

<!-- OK is the only choice, so Escape is OK. -->
<Dialog {open} {opener} title={i18n.t("gallery.dialog.reportTitle")} onescape={() => (open = false)}>
  <ul class="stack">
    {#each LINES as line (line)}
      <li>{i18n.t("gallery.dialog.entry", { line })}</li>
    {/each}
  </ul>
  {#snippet actions()}
    <Button variant="primary" onclick={() => (open = false)}>{i18n.t("gallery.dialog.ok")}</Button>
  {/snippet}
</Dialog>
