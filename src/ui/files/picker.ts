// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// How a file comes in: the browser's file picker and the drop (docs/dev/en/reference/file-operations.md, "Open"
// and "Drop"). File System Access (`showOpenFilePicker`, `getAsFileSystemHandle`) is only in Chromium, not in the
// Firefox ESR: it is used where it is a function, and the file input and the plain drop are the complete path.
// The types are declared by hand, without DOM names, so the tests run in Node.
import type { FileHandle, FileLike, PickedFile } from "./opening.ts";

/** What the file input accepts. The app reads a file's kind from its `kind` key, never from its name. */
export const PICKER_ACCEPT = ".json,application/json";

/** The options `showOpenFilePicker` takes, as far as the app uses them. */
export interface PickerOptions {
  readonly multiple: false;
  readonly types: readonly { readonly description: string; readonly accept: Readonly<Record<string, readonly string[]>> }[];
}

/** The window, as far as the picker goes. */
export interface PickerScope {
  readonly showOpenFilePicker?: ((options: PickerOptions) => Promise<readonly FileHandle[]>) | undefined;
}

/** A handle a drop gives: a file's, or a folder's. */
interface DroppedHandle {
  readonly kind: string;
}

/** An item of a drop's `DataTransfer`. */
export interface DropItem {
  readonly kind: string;
  getAsFile(): FileLike | null;
  /** Only in Chromium. */
  getAsFileSystemHandle?: (() => Promise<DroppedHandle | null>) | undefined;
}

/** Whether the browser has File System Access's picker. */
export function hasFilePicker(scope: object): boolean {
  return typeof (scope as PickerScope).showOpenFilePicker === "function";
}

/** Whether an error is the user's cancel of a picker: the open picker's here, the save picker's in writing.ts. */
export function isAbort(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

/** A file the user picked whose handle didn't give the file, such as one deleted meanwhile; `unreadable` is its name. */
export interface UnreadablePick {
  readonly unreadable: string;
}

/**
 * Asks the browser's picker for one JSON file; `description` names the file type in it. `undefined` when the user
 * cancels, an `UnreadablePick` when the picked file can't be got from its handle; any other error of the picker
 * rejects. Right after the picker it asks for write permission too, without waiting for the answer. Call it inside
 * the click that asked for it: the browser requires a user action.
 */
export function showPicker(scope: PickerScope, description: string): Promise<PickedFile | UnreadablePick | undefined> {
  return pickOne(scope, description, true);
}

/**
 * Asks the browser's picker for one JSON file to read, as `showPicker` does but without asking for write permission:
 * the file is only read, never saved through its handle, such as a rule set an update reads.
 */
export function showReadPicker(scope: PickerScope, description: string): Promise<PickedFile | UnreadablePick | undefined> {
  return pickOne(scope, description, false);
}

async function pickOne(scope: PickerScope, description: string, early: boolean): Promise<PickedFile | UnreadablePick | undefined> {
  const show = scope.showOpenFilePicker;
  if (show === undefined) throw new Error("The browser has no file picker");
  let handles: readonly FileHandle[];
  try {
    handles = await show.call(scope, { multiple: false, types: [{ description, accept: { "application/json": [".json"] } }] });
  } catch (error) {
    if (isAbort(error)) return undefined;
    throw error;
  }
  const handle = handles[0];
  if (handle === undefined) return undefined;
  if (early) askEarly(handle);
  try {
    return { file: await handle.getFile(), handle };
  } catch {
    return { unreadable: handle.name };
  }
}

/**
 * Asks for write permission right after the picker, still inside its click, so the first Save doesn't have to ask.
 * Not awaited: the file opens whatever the answer, and a refusal or failure is dropped, because Save asks again.
 */
function askEarly(handle: FileHandle): void {
  try {
    handle.requestPermission?.({ mode: "readwrite" }).catch(() => undefined);
  } catch {
    // A browser that throws instead of rejecting refused all the same.
  }
}

/** A file's handle, or `undefined` for a folder, for none, or when the browser refuses one. */
function fileHandle(promise: Promise<DroppedHandle | null>): Promise<FileHandle | undefined> {
  return promise.then(
    (handle) => (handle?.kind === "file" ? (handle as FileHandle) : undefined),
    () => undefined,
  );
}

/**
 * The one file a drop carries, or "notOne" for several files or none. Only items of kind "file" count. Call it
 * inside the drop event: the browser empties the items after it, so the handle is asked for here.
 */
export function droppedFile(transfer: { readonly items: ArrayLike<DropItem> }): PickedFile | "notOne" {
  const files = Array.from(transfer.items).filter((item) => item.kind === "file");
  const item = files[0];
  if (files.length !== 1 || item === undefined) return "notOne";
  const file = item.getAsFile();
  if (file === null) return "notOne";
  if (typeof item.getAsFileSystemHandle !== "function") return { file };
  return { file, handle: fileHandle(item.getAsFileSystemHandle()) };
}

/** Whether a drag carries files: only then does the overlay say that a drop opens one. */
export function carriesFiles(transfer: { readonly types: readonly string[] } | null): boolean {
  return transfer !== null && transfer.types.includes("Files");
}

/** The input types that take typed text, and so dropped text. */
const TEXT_INPUT_TYPES: ReadonlySet<string> = new Set(["text", "search", "url", "tel", "email", "password", "number"]);

/** `Node.TEXT_NODE`, written out because the unit tests run without a DOM. */
const TEXT_NODE = 3;

/** The parts of a drop target that say whether it takes text; read structurally, so it needs no DOM. */
interface DropTarget {
  readonly nodeType?: number;
  readonly parentElement?: DropTarget | null;
  readonly localName?: string;
  readonly type?: string;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly isContentEditable?: boolean;
}

/**
 * Whether a drop is left to the browser, which puts its text into the field: a drag without files over an editable
 * field, that is a text area, an input that takes text or a `contenteditable` element. A text node counts as its
 * parent element. Every other drop stays with the app.
 */
export function dropForField(target: object | null, transfer: { readonly types: readonly string[] } | null): boolean {
  if (transfer === null || carriesFiles(transfer)) return false;
  let element = target as DropTarget | null;
  if (element?.nodeType === TEXT_NODE) element = element.parentElement ?? null;
  if (element === null) return false;
  if (element.isContentEditable === true) return true;
  const takesText = element.localName === "textarea" || (element.localName === "input" && TEXT_INPUT_TYPES.has(element.type ?? ""));
  return takesText && element.disabled !== true && element.readOnly !== true;
}

/** Whether a modal dialog other than the Open dialog (`chooseId`) is open: a drop then is ignored. */
export function blockingDialogOpen(doc: { querySelectorAll(selector: string): ArrayLike<{ id: string }> }, chooseId: string): boolean {
  return Array.from(doc.querySelectorAll("dialog[open]")).some((dialog) => dialog.id !== chooseId);
}
