// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The ways a file comes in, on both screens (docs/dev/en/reference/file-operations.md, "Open"): an Open button,
// Ctrl+O with the Open dialog, and a drop. With unsaved changes each asks first ("Unsaved changes"). And the ways
// it goes out on the main screen: Save, Save as and Ctrl+S ("Save" and "Save as"), and the dialog "Als Regelwerk
// speichern" (docs/dev/en/reference/rule-sets.md, "The dialog"). And Close and New, which also ask first.
import { flushSync } from "svelte";
import { i18n } from "../i18n/i18n.svelte.ts";
import type { CopyRow } from "../recovery/list.ts";
import { app } from "../state/app.svelte.ts";
import type { NewAnswers } from "./new-setup.ts";
import type { FileLike, PickedFile } from "./opening.ts";
import { hasFilePicker, showPicker, type PickerScope } from "./picker.ts";

/** The id of the Open dialog of Ctrl+O: a drop during it opens the file, a drop during any other modal dialog doesn't. */
export const CHOOSE_DIALOG_ID = "open-choose";

/**
 * The prompt over unsaved changes. `next` is what follows, which its text names; `then` is what "Don't save" goes
 * on with, `afterSave` what its Save goes on with once the save succeeded.
 */
export interface Prompt {
  readonly next: "open" | "close" | "new";
  /** What has the changes, which the text names: the plan or the rule set on screen. */
  readonly kind: "plan" | "ruleSet";
  /** "Don't save" puts the plan's copy back as it was restored, which the text says. */
  readonly restored: boolean;
  readonly then: () => void;
  readonly afterSave: () => void;
}

class FileCommands {
  /** The hidden file input, the picker where the browser has no File System Access. */
  input: HTMLInputElement | undefined;
  /** The Open dialog of Ctrl+O shows. */
  choosing = $state(false);
  /** The prompt over unsaved changes shows. */
  prompt = $state.raw<Prompt | undefined>(undefined);
  /** The dialog "Als Regelwerk speichern" shows. */
  saveRuleSetOpen = $state(false);
  /** Where the focus goes when the Open dialog, the prompt or the dialog "Als Regelwerk speichern" closes. */
  opener: HTMLElement | undefined;
  /**
   * What a cancel of the open picker goes on with: back to New's ways-in page during a New run, else nothing. Every
   * pick sets it, so a cancel the browser never reported doesn't carry over to the next pick.
   */
  #onCancel: (() => void) | undefined;
  /**
   * Where the file input's next file goes in place of an open, such as the rule set of "Regeln aus Regelwerk
   * aktualisieren…" (`readThroughInput`); every pick sets it, so the next Open opens its file again.
   */
  #onFile: ((file: FileLike) => void) | undefined;

  /** An Open button's click. Call it inside the click: the browser opens a picker only for a user action. */
  openButton(opener: HTMLElement): void {
    this.opener = opener;
    this.#endRun();
    // After the prompt's Save the click is long over, and a picker opened without it fails without a word: the
    // Open dialog follows instead, whose button gets a click of its own.
    this.#guarded(
      "open",
      () => this.#pick(),
      () => (this.choosing = true),
    );
  }

  /** Ctrl+O: the Open dialog, whose button opens the picker inside its own click. */
  openKey(): void {
    this.opener = focused();
    this.#endRun();
    const choose = (): void => void (this.choosing = true);
    this.#guarded("open", choose, choose);
  }

  /**
   * A "Restore" button's click: restores the copy of its row, after the prompt when a plan on screen has unsaved
   * changes. `failed` hears that the copy isn't there for this tab any more, or can't be read.
   */
  restore(row: CopyRow, opener: HTMLElement, failed: (why: "gone" | "unavailable") => void): void {
    this.opener = opener;
    this.#endRun();
    const restore = (): void => {
      // The open dialog gives the focus back to what had it; a click doesn't focus a button in each browser.
      opener.focus();
      void app.restore(row).then((why) => {
        if (why !== undefined) failed(why);
      });
    };
    this.#guarded("open", restore, restore);
  }

  /** A Save button's click. Call it inside the click: the write permission and the save picker need a user action. */
  save(opener: HTMLElement): void {
    this.opener = opener;
    if (!this.#busy()) void app.save("save");
  }

  /** A Save as button's click, inside the click. */
  saveAs(opener: HTMLElement): void {
    this.opener = opener;
    if (!this.#busy()) void app.save("saveAs");
  }

  /** "Als Regelwerk speichern…": the dialog opens on the plan on screen, the example too; nothing happens without one. */
  openSaveRuleSet(opener: HTMLElement): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.saveRuleSetOpen = true;
  }

  closeSaveRuleSet(): void {
    this.saveRuleSetOpen = false;
  }

  /** Ctrl+S: Save, inside the key press, which counts as a user action as a click does. */
  saveKey(): void {
    this.opener = focused();
    if (!this.#busy()) void app.save("save");
  }

  /** A Close button's click: the start screen, after the prompt when the plan has unsaved changes. */
  close(opener: HTMLElement): void {
    this.opener = opener;
    const close = (): void => app.close();
    this.#guarded("close", close, close);
  }

  /**
   * New: the New dialog, after the prompt when the plan has unsaved changes. `opener` gets the focus back when the
   * prompt closes.
   */
  newPlan(opener: HTMLElement | undefined): void {
    this.opener = opener;
    const start = (): void => app.startNew();
    this.#guarded("new", start, start);
  }

  /**
   * New's "Aus Regelwerk-Datei…", inside its click: New ends as by Cancel, keeping `answers`, Empty's answers, and
   * the picker opens. A picked file opens as a rule set; a cancel reopens New on its ways-in page, with the focus on
   * "Aus Regelwerk-Datei…". The file commands are busy while New shows, so this doesn't wait for them.
   */
  fromRuleSet(answers?: NewAnswers): void {
    if (app.newStage === undefined) return;
    app.leaveForRuleSet(answers);
    if (app.newRun === undefined) return;
    closeNow(this.opener);
    this.#pickInRun();
  }

  /**
   * The open dialog's "Andere Datei wählen…" for a plan file within a New run, inside its click: the dialog closes
   * and the picker opens again, and the New run stays.
   */
  pickAgain(): void {
    if (app.opening?.step !== "notRuleSet" || app.newRun === undefined) return;
    app.closeNotRuleSet();
    closeNow(this.opener);
    this.#pickInRun();
  }

  /** The picker of a New run, whose cancel goes back to the ways-in page. */
  #pickInRun(): void {
    const back = app.newRun?.back;
    this.#pick(back === undefined ? undefined : () => app.startNew({ back }));
  }

  /**
   * Clicks the page's file input, inside the click that asked for it, for a file that `onFile` reads rather than
   * opens. The page keeps one file input, outside every dialog; a cancel changes nothing.
   */
  readThroughInput(onFile: (file: FileLike) => void): void {
    this.#onCancel = undefined;
    this.#onFile = onFile;
    this.input?.click();
  }

  /** The file input's change: the picked file opens, or goes where `readThroughInput` said; a change without one counts as a cancel. */
  inputPicked(file: FileLike | undefined): void {
    if (file === undefined) {
      this.inputCancelled();
      return;
    }
    this.#onCancel = undefined;
    const onFile = this.#onFile;
    this.#onFile = undefined;
    if (onFile !== undefined) onFile(file);
    else void app.openFile({ file });
  }

  /** The file input's cancel: the picker closed without a file. */
  inputCancelled(): void {
    const cancel = this.#onCancel;
    this.#onCancel = undefined;
    if (this.#onFile !== undefined) {
      this.#onFile = undefined;
      return;
    }
    app.recovery?.keep();
    cancel?.();
  }

  /** The Open dialog's "Choose file…", inside its click. */
  chooseFile(): void {
    this.choosing = false;
    closeNow(this.opener);
    this.#pick();
  }

  /** The Open dialog's Cancel, also Escape. */
  cancelChoose(): void {
    app.recovery?.keep();
    this.choosing = false;
  }

  /**
   * A drop on the page. The prompt over unsaved changes comes after the file is in hand; during the Open dialog it
   * came before that dialog, so the file opens at once.
   */
  dropped(picked: PickedFile | "notOne"): void {
    const wasChoosing = this.choosing;
    this.choosing = false;
    if (!wasChoosing) this.opener = focused();
    this.#endRun();
    if (picked === "notOne") {
      if (!this.#busy()) app.refuse({ code: "notOneFile" });
      return;
    }
    const open = (): void => void app.openFile(picked);
    if (wasChoosing) open();
    else this.#guarded("open", open, open);
  }

  /** The prompt's "Don't save", inside its click, so a picker that follows still counts as the user's action. */
  dontSave(): void {
    const prompt = this.prompt;
    this.prompt = undefined;
    closeNow(this.opener);
    app.recovery?.dontSave(prompt?.restored);
    prompt?.then();
  }

  /**
   * The prompt's Save, inside its click: Save, in the example Save as own file. Only when that succeeded does the
   * command go on. A cancel or a failure keeps the plan, with its changes.
   */
  promptSave(): void {
    const prompt = this.prompt;
    this.prompt = undefined;
    closeNow(this.opener);
    if (prompt === undefined) return;
    void app.save("save").then((saved) => {
      if (saved) prompt.afterSave();
    });
  }

  /** The prompt's Cancel, also Escape: nothing opens. */
  cancelPrompt(): void {
    this.prompt = undefined;
  }

  /** A file opens, a save runs, New or the prompt shows: the file commands wait. */
  #busy(): boolean {
    return app.opening !== undefined || app.saving || app.newStage !== undefined || this.prompt !== undefined;
  }

  /**
   * Runs `then`, after the prompt when the plan has unsaved changes, where the prompt's Save runs `afterSave` in its
   * place; nothing while a file opens, a save runs, New or the prompt shows. While the prompt's Save runs, a second prompt
   * would outlive the save.
   */
  #guarded(next: Prompt["next"], then: () => void, afterSave: () => void): void {
    if (this.#busy()) return;
    // "Don't save" counts for one command only.
    app.recovery?.keep();
    const state = app.state;
    if (state?.changed === true) this.prompt = { next, kind: state.meta.kind === "ruleSet" ? "ruleSet" : "plan", restored: app.recovery?.putsBack ?? false, then, afterSave };
    else then();
  }

  /**
   * A plain open ends a New run that is left over: a run's picker whose cancel the browser never reported must not
   * make the next plan file a "no rule set", nor give a rule set it opens the run's box for calendar sources.
   */
  #endRun(): void {
    if (app.opening !== undefined) return;
    app.newRun = undefined;
    app.newSources = false;
  }

  /**
   * Opens the browser's picker, synchronously inside the click that asked for it. Where File System Access is
   * missing (the Firefox ESR), or its picker fails for another reason than the user's cancel, the file input does.
   * A picked file that can't be read is refused with `unreadable`: the click is over by then, so a second picker
   * might not open. `onCancel` runs when the user cancels the picker.
   */
  #pick(onCancel?: () => void): void {
    const input = this.input;
    this.#onCancel = onCancel;
    this.#onFile = undefined;
    if (!hasFilePicker(window)) {
      input?.click();
      return;
    }
    showPicker(window as unknown as PickerScope, i18n.t("open.pickerType")).then(
      (picked) => {
        this.#onCancel = undefined;
        if (picked === undefined) {
          app.recovery?.keep();
          onCancel?.();
          return;
        }
        if ("unreadable" in picked) app.refuse({ code: "unreadable" }, picked.unreadable);
        else void app.openFile(picked);
      },
      () => input?.click(),
    );
  }
}

/**
 * Closes the dialog whose state just changed, and gives the focus back, before the next step: while a modal dialog
 * is open, the rest of the page is inert, and Chromium ignores a click on an inert file input. The dialog's own
 * focus return on its close event still runs after the click; whether such a late focus move drops a real file
 * chooser is check (e) of issue 0067 (manual checks of opening and saving files).
 */
function closeNow(opener: HTMLElement | undefined): void {
  flushSync();
  if (opener?.isConnected) opener.focus();
}

/** The element that has the focus, to give it back when a dialog closes. */
function focused(): HTMLElement | undefined {
  return document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
}

export const fileCommands = new FileCommands();
