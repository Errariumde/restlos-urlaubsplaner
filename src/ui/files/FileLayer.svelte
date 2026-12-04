<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import { app } from "../state/app.svelte.ts";
  import { shortcut } from "../state/keys.ts";
  import { settings } from "../state/settings.svelte.ts";
  import ChooseDialog from "./ChooseDialog.svelte";
  import { CHOOSE_DIALOG_ID, fileCommands } from "./commands.svelte.ts";
  import DropOverlay from "./DropOverlay.svelte";
  import OpenDialog from "./OpenDialog.svelte";
  import { PICKER_ACCEPT, blockingDialogOpen, carriesFiles, dropForField, droppedFile } from "./picker.ts";
  import UnsavedPrompt from "./UnsavedPrompt.svelte";

  // What opens files, on both screens (docs/dev/en/reference/file-operations.md): the file input of the picker,
  // Ctrl+O with the Open dialog, the drop, the prompt over unsaved changes and the open dialog; and Ctrl+S.

  /** The drag enters and leaves every element on its way; it is over the page while more enters than leaves came. */
  let depth = 0;
  /** The overlay shows. */
  let over = $state(false);

  /**
   * Opens the first picked file, then clears the input, so the same file can be picked again. A change without a
   * file counts as a cancel, as the input's `cancel` event does: during New's "Aus Regelwerk-Datei…" both go back to
   * the ways-in page.
   */
  function picked(event: Event & { currentTarget: HTMLInputElement }): void {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    fileCommands.inputPicked(file);
  }

  /**
   * Ctrl+O on both screens and Ctrl+S on the main screen, also in fields. The browser's own Open and "Save page"
   * are never wanted, also while a dialog shows or on the start screen, where Ctrl+S has nothing to save.
   */
  function onkeydown(event: KeyboardEvent): void {
    const action = shortcut(event, settings.values.shortcuts);
    if (action !== "open" && action !== "save") return;
    event.preventDefault();
    // A held key acts once: a held Ctrl+S saves once.
    if (event.repeat || document.querySelector("dialog[open]")) return;
    if (action === "open") fileCommands.openKey();
    else if (app.screen === "main") fileCommands.saveKey();
  }

  /** Whether the overlay belongs on the page: a drag with files, and no modal dialog that ignores the drop. */
  function overlayFor(event: DragEvent): boolean {
    return depth > 0 && carriesFiles(event.dataTransfer) && !blockingDialogOpen(document, CHOOSE_DIALOG_ID);
  }

  // dragenter and dragover are prevented, so the page is a drop target everywhere: a drop the page doesn't take
  // would make the browser open the file in place of the app. Only text dragged over a field is left to the
  // browser, which puts it into the field; dragenter still counts it, so the leaves balance.
  function ondragenter(event: DragEvent): void {
    if (!dropForField(event.target, event.dataTransfer)) event.preventDefault();
    depth += 1;
    over = overlayFor(event);
  }

  function ondragover(event: DragEvent): void {
    if (dropForField(event.target, event.dataTransfer)) return;
    event.preventDefault();
    over = overlayFor(event);
  }

  function ondragleave(): void {
    depth = Math.max(0, depth - 1);
    if (depth === 0) over = false;
  }

  function enddrag(): void {
    depth = 0;
    over = false;
  }

  /**
   * A drop never navigates away; during a modal dialog other than the Open dialog it is ignored. Text dropped on a
   * field goes into the field.
   */
  function ondrop(event: DragEvent): void {
    enddrag();
    if (dropForField(event.target, event.dataTransfer)) return;
    event.preventDefault();
    if (event.dataTransfer === null || blockingDialogOpen(document, CHOOSE_DIALOG_ID)) return;
    fileCommands.dropped(droppedFile(event.dataTransfer));
  }
</script>

<svelte:window {onkeydown} {ondragenter} {ondragover} {ondragleave} {ondrop} ondragend={enddrag} />

<!-- The app reads a file's kind from its `kind` key, never from its name, so it accepts any JSON file. -->
<input bind:this={fileCommands.input} type="file" accept={PICKER_ACCEPT} hidden onchange={picked} oncancel={() => fileCommands.inputCancelled()} />
<ChooseDialog />
<UnsavedPrompt />
<OpenDialog />
<DropOverlay visible={over} />
