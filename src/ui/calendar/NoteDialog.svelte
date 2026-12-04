<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import type { DayNumber } from "../../engine/days.ts";
  import type { EditFailure } from "../../engine/file/edit.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import TextArea from "../controls/TextArea.svelte";
  import type { HelpAnchor } from "../help/topics.ts";
  import { formatDate } from "../i18n/format.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { NoteDialogState } from "./note-dialog.svelte.ts";
  import type { NoteDrafts } from "./note-drafts.svelte.ts";

  // The dialog that writes a day's note (docs/dev/en/reference/day-detail.md). Mounted while it is
  // open: it opens once its field is on the page, with the focus there, and `onclose` unmounts it.

  interface Props {
    day: DayNumber;
    /** The day's note; undefined without one. */
    note: string | undefined;
    drafts: NoteDrafts;
    /** Saves the trimmed text, `null` to delete the note: true when saved, the reason when refused. */
    onsave: (text: string | null) => Promise<boolean | EditFailure>;
    onclose: () => void;
  }

  let { day, note, drafts, onsave, onclose }: Props = $props();

  const uid = $props.id();

  const dialog = untrack(() => new NoteDialogState({ day, note, drafts, onsave: (text) => onsave(text), i18n }));

  let field = $state<HTMLTextAreaElement>();

  const title = $derived(i18n.t("dayNote.title", { date: formatDate(day, i18n.locale, "long") }));

  async function finish(saved: Promise<boolean>): Promise<void> {
    if (await saved) {
      onclose();
      return;
    }
    // The refusal shows below the field, which takes the focus so it is read with it.
    await tick();
    field?.focus();
  }

  function cancel(): void {
    dialog.cancel();
    onclose();
  }

  async function discard(): Promise<void> {
    dialog.discard();
    await tick();
    field?.focus();
  }

  $effect(() => () => dialog.close());
</script>

<Dialog open={field !== undefined} {title} help={{ topic: "day-detail", anchor: "note" satisfies HelpAnchor<"day-detail"> }} onescape={cancel} initialFocus={field}>
  <div class="content">
    <!-- A restored draft describes the field too, so the focus that lands there on opening says it is no saved note. -->
    {#if dialog.restored}
      <div class="restored">
        <p id="{uid}-restored">{i18n.t("dayNote.restored")}</p>
        <Button variant="link" describedby="{uid}-restored" onclick={() => void discard()}>{i18n.t("dayNote.discard")}</Button>
      </div>
    {/if}
    <TextArea
      label={i18n.t("dayNote.label")}
      value={dialog.text}
      oninput={(text: string) => dialog.input(text)}
      rows={6}
      hint={i18n.t("dayNote.hint")}
      counter={dialog.counter}
      describedby={dialog.restored ? `${uid}-restored` : undefined}
      invalid={dialog.invalid}
      error={dialog.error}
      bind:element={field}
    />
    <!-- The counter, said politely once the typing pauses; the line below the field shows it at once. -->
    <div class="spoken" aria-live="polite" aria-atomic="true">{dialog.spoken}</div>
  </div>
  {#snippet actions()}
    {#if dialog.hasNote}
      <Button onclick={() => void finish(dialog.remove())}>{i18n.t("dayNote.delete")}</Button>
    {/if}
    <Button onclick={cancel}>{i18n.t("dialog.cancel")}</Button>
    <Button variant="primary" onclick={() => void finish(dialog.save())}>{i18n.t("dayNote.save")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    .content {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }

    .restored {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-1) var(--space-3);
    }

    .restored p {
      margin: 0;
    }

    /* For screen readers only, out of the flow. */
    .spoken {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
</style>
