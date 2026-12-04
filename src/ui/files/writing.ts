// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// How a file goes out: writing through a File System Access handle, the save picker, and the download
// (docs/dev/en/reference/file-operations.md, "Save" and "Save as"). File System Access (`requestPermission`,
// `createWritable`, `showSaveFilePicker`) is only in Chromium, not in the Firefox ESR: it is used where it is a
// function, and the download is the complete path. The types are declared by hand, without DOM names, so the
// tests run in Node.
import type { FileHandle } from "./opening.ts";
import { isAbort } from "./picker.ts";

/** The options `showSaveFilePicker` takes, as far as the app uses them. */
export interface SavePickerOptions {
  readonly suggestedName: string;
  readonly types: readonly { readonly description: string; readonly accept: Readonly<Record<string, readonly string[]>> }[];
}

/** The window, as far as the save picker goes. */
export interface SavePickerScope {
  readonly showSaveFilePicker?: ((options: SavePickerOptions) => Promise<FileHandle>) | undefined;
}

/** A `Blob` as far as the tests read it back; the project's lib types lack `Blob`. */
export interface BlobLike {
  readonly type: string;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** The link the download clicks; an `HTMLAnchorElement` in the browser. */
export interface AnchorLike {
  href: string;
  download: string;
  click(): void;
  remove(): void;
}

/**
 * The window, as far as the download goes. `Link` is the type of the link `createElement` makes, so the page's
 * `document` fits with its `HTMLAnchorElement`. `createObjectURL` takes any object, as the browser's takes a `Blob`
 * or a `MediaSource`; the download hands it a `Blob`.
 */
export interface DownloadScope<Link extends AnchorLike = AnchorLike> {
  readonly document: {
    createElement(tag: "a"): Link;
    readonly body: { append(node: Link): void };
  };
  readonly URL: {
    createObjectURL(blob: object): string;
    revokeObjectURL(url: string): void;
  };
  setTimeout(run: () => void, ms: number): unknown;
}

/** The `Blob` constructor, which the browser and Node both have; the project's lib types lack it. */
const { Blob } = globalThis as unknown as { readonly Blob: new (parts: (string | Uint8Array)[], options: { type: string }) => BlobLike };

/** The type of a plan file, a copy of one and a settings file. */
export const JSON_TYPE = "application/json";

/** How long a download's Blob URL stays valid: the browser has started the download long before. */
const REVOKE_AFTER_MS = 60_000;

/**
 * Asks for permission to write through `handle`; true only when the browser grants it. It calls
 * `requestPermission` before its first `await`, so call it inside the click: the browser asks only for a user
 * action. False where the handle has no `requestPermission`, or the request fails.
 */
export async function askToWrite(handle: FileHandle): Promise<boolean> {
  if (handle.requestPermission === undefined) return false;
  try {
    return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch {
    return false;
  }
}

/** Writes `text` through `handle`, replacing the file's content. Rejects when it can't; the file then stays as it was. */
export async function writeText(handle: FileHandle, text: string): Promise<void> {
  if (handle.createWritable === undefined) throw new Error("The handle can't write");
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (error) {
    // Aborting drops what was written so far; the error of the write is the one that counts, also when the abort
    // rejects or throws at once.
    try {
      await writable.abort?.();
    } catch {
      // The write's error follows.
    }
    throw error;
  }
}

/** Whether the browser has File System Access's save picker. */
export function hasSavePicker(scope: object): boolean {
  return typeof (scope as SavePickerScope).showSaveFilePicker === "function";
}

/**
 * Asks the browser's save picker where to save a JSON file; `suggestedName` is the name it proposes and
 * `description` names the file type in it. `undefined` when the user cancels; any other error rejects. Call it
 * inside the click that asked for it: the browser requires a user action.
 */
export async function showSavePicker(scope: SavePickerScope, suggestedName: string, description: string): Promise<FileHandle | undefined> {
  const show = scope.showSaveFilePicker;
  if (show === undefined) throw new Error("The browser has no save picker");
  try {
    return await show.call(scope, { suggestedName, types: [{ description, accept: { "application/json": [".json"] } }] });
  } catch (error) {
    if (isAbort(error)) return undefined;
    throw error;
  }
}

/**
 * Downloads `part`, a text or bytes, as a file of `type` called `name`: a Blob URL and an `<a download>`, appended,
 * clicked and removed. The URL is revoked a minute later, not at once, so the browser has the file by then.
 */
export function download<Link extends AnchorLike>(scope: DownloadScope<Link>, part: string | Uint8Array, name: string, type: string): void {
  const url = scope.URL.createObjectURL(new Blob([part], { type }));
  const link = scope.document.createElement("a");
  link.href = url;
  link.download = name;
  scope.document.body.append(link);
  link.click();
  link.remove();
  scope.setTimeout(() => scope.URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
