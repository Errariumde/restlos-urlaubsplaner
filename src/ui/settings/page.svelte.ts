// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The page's settings, copies and download as a `SettingsDialogState` takes them: for the settings dialog, and for the
// start screen's question before the recovery copies are turned off.
import { pageDownload } from "../files/scopes.ts";
import { download, JSON_TYPE } from "../files/writing.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import { textLanguage } from "../i18n/locale.ts";
import type { Copies } from "../recovery/copies.ts";
import { app } from "../state/app.svelte.ts";
import { settings, type Settings } from "../state/settings.svelte.ts";
import { SettingsDialogState } from "./dialog.svelte.ts";
import { FIELDS, SETTINGS_FILE_NAME } from "./file.ts";

/** Whether recovery copies can be kept; "newer" is a switch of a newer version. */
export function copiesState(): "possible" | "newer" | "none" {
  if (app.recovery?.available !== true) return "none";
  return app.recovery.switchState === "newer" ? "newer" : "possible";
}

/** There is no storage, for the settings or for copies. */
export const hasNoStorage = (): boolean => settings.storage === "none" || app.recovery?.openFailed === true;

function copies(): Copies {
  if (app.recovery === undefined) throw new Error("There are no recovery copies.");
  return app.recovery.copies;
}

/** Takes over one of `values`, which are stored already. */
function adopt<K extends keyof Settings>(name: K, values: Partial<Settings>): void {
  const value = values[name];
  if (value !== undefined) settings.adopt(name, value);
}

/** A dialog's state on this page; `refusalFocused` tells whether its refusal has the focus. */
export function settingsDialogState(refusalFocused: () => boolean): SettingsDialogState {
  return new SettingsDialogState({
    values: () => settings.values,
    storage: () => (hasNoStorage() ? "none" : settings.storage),
    set: (name, value) => settings.set(name, value),
    choose: (language) => i18n.choose(language),
    language: () => textLanguage(i18n.locale),
    setAll: (values) => {
      if (values.language !== undefined) i18n.override = undefined;
      settings.setAll(values);
    },
    download: (text) => download(pageDownload, text, SETTINGS_FILE_NAME, JSON_TYPE),
    frame: (run) => requestAnimationFrame(run),
    now: () => performance.now(),
    copies: copiesState,
    copyKeys: async () => copies().keys(),
    on: async (values) => copies().onWith(values),
    off: async (shown, values) => copies().offWith(shown, values),
    adopt: (values) => {
      if (values.language !== undefined) i18n.override = undefined;
      for (const name of FIELDS) adopt(name, values);
    },
    refusalFocused,
  });
}
