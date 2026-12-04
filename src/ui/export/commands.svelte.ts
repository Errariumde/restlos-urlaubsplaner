// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// "Als Kalenderdatei exportieren…" and "Drucken…" of the toolbar's File and More menus, which open the dialogs of
// those names (docs/dev/en/reference/calendar-file.md, "The dialog", and print.md, "The print dialog"), and
// "Vorlagen…" of a rule set's menu "Regelwerk" (print.md, "The Vorlagen dialog").
import { app } from "../state/app.svelte.ts";

class ExportCommands {
  /** The dialog "Als Kalenderdatei exportieren" shows. */
  icsOpen = $state(false);
  /** The dialog "Drucken" shows. */
  printOpen = $state(false);
  /** The dialog "Vorlagen" of a rule set shows. */
  templatesOpen = $state(false);
  /** Where the focus goes when a dialog closes: the menu's button, "Datei" or "Mehr". */
  opener: HTMLElement | undefined;

  /** The dialog opens on the plan on screen; nothing happens without one. */
  openIcs(opener: HTMLElement): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.icsOpen = true;
  }

  closeIcs(): void {
    this.icsOpen = false;
  }

  /** The dialog opens on the plan on screen; nothing happens without one. */
  openPrint(opener: HTMLElement): void {
    if (app.state === undefined) return;
    this.opener = opener;
    this.printOpen = true;
  }

  closePrint(): void {
    this.printOpen = false;
  }

  /** The dialog opens on the rule set on screen; nothing happens without one. */
  openTemplates(opener: HTMLElement): void {
    if (app.state?.meta.kind !== "ruleSet") return;
    this.opener = opener;
    this.templatesOpen = true;
  }

  closeTemplates(): void {
    this.templatesOpen = false;
  }
}

export const exportCommands = new ExportCommands();
