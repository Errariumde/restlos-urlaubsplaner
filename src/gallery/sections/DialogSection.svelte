<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../../ui/controls/Button.svelte";
  import Dialog from "../../ui/controls/Dialog.svelte";
  import Popover from "../../ui/controls/Popover.svelte";
  import TextField from "../../ui/controls/TextField.svelte";
  import HelpDialog from "../../ui/help/HelpDialog.svelte";
  import { i18n } from "../../ui/i18n/i18n.svelte.ts";

  // Open from the start, so tests and screenshots see it; the button opens it again. Its "?" opens the help at the
  // topic "keyboard-shortcuts"; the field and the menu are where the key `?` does nothing.
  let opener = $state<HTMLButtonElement>();
  let open = $state(true);
  let folder = $state("");
  let menuButton = $state<HTMLButtonElement>();
  let menuOpen = $state(false);
</script>

<div>
  <Button bind:element={opener} onclick={() => (open = true)}>{i18n.t("gallery.dialog.open")}</Button>
</div>

<!-- Escape is Cancel here, as in the open dialog. -->
<Dialog {open} {opener} title={i18n.t("gallery.dialog.title")} help={{ topic: "keyboard-shortcuts" }} onescape={() => (open = false)}>
  <p>{i18n.t("gallery.dialog.text")}</p>
  <TextField label={i18n.t("gallery.dialog.folder")} value={folder} oninput={(value: string) => (folder = value)} />
  <div>
    <Button bind:element={menuButton} expanded={menuOpen} controls="gallery-dialog-menu" onclick={() => (menuOpen = !menuOpen)}>{i18n.t("gallery.dialog.options")}</Button>
  </div>
  <Popover id="gallery-dialog-menu" anchor={menuButton} open={menuOpen} onclose={() => (menuOpen = false)} label={i18n.t("gallery.dialog.optionsLabel")}>
    <Button onclick={() => (menuOpen = false)}>{i18n.t("gallery.dialog.hidden")}</Button>
  </Popover>
  {#snippet actions()}
    <Button variant="primary" onclick={() => (open = false)}>{i18n.t("gallery.dialog.choose")}</Button>
    <Button onclick={() => (open = false)}>{i18n.t("gallery.dialog.cancel")}</Button>
  {/snippet}
</Dialog>

<HelpDialog />
