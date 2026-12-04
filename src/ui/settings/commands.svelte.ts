// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// "Einstellungen…" of the start screen and of the toolbar's File and More menus, which opens the settings dialog
// (docs/dev/en/reference/settings.md).

class SettingsCommands {
  /** The settings dialog shows. */
  open = $state(false);
  /** Where the focus goes when the dialog closes: the start screen's button, or the menu's button, "Datei" or "Mehr". */
  opener: HTMLElement | undefined;

  show(opener: HTMLElement): void {
    this.opener = opener;
    this.open = true;
  }

  close(): void {
    this.open = false;
  }
}

export const settingsCommands = new SettingsCommands();
