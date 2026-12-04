// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The commands of the toolbar's Plan menu (docs/dev/en/reference/controls.md, "Plan menu"), which edit the plan
// on screen: "Planeinstellungen…" opens the Plan settings dialog (docs/dev/en/reference/plan-settings.md), and
// "Kalenderquellen…" the Kalenderquellen dialog (docs/dev/en/reference/calendar-sources.md), which the legend's
// button opens too.
import { app, type NewWay } from "../state/app.svelte.ts";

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
}

export const planCommands = new PlanCommands();
