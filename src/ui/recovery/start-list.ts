// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The recovery copies of this page's start screen. `main.ts` shows the list before the screen, with the stored settings.
import { modals } from "../controls/modals.svelte.ts";
import { pageDownload } from "../files/scopes.ts";
import { download, JSON_TYPE } from "../files/writing.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import { app } from "../state/app.svelte.ts";
import type { Recovery } from "./recovery.svelte.ts";
import { RestoreList } from "./restore-list.svelte.ts";

/** Marks the parts of the start screen that hold copies, and a copy's row with its `copyId`. */
const PARTS = "[data-copies]";

function recovery(): Recovery {
  if (app.recovery === undefined) throw new Error("There are no recovery copies.");
  return app.recovery;
}

export const restoreList = new RestoreList({
  look: async () => (app.recovery === undefined ? { rows: [], held: false } : app.recovery.look()),
  state: () => `${String(app.recovery?.available)} ${String(app.recovery?.switchState)}`,
  lost: () => app.recovery?.available !== true,
  settled: async () => app.recovery?.settled,
  freed: () => app.restoreFreed,
  note: async ({ id, revision, neverSaved }) => {
    if (id === undefined || revision === undefined || neverSaved) return undefined;
    const note = await app.revisions?.restored({ id, revision, fingerprint: undefined });
    return note?.kind === "restoredOlder" ? { newest: note.newest, date: note.date, how: note.how } : undefined;
  },
  refused: () => app.recovery?.refused ?? new Map(),
  restoring: () => app.opening?.copy !== undefined,
  busy: () => app.occupied || modals.count > 0,
  discard: async (rows) => recovery().discard(rows),
  export: async (row) => recovery().exported(row, i18n.t("restore.exportName")),
  download: ({ name, text }) => download(pageDownload, text, name, JSON_TYPE),
  at: () => {
    const active = document.activeElement;
    const row = active?.closest<HTMLElement>("[data-copy]")?.dataset.copy;
    if (row !== undefined) return { row };
    return active?.closest(PARTS) ? "part" : undefined;
  },
  hidden: () => document.hidden,
  frame: (run) => requestAnimationFrame(run),
  now: () => performance.now(),
  later: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
});
