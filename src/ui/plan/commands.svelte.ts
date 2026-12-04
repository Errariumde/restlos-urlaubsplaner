// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The commands of the toolbar's Plan menu (docs/dev/en/reference/controls.md, "Plan menu"), which edit the plan
// on screen: "Planeinstellungen…" opens the Plan settings dialog (docs/dev/en/reference/plan-settings.md), and
// "Kalenderquellen…" the Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md), which the legend's
// button opens too. "Regeln aus Regelwerk aktualisieren…" opens the picker for a rule set, then the dialog "Regeln
// aktualisieren" (docs/dev/en/reference/rule-sets.md, "The dialog of the update"). "Notizen und von Hand geänderte
// Tage…" opens the list of the plan's notes, changes by hand and exceptions of time-off needs.
import { fileCommands } from "../files/commands.svelte.ts";
import type { FileLike } from "../files/opening.ts";
import { hasFilePicker, showReadPicker, type PickerScope, type UnreadablePick } from "../files/picker.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import { app, type NewWay } from "../state/app.svelte.ts";
import { UpdateRulesState } from "./rules/update-rules.svelte.ts";

class PlanCommands {
  /** The Plan settings dialog shows. */
  settingsOpen = $state(false);
  /** The Kalenderquellen dialog shows. */
  sourcesOpen = $state(false);
  /**
   * Where the focus goes when the dialog closes: the menu's button, "Plan" or "Mehr", the legend's button or
   * "Details", or the toolbar's heading after a Create.
   */
  opener: HTMLElement | undefined;
  /** The Kalenderquellen dialog shows right after a Create of this way, which asked for it; else `undefined`. */
  sourcesCreated = $state<NewWay | undefined>(undefined);
  /** The dialog "Notizen und von Hand geänderte Tage" shows. */
  byHandOpen = $state(false);
  /** The dialog "Regeln aktualisieren" shows. */
  updateRulesOpen = $state(false);
  /**
   * The dialog's own file input, while it is open, for a pick from inside it where the browser has no File System
   * Access: the page's file input is inert behind an open modal dialog.
   */
  ruleSetDialogInput: HTMLInputElement | undefined;
  /** The state of the dialog "Regeln aktualisieren", with the requests to the worker of the plan on screen. */
  readonly updateRules = new UpdateRulesState({
    read: (text) => app.ruleSetRead(text),
    check: (chosen) => app.ruleSetCheck(chosen),
    update: (chosen, count) => app.ruleSetUpdate(chosen, count),
    country: async () => {
      const country = app.state?.meta.terms.country;
      return (await app.planSetup())?.countries.find((candidate) => candidate.id === country);
    },
    occupied: () => app.occupied,
    t: (key, args) => i18n.t(key, args),
    locale: () => i18n.locale,
  });

  /** "Planeinstellungen…": the dialog opens on the plan on screen; nothing happens without one. */
  openSettings(opener: HTMLElement): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.settingsOpen = true;
  }

  closeSettings(): void {
    this.settingsOpen = false;
  }

  /**
   * "Kalenderquellen…", the legend's button, and a Create of `created` that asked for it: the dialog opens on the
   * plan on screen; nothing happens without one.
   */
  openSources(opener: HTMLElement, created?: NewWay): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.sourcesCreated = created;
    this.sourcesOpen = true;
  }

  closeSources(): void {
    this.sourcesOpen = false;
    this.sourcesCreated = undefined;
  }

  /** "Notizen und von Hand geänderte Tage…": the list opens on the plan on screen; nothing happens without one or for a rule set. */
  openByHand(opener: HTMLElement): void {
    if (app.state === undefined || app.state.meta.kind === "ruleSet") return;
    this.opener = opener;
    this.byHandOpen = true;
  }

  closeByHand(): void {
    this.byHandOpen = false;
  }

  /**
   * "Regeln aus Regelwerk aktualisieren…": the picker for a rule set opens inside the click; nothing happens without
   * a plan. The dialog opens once the picked file is read or refused; a cancel leaves everything as it was.
   */
  pickRuleSet(opener: HTMLElement): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.#pickRuleSet();
  }

  /** The dialog's "Andere Datei wählen…", inside its click: the picker opens again, the dialog stays. */
  pickRuleSetAgain(): void {
    this.#pickRuleSet();
  }

  /**
   * Opens the browser's picker, synchronously inside the click that asked for it, without asking for write permission:
   * the rule set is only read. Where File System Access is missing, or its picker fails for another reason than the
   * user's cancel, a file input does: the dialog's own while it is open, else the page's.
   */
  #pickRuleSet(): void {
    const input = (): void => {
      if (this.updateRulesOpen) this.ruleSetDialogInput?.click();
      else fileCommands.readThroughInput((file) => this.ruleSetPicked(file));
    };
    if (!hasFilePicker(window)) {
      input();
      return;
    }
    showReadPicker(window as unknown as PickerScope, i18n.t("ruleSet.pickerTypes")).then(
      (picked) => {
        if (picked !== undefined) this.ruleSetPicked("unreadable" in picked ? picked : picked.file);
      },
      input,
    );
  }

  /**
   * A picked rule set, from the picker or a file input: the dialog opens once it has the read or the refusal. When the
   * worker doesn't answer, an open dialog closes, since what it showed is no longer kept there. A pick from the menu
   * while a file opens or a save runs opens nothing, and the hint line says why.
   */
  ruleSetPicked(file: FileLike | UnreadablePick): void {
    void this.updateRules.pick(file).then((outcome) => {
      if (outcome === "shown") this.updateRulesOpen = true;
      else if (outcome === "busy") app.report({ kind: "ruleSetBusy" });
      else if (outcome === "failed") this.closeUpdateRules();
    });
  }

  closeUpdateRules(): void {
    this.updateRulesOpen = false;
    this.updateRules.reset();
  }
}

export const planCommands = new PlanCommands();
