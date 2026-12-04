<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { CHOOSE_DIALOG_ID, fileCommands } from "./commands.svelte.ts";

  // The Open dialog of Ctrl+O (docs/dev/en/reference/file-operations.md, "Open dialog"). A key press doesn't let a
  // page open the browser's picker; the click on "Choose file…" does. A drop during this dialog opens the file.

  const help: HelpTarget = { topic: "files", anchor: "choose" satisfies HelpAnchor<"files"> };
</script>

<Dialog
  open={fileCommands.choosing}
  id={CHOOSE_DIALOG_ID}
  title={i18n.t("open.choose.title")}
  onescape={() => fileCommands.cancelChoose()}
  opener={fileCommands.opener}
  {help}
>
  <p>{i18n.t("open.choose.text")}</p>
  {#snippet actions()}
    <Button variant="primary" onclick={() => fileCommands.chooseFile()}>{i18n.t("open.choose.button")}</Button>
    <Button onclick={() => fileCommands.cancelChoose()}>{i18n.t("dialog.cancel")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }
  }
</style>
