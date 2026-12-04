// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { FileHandle, FileLike } from "../../../src/ui/files/opening.ts";
import { blockingDialogOpen, carriesFiles, droppedFile, dropForField, hasFilePicker, showPicker, showReadPicker, type DropItem } from "../../../src/ui/files/picker.ts";

const file = (name: string): FileLike => ({ name, size: 2, text: () => Promise.resolve("{}") });
const handle = (name: string): FileHandle => ({ kind: "file", name, getFile: () => Promise.resolve(file(name)) });

/** A dropped file, with a File System Access handle when `withHandle` names its kind. */
function fileItem(name: string, withHandle?: "file" | "directory"): DropItem {
  const item: DropItem = { kind: "file", getAsFile: () => file(name) };
  if (withHandle === undefined) return item;
  return { ...item, getAsFileSystemHandle: () => Promise.resolve(withHandle === "file" ? handle(name) : { kind: "directory", name }) };
}

/** An error with the name a DOMException of that kind has. */
const named = (name: string): Error => Object.assign(new Error(name), { name });

const stringItem: DropItem = { kind: "string", getAsFile: () => null };

describe("droppedFile", () => {
  it("takes exactly one dropped file", async () => {
    const plain = droppedFile({ items: [fileItem("a.urlaub.json")] });
    if (plain === "notOne") throw new Error("expected a file");
    expect(plain.file.name).toBe("a.urlaub.json");
    expect(plain.handle).toBeUndefined();

    const withHandle = droppedFile({ items: [fileItem("b.urlaub.json", "file")] });
    if (withHandle === "notOne") throw new Error("expected a file");
    expect(withHandle.file.name).toBe("b.urlaub.json");
    expect((await withHandle.handle)?.name).toBe("b.urlaub.json");

    const inFolder = droppedFile({ items: [fileItem("c.urlaub.json", "directory")] });
    if (inFolder === "notOne") throw new Error("expected a file");
    expect(await inFolder.handle).toBeUndefined();

    const withText = droppedFile({ items: [fileItem("d.urlaub.json"), stringItem] });
    if (withText === "notOne") throw new Error("expected a file");
    expect(withText.file.name).toBe("d.urlaub.json");

    expect(droppedFile({ items: [fileItem("a.json"), fileItem("b.json")] })).toBe("notOne");
    expect(droppedFile({ items: [stringItem] })).toBe("notOne");
    expect(droppedFile({ items: [] })).toBe("notOne");
  });

  it("gives no handle when the browser refuses one", async () => {
    const item: DropItem = { kind: "file", getAsFile: () => file("a.json"), getAsFileSystemHandle: () => Promise.reject(new Error("refused")) };
    const picked = droppedFile({ items: [item] });
    if (picked === "notOne") throw new Error("expected a file");
    expect(await picked.handle).toBeUndefined();
  });
});

describe("carriesFiles", () => {
  it("is true only for a drag with files", () => {
    expect(carriesFiles({ types: ["Files"] })).toBe(true);
    expect(carriesFiles({ types: ["text/plain", "Files"] })).toBe(true);
    expect(carriesFiles({ types: ["text/plain"] })).toBe(false);
    expect(carriesFiles(null)).toBe(false);
  });
});

describe("dropForField", () => {
  const text = { types: ["text/plain"] };
  const withFiles = { types: ["text/plain", "Files"] };
  // Plain objects with the parts of an element that dropForField reads; the tests run without a DOM.
  const element = (fields: Record<string, unknown>): object => ({ nodeType: 1, isContentEditable: false, ...fields });
  const input = (fields: Record<string, unknown> = {}): object => element({ localName: "input", type: "text", disabled: false, readOnly: false, ...fields });

  it("is true for a drag without files over an editable field", () => {
    expect(dropForField(input(), text)).toBe(true);
    for (const type of ["search", "url", "tel", "email", "password", "number"]) expect(dropForField(input({ type }), text)).toBe(true);
    expect(dropForField(element({ localName: "textarea", disabled: false, readOnly: false }), text)).toBe(true);
    expect(dropForField(element({ localName: "div", isContentEditable: true }), text)).toBe(true);
  });

  it("judges a text node by its parent element", () => {
    const node = (parentElement: object | null): object => ({ nodeType: 3, parentElement });
    expect(dropForField(node(element({ localName: "p", isContentEditable: true })), text)).toBe(true);
    expect(dropForField(node(element({ localName: "p" })), text)).toBe(false);
    expect(dropForField(node(null), text)).toBe(false);
  });

  it("is false for a drag with files", () => {
    expect(dropForField(input(), withFiles)).toBe(false);
    expect(dropForField(element({ localName: "div", isContentEditable: true }), { types: ["Files"] })).toBe(false);
  });

  it("is false for an element that takes no text", () => {
    expect(dropForField(element({ localName: "button", type: "submit" }), text)).toBe(false);
    expect(dropForField(input({ disabled: true }), text)).toBe(false);
    expect(dropForField(input({ readOnly: true }), text)).toBe(false);
    expect(dropForField(element({ localName: "textarea", disabled: true, readOnly: false }), text)).toBe(false);
    expect(dropForField(element({ localName: "textarea", disabled: false, readOnly: true }), text)).toBe(false);
    expect(dropForField(input({ type: "checkbox" }), text)).toBe(false);
    expect(dropForField(null, text)).toBe(false);
  });

  it("keeps a drop without a transfer caught", () => {
    expect(dropForField(input(), null)).toBe(false);
  });
});

describe("showPicker", () => {
  it("uses the picker only where it is a function", () => {
    expect(hasFilePicker({ showOpenFilePicker: () => Promise.resolve([]) })).toBe(true);
    expect(hasFilePicker({ showOpenFilePicker: undefined })).toBe(false);
    expect(hasFilePicker({})).toBe(false);
  });

  it("asks for one JSON file and reads its handle", async () => {
    const calls: unknown[] = [];
    const scope = {
      showOpenFilePicker: (options: unknown) => {
        calls.push(options);
        return Promise.resolve([handle("plan.urlaub.json")]);
      },
    };
    const picked = await showPicker(scope, "restlos files");
    if (picked === undefined || "unreadable" in picked) throw new Error("expected a file");
    expect(picked.file.name).toBe("plan.urlaub.json");
    expect(picked.handle).toMatchObject({ kind: "file", name: "plan.urlaub.json" });
    expect(calls).toEqual([{ multiple: false, types: [{ description: "restlos files", accept: { "application/json": [".json"] } }] }]);
  });

  it("treats a cancelled picker as no file", async () => {
    const cancelled = { showOpenFilePicker: () => Promise.reject(named("AbortError")) };
    await expect(showPicker(cancelled, "")).resolves.toBeUndefined();
    const denied = { showOpenFilePicker: () => Promise.reject(named("SecurityError")) };
    await expect(showPicker(denied, "")).rejects.toMatchObject({ name: "SecurityError" });
  });

  it("gives an unreadable file, not a failure of the picker, when the picked file can't be read", async () => {
    const broken: FileHandle = { kind: "file", name: "gone.urlaub.json", getFile: () => Promise.reject(named("NotFoundError")) };
    const scope = { showOpenFilePicker: () => Promise.resolve([broken]) };
    await expect(showPicker(scope, "")).resolves.toEqual({ unreadable: "gone.urlaub.json" });
  });

  it("Open asks for write permission right after the picker", async () => {
    const calls: unknown[][] = [];
    const picked: FileHandle = {
      kind: "file",
      name: "plan.urlaub.json",
      getFile: () => {
        calls.push(["getFile"]);
        return Promise.resolve(file("plan.urlaub.json"));
      },
      requestPermission: (descriptor) => {
        calls.push(["requestPermission", descriptor]);
        return Promise.resolve("granted");
      },
    };
    await showPicker({ showOpenFilePicker: () => Promise.resolve([picked]) }, "");
    expect(calls).toEqual([["requestPermission", { mode: "readwrite" }], ["getFile"]]);
  });

  it("a refused or failing write permission still opens the file", async () => {
    const withPermission = (requestPermission: NonNullable<FileHandle["requestPermission"]>): FileHandle => ({
      ...handle("plan.urlaub.json"),
      requestPermission,
    });
    const answers: NonNullable<FileHandle["requestPermission"]>[] = [
      () => Promise.resolve("denied"),
      () => Promise.reject(named("SecurityError")),
      () => {
        throw named("SecurityError");
      },
    ];
    for (const answer of answers) {
      const picked = await showPicker({ showOpenFilePicker: () => Promise.resolve([withPermission(answer)]) }, "");
      if (picked === undefined || "unreadable" in picked) throw new Error("expected a file");
      expect(picked.file.name).toBe("plan.urlaub.json");
    }
  });
});

describe("blockingDialogOpen", () => {
  const doc = (ids: readonly string[]) => ({ querySelectorAll: () => ids.map((id) => ({ id })) });

  it("finds a modal dialog other than the Open dialog", () => {
    expect(blockingDialogOpen(doc([]), "open-choose")).toBe(false);
    expect(blockingDialogOpen(doc(["open-choose"]), "open-choose")).toBe(false);
    expect(blockingDialogOpen(doc([""]), "open-choose")).toBe(true);
    expect(blockingDialogOpen(doc(["open-choose", "other"]), "open-choose")).toBe(true);
  });

  it("asks only for open dialogs", () => {
    const selectors: string[] = [];
    blockingDialogOpen({ querySelectorAll: (selector) => (selectors.push(selector), []) }, "open-choose");
    expect(selectors).toEqual(["dialog[open]"]);
  });
});

describe("showReadPicker", () => {
  it("picks a file to read without asking for write permission", async () => {
    const calls: unknown[][] = [];
    const picked: FileHandle = {
      kind: "file",
      name: "firma.regeln.json",
      getFile: () => {
        calls.push(["getFile"]);
        return Promise.resolve(file("firma.regeln.json"));
      },
      requestPermission: (descriptor) => {
        calls.push(["requestPermission", descriptor]);
        return Promise.resolve("granted");
      },
    };
    const options: unknown[] = [];
    const scope = {
      showOpenFilePicker: (shown: unknown) => {
        options.push(shown);
        return Promise.resolve([picked]);
      },
    };
    const result = await showReadPicker(scope, "Regelwerke");
    if (result === undefined || "unreadable" in result) throw new Error("expected a file");
    expect(result.file.name).toBe("firma.regeln.json");
    expect(calls).toEqual([["getFile"]]);
    expect(options).toEqual([{ multiple: false, types: [{ description: "Regelwerke", accept: { "application/json": [".json"] } }] }]);
  });

  it("treats a cancel as no file and an unreadable pick as its name", async () => {
    await expect(showReadPicker({ showOpenFilePicker: () => Promise.reject(named("AbortError")) }, "")).resolves.toBeUndefined();
    const broken: FileHandle = { kind: "file", name: "gone.regeln.json", getFile: () => Promise.reject(named("NotFoundError")) };
    await expect(showReadPicker({ showOpenFilePicker: () => Promise.resolve([broken]) }, "")).resolves.toEqual({ unreadable: "gone.regeln.json" });
  });
});
