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
  import { fileCommands } from "./commands.svelte.ts";

  // The prompt over unsaved changes before another file opens, New starts or the plan or rule set closes
  // (docs/dev/en/reference/file-operations.md, "Unsaved changes"). Cancel comes first and takes the focus: Enter on the prompt keeps the changes. Save is the
  // primary choice; its text says Save also in the example, where it is Save as own file.

  const help: HelpTarget = { topic: "files", anchor: "unsaved" satisfies HelpAnchor<"files"> };
</script>

<Dialog open={fileCommands.prompt !== undefined} title={i18n.t("prompt.unsaved.title")} onescape={() => fileCommands.cancelPrompt()} opener={fileCommands.opener} {help}>
  <p>{fileCommands.prompt?.restored ? i18n.t("prompt.restored.text", { next: fileCommands.prompt.next }) : i18n.t("prompt.unsaved.text", { next: fileCommands.prompt?.next ?? "open", kind: fileCommands.prompt?.kind ?? "plan" })}</p>
  {#snippet actions()}
    <Button onclick={() => fileCommands.cancelPrompt()}>{i18n.t("dialog.cancel")}</Button>
    <Button onclick={() => fileCommands.dontSave()}>{i18n.t("prompt.dontSave")}</Button>
    <Button variant="primary" onclick={() => fileCommands.promptSave()}>{i18n.t("prompt.save")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }
  }
</style>
