<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import type { HelpTarget } from "../help/layers.svelte.ts";
  import type { HelpAnchor } from "../help/topics.ts";
  import { formatNumber } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import type { RestoreList } from "./restore-list.svelte.ts";
  import { whenText } from "./when.ts";

  // The question before recovery copies are deleted (docs/dev/en/reference/start-screen.md, "Discarding").

  interface Props {
    list: RestoreList;
    opener: HTMLElement | undefined;
  }

  let { list, opener }: Props = $props();

  const uid = $props.id();

  const help: HelpTarget = { topic: "recovery", anchor: "discard" satisfies HelpAnchor<"recovery"> };

  const question = $derived(list.question);
  const all = $derived(question?.kind === "all");
  const count = $derived(question?.rows.length ?? 0);
  const row = $derived(question?.rows[0]);
  const text = $derived(
    i18n.t("restore.discard.text", {
      kind: question?.kind ?? "other",
      name: row === undefined || row.name === "" ? i18n.t("restore.noName") : row.name,
      when: whenText(row?.time, (key, args) => i18n.t(key, args), i18n.locale),
    }),
  );
</script>

<Dialog
  open={question !== undefined}
  title={i18n.t("restore.discard.title", { count, number: formatNumber(count, i18n.locale) })}
  describedby="{uid}-text"
  onescape={() => list.cancel()}
  {opener}
  returnFocus={list.focus === undefined}
  {help}
>
  <p id="{uid}-text">{text}</p>
  {#snippet actions()}
    <Button ariaDisabled={list.deleting} onclick={() => list.cancel()}>{i18n.t("dialog.cancel")}</Button>
    <Button ariaDisabled={list.deleting} onclick={() => void list.confirm()}><span class="long">{i18n.t("restore.discard.confirm", { count: all ? count : 1 })}</span></Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
      overflow-wrap: anywhere;
    }

    /* With large text a long label wraps inside its button. */
    .long {
      white-space: normal;
      overflow-wrap: anywhere;
    }
  }
</style>
