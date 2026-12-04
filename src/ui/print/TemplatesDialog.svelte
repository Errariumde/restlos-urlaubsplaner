<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { untrack } from "svelte";
  import { statusText } from "../calendar/status.ts";
  import Button from "../controls/Button.svelte";
  import Dialog from "../controls/Dialog.svelte";
  import { HeldKey, isPress } from "../controls/held-key.ts";
  import Icon from "../controls/Icon.svelte";
  import { pageDownload } from "../files/scopes.ts";
  import { download } from "../files/writing.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import { textLanguage } from "../i18n/locale.ts";
  import { app } from "../state/app.svelte.ts";
  import { TemplatesPageState } from "./templates-page.svelte.ts";
  import TemplatesPage from "./TemplatesPage.svelte";
  import { starterFile } from "./typst/download.ts";

  // The dialog "Vorlagen" of a rule set on screen (docs/dev/en/reference/print.md, "The Vorlagen dialog"): the print
  // dialog's Vorlagen page alone, under the title "Vorlagen", with "Schließen" in the place of "Zurück". Loading,
  // images, removing and the starter work as in a plan; a row has no "Als Projekt exportieren", since a rule set has
  // no leave to export. It mounts no print sheet.

  interface Props {
    open: boolean;
    /** Where the focus goes when the dialog closes. */
    opener: HTMLElement | undefined;
    onclose: () => void;
  }

  let { open, opener, onclose }: Props = $props();

  /** A key held from a press of "Startvorlage herunterladen", which would press again. */
  const held = new HeldKey();
  /** Counts the presses with a dead worker, so the alert is inserted again. */
  let deadCount = $state(0);

  const templates = new TemplatesPageState({
    templates: () => app.state?.meta.templates ?? [],
    edit: (edit, name) => app.templateEdit(edit, name),
    storedTemplate: (id) => app.template(id),
    // A rule set's rows have no export: nothing presses for a sheet.
    press: () => undefined,
    once: (detail) => isPress(detail, held),
    waiting: () => false,
    dead: () => {
      if (app.engineError !== "dead") return false;
      deadCount++;
      return true;
    },
    exportFile: () => {
      throw new Error("A rule set's templates have no project export");
    },
    starter: () => {
      const file = starterFile(textLanguage(i18n.locale), (key, args) => i18n.t(key, args), i18n.locale);
      download(pageDownload, file.part, file.name, file.type);
      return file.name;
    },
    undo: async (redo) => {
      if (redo ? app.state?.canRedo !== true : app.state?.canUndo !== true) return undefined;
      await (redo ? app.redo() : app.undo());
      const status = app.status;
      if (status?.kind !== (redo ? "redo" : "undo")) return undefined;
      return statusText(status, app.state, { t: (key, args) => i18n.t(key, args), locale: i18n.locale });
    },
    lang: () => i18n.lang,
    t: (key, args) => i18n.t(key, args),
    locale: () => i18n.locale,
    ruleSet: () => true,
  });

  // Every opening starts afresh, before the DOM updates.
  $effect.pre(() => {
    if (open)
      untrack(() => {
        templates.reset();
        deadCount = 0;
      });
  });

  /** Closes the dialog; once the page's actions are done, the hint line shows its last result. */
  function close(): void {
    const finished = templates.finish();
    onclose();
    void finished.then((last) => {
      if (last !== undefined) app.templateResult(last);
    });
  }

  /** Escape is a confirmation's "Abbrechen", else "Schließen". */
  function escape(): void {
    if (templates.confirmation !== undefined) templates.cancel();
    else close();
  }
</script>

<!-- The key held from a press of "Startvorlage herunterladen", which would download again. -->
<svelte:window
  onkeydowncapture={(event: KeyboardEvent) => held.keydown(event)}
  onkeyupcapture={(event: KeyboardEvent) => held.keyup(event)}
  onblur={() => held.blur()}
/>

<!-- A close the browser forces is an Escape too: with a confirmation shown, the dialog stays open. -->
<Dialog {open} id="templates-dialog" title={i18n.t("typ.templatesHeading")} onescape={escape} {opener} titleFocus help={{ topic: "typst-templates" }} scrollCue stays>
  {#if open}
    <TemplatesPage page={templates} heading={false} />
  {/if}
  {#snippet footer()}
    {#if open && deadCount > 0}
      {#key deadCount}
        <p class="failed" role="alert"><Icon name="warning" /><span>{i18n.t("main.engineDead", { copy: app.recovery?.afterDeath ?? "none" })}</span></p>
      {/key}
    {/if}
  {/snippet}
  {#snippet actions()}
    <Button onclick={close}>{i18n.t("dialog.close")}</Button>
  {/snippet}
</Dialog>

<style>
  @layer components {
    .failed {
      display: flex;
      align-items: start;
      gap: var(--space-1);
      margin: 0;
      color: var(--r-overdraft);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
  }
</style>
