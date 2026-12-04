<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { RowKey } from "../../../engine/file/rule-set-diff.ts";
  import Button from "../../controls/Button.svelte";
  import Dialog from "../../controls/Dialog.svelte";
  import Icon from "../../controls/Icon.svelte";
  import { entrySentence, subjectText } from "../../files/entries.ts";
  import { PICKER_ACCEPT } from "../../files/picker.ts";
  import type { HelpTarget } from "../../help/layers.svelte.ts";
  import { i18n } from "../../i18n/i18n.svelte.ts";
  import { app } from "../../state/app.svelte.ts";
  import { planCommands } from "../commands.svelte.ts";
  import RuleRows from "./RuleRows.svelte";
  import type { RowWords } from "./row-text.ts";

  // The dialog "Regeln aktualisieren" (docs/dev/en/reference/rule-sets.md, "The dialog of the update"): the picked
  // rule set's name and revision, how it relates to the plan's, one checkbox per difference in four groups, the
  // worker's warning for the checked rows above the actions, and "Aktualisieren". A refused file shows why, with
  // "Andere Datei wählen…". Its state is `planCommands.updateRules`.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  const help: HelpTarget = { topic: "rule-sets", anchor: "update" };
  const uid = $props.id();
  const fileId = `${uid}-file`;
  const noticeId = `${uid}-notice`;
  const refusalId = `${uid}-refusal`;
  const warningsId = `${uid}-warnings`;

  const rules = planCommands.updateRules;

  let content = $state<HTMLDivElement>();
  let failureElement = $state<HTMLParagraphElement>();

  const words = $derived<RowWords>({ t: (key: string, args?: Record<string, string | number>) => i18n.t(key, args), locale: i18n.locale, country: rules.country });
  const entryWords = $derived({ t: (key: string, args?: Record<string, string | number>) => i18n.t(key, args), locale: i18n.locale });
  const ready = $derived(rules.stage === "ready" && rules.view !== undefined);
  const notice = $derived(rules.notice);
  const describedby = $derived(
    rules.stage === "refused" ? refusalId : ready ? [fileId, notice === undefined ? undefined : noticeId].filter((id) => id !== undefined).join(" ") : undefined,
  );

  // The focus the state asks for, once the dialog shows what it is for: the title after a pick, the first checkbox
  // after "Aktualisieren" without a row, the refusal of an update.
  $effect(() => {
    const target = rules.focus;
    if (!open || target === undefined) return;
    void tick().then(() => {
      if (rules.focus !== target) return;
      rules.focus = undefined;
      const element =
        target === "title"
          ? content?.closest("dialog")?.querySelector<HTMLElement>("h2")
          : target === "first"
            ? content?.querySelector<HTMLElement>("input[type='checkbox']")
            : failureElement;
      element?.focus();
    });
  });

  /** The picked file of a file input; the input is emptied, so the same file can be picked again. */
  function picked(event: Event & { currentTarget: HTMLInputElement }): void {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (file !== undefined) planCommands.ruleSetPicked(file);
  }

  function cancel(): void {
    if (rules.updating) return;
    onclose();
  }

  /** "Aktualisieren": an update that is made closes the dialog. Like the primary button, it waits for a save that runs. */
  async function update(): Promise<void> {
    if (app.saving) return;
    if (await rules.submit()) onclose();
  }

  /** "Andere Datei wählen…", inside its click: the picker opens again, from the dialog's own file input. */
  function pickAgain(): void {
    if (rules.picking) return;
    planCommands.pickRuleSetAgain();
  }
</script>

<Dialog {open} title={i18n.t("updateRules.title")} onescape={cancel} {opener} titleFocus {help} {describedby} scrollCue page={rules.shown}>
  <!-- Only while open: the menu's entry uses the page's file input, which is inert behind the open dialog. -->
  {#if open}
    <input bind:this={planCommands.ruleSetDialogInput} type="file" accept={PICKER_ACCEPT} hidden onchange={picked} />
  {/if}
  <div bind:this={content} class="content">
    {#if rules.stage === "refused" && rules.refusal !== undefined}
      <p id={refusalId}>{rules.refusal.sentence}</p>
      {#if rules.refusal.entries.length > 0}
        <ul class="entries">
          {#each rules.refusal.entries as entry, index (index)}
            {@const subject = "subject" in entry ? subjectText(entry.subject, entryWords) : undefined}
            <li>
              <p>{entrySentence(entry, entryWords)}</p>
              {#if subject !== undefined}
                <p>{subject}</p>
              {/if}
              {#if entry.path !== ""}
                <p class="path">{i18n.t("open.path")} <code>{entry.path}</code></p>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    {:else if ready}
      {#if rules.failure !== undefined}
        <p bind:this={failureElement} class="alert failure" role="alert" tabindex="-1">
          <Icon name="warning" /><span>{rules.failure}</span>
        </p>
      {/if}
      <p id={fileId}>{rules.fileLine}</p>
      {#if notice !== undefined}
        <p id={noticeId}>{notice}</p>
      {/if}
      {#if rules.matches}
        <p class="matches">{i18n.t("updateRules.matches")}</p>
      {:else}
        <p class="hint">{i18n.t("updateRules.hint")}</p>
      {/if}
      {#each rules.groups as group (group.group)}
        <RuleRows
          {group}
          {words}
          isChosen={(key: RowKey) => rules.isChosen(key)}
          ontoggle={(key: RowKey, on: boolean) => rules.toggle(key, on)}
          onall={(on: boolean) => rules.setGroup(group.group, on)}
        />
      {/each}
      {#if rules.noRow !== undefined}
        <p class="alert no-row" role="alert">{rules.noRow}</p>
      {/if}
      {#if rules.unchangedLine !== undefined}
        <p class="unchanged">{rules.unchangedLine}</p>
      {/if}
    {/if}
  </div>
  {#snippet footer()}
    {#if ready}
      <!-- What "Aktualisieren" would do to the leave, in view above it: it describes the button, and a change is announced. -->
      <div id={warningsId} class={["warnings", rules.warningLines.length > 0 && "filled"]} role="status">
        {#if rules.warningLines.length > 0}
          <Icon name="warning" />
          <div class="lines">
            {#each rules.warningLines as line (line)}
              <p>{line}</p>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/snippet}
  {#snippet actions()}
    {#if rules.stage === "refused"}
      <Button onclick={cancel}>{i18n.t("dialog.cancel")}</Button>
      <Button variant="primary" ariaDisabled={rules.picking} onclick={pickAgain}>{i18n.t("open.pickAgain")}</Button>
    {:else if ready && !rules.canUpdate}
      <Button onclick={cancel}>{i18n.t("dialog.close")}</Button>
    {:else}
      <Button onclick={cancel} disabled={rules.updating}>{i18n.t("dialog.cancel")}</Button>
      <Button variant="primary" describedby={ready ? warningsId : undefined} ariaDisabled={rules.updating || app.saving} onclick={() => void update()}>
        {i18n.t("updateRules.update")}
      </Button>
    {/if}
  {/snippet}
</Dialog>

<style>
  @layer components {
    p {
      margin: 0;
    }

    .content {
      display: grid;
      gap: var(--space-2);
    }

    .hint {
      color: var(--r-text-muted);
    }

    .matches,
    .no-row,
    .unchanged {
      margin-block-start: var(--space-4);
    }

    .entries {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      overflow-wrap: anywhere;
    }

    .alert {
      color: var(--r-overdraft);
      font-weight: 600;
    }

    /* The warning icon before the text, as in the field errors. */
    .failure {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin-block-end: var(--space-2);
    }

    /* The note style of Plan settings' warnings, with its warning icon: red stays for the errors that block. While
       empty, the region takes no space. */
    .warnings.filled {
      display: flex;
      align-items: start;
      gap: var(--space-2);
      margin-block-start: var(--space-3);
      padding: var(--space-3);
      border: 1px solid var(--r-border);
      border-radius: var(--radius-control);
      background: var(--r-surface);
    }

    .lines {
      display: grid;
      gap: var(--space-2);
    }
  }
</style>
