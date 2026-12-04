<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../../ui/controls/Button.svelte";
  import Dialog from "../../ui/controls/Dialog.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";

  // Open from the start, so tests and screenshots see it; the button opens it again.
  let opener = $state<HTMLButtonElement>();
  let open = $state(true);
</script>

<div>
  <Button bind:element={opener} onclick={() => (open = true)}>{i18n.t("gallery.dialog.open")}</Button>
</div>

<!-- Escape is Cancel here, as in the open dialog. -->
<Dialog {open} {opener} title={i18n.t("gallery.dialog.title")} onescape={() => (open = false)}>
  <p>{i18n.t("gallery.dialog.text")}</p>
  {#snippet actions()}
    <Button variant="primary" onclick={() => (open = false)}>{i18n.t("gallery.dialog.choose")}</Button>
    <Button onclick={() => (open = false)}>{i18n.t("gallery.dialog.cancel")}</Button>
  {/snippet}
</Dialog>
