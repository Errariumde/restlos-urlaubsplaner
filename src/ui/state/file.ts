// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The file the plan on screen belongs to, and the steps of a save that need no engine
// (docs/dev/en/reference/file-operations.md, "Save" and "Save as"): where it writes to, and the writing itself.
// The save that runs them, with the worker's commit, is `app.save` (./app.svelte.ts), and `app.saveRuleSet` runs them
// for a rule set saved from the plan.
import type { FileHandle } from "../files/opening.ts";
import { pageDownload, pageSavePicker } from "../files/scopes.ts";
import { askToWrite, download, hasSavePicker, JSON_TYPE, showSavePicker, writeText } from "../files/writing.ts";

/**
 * The file the plan on screen was opened from or last saved as. `handle` is its File System Access handle in
 * Chromium, or the promise of a drop's handle until it resolves; `saved` says when it was last saved in this page
 * session, and whether that was a download.
 */
export interface OpenFile {
  readonly name: string;
  readonly handle?: Promise<FileHandle | undefined> | FileHandle;
  readonly saved?: { readonly at: number; readonly downloaded: boolean };
}

/** Where a save writes to: a handle, the download (`undefined`), or nowhere because the user cancelled the picker. */
export type Target = FileHandle | undefined | "cancelled";

/** A resolved handle; a drop's handle that is still a promise counts as none. */
export function resolved(handle: OpenFile["handle"]): FileHandle | undefined {
  return handle === undefined || handle instanceof Promise ? undefined : handle;
}

/**
 * Starts the call of a save that needs the click, synchronously: the write permission of `handle`, else the save
 * picker with `suggestedName` and `description`, the name of the file type in it. Resolves to the handle to write
 * through, `undefined` for the download, or `"cancelled"`.
 */
export function saveTarget(handle: FileHandle | undefined, suggestedName: string, description: string): Promise<Target> {
  if (handle !== undefined) return askToWrite(handle).then((granted) => (granted ? handle : undefined));
  if (!hasSavePicker(pageSavePicker)) return Promise.resolve(undefined);
  return showSavePicker(pageSavePicker, suggestedName, description).then(
    (chosen) => chosen ?? "cancelled",
    (error: unknown) => {
      console.error(error);
      return undefined;
    },
  );
}

/** Writes `text` through `handle`, or downloads it as `name` when there is none or the write fails. */
export async function writeOut(handle: FileHandle | undefined, text: string, name: string): Promise<{ name: string; downloaded: boolean }> {
  if (handle !== undefined) {
    try {
      await writeText(handle, text);
      return { name: handle.name, downloaded: false };
    } catch (error) {
      console.error(error);
    }
  }
  download(pageDownload, text, name, JSON_TYPE);
  return { name, downloaded: true };
}
