// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { FileHandle, FileLike, Writable } from "../../../src/ui/files/opening.ts";
import {
  askToWrite,
  download,
  JSON_TYPE,
  hasSavePicker,
  showSavePicker,
  writeText,
  type AnchorLike,
  type BlobLike,
  type DownloadScope,
} from "../../../src/ui/files/writing.ts";

const file = (name: string): FileLike => ({ name, size: 2, text: () => Promise.resolve("{}") });
const handle = (name: string, extra: Partial<FileHandle> = {}): FileHandle => ({
  kind: "file",
  name,
  getFile: () => Promise.resolve(file(name)),
  ...extra,
});

/** An error with the name a DOMException of that kind has. */
const named = (name: string): Error => Object.assign(new Error(name), { name });

/** A writable that records its calls; `failWrite` makes `write` reject. */
function recorder(failWrite = false): { readonly calls: unknown[][]; readonly writable: Writable } {
  const calls: unknown[][] = [];
  const writable: Writable = {
    write: (data) => {
      calls.push(["write", data]);
      return failWrite ? Promise.reject(named("QuotaExceededError")) : Promise.resolve();
    },
    close: () => {
      calls.push(["close"]);
      return Promise.resolve();
    },
    abort: () => {
      calls.push(["abort"]);
      return Promise.resolve();
    },
  };
  return { calls, writable };
}

describe("askToWrite", () => {
  it("askToWrite is true only when granted", async () => {
    const asked: unknown[] = [];
    const granted = handle("a.json", {
      requestPermission: (descriptor) => {
        asked.push(descriptor);
        return Promise.resolve("granted");
      },
    });
    const pending = askToWrite(granted);
    expect(asked).toEqual([{ mode: "readwrite" }]);
    await expect(pending).resolves.toBe(true);

    await expect(askToWrite(handle("a.json", { requestPermission: () => Promise.resolve("denied") }))).resolves.toBe(false);
    await expect(askToWrite(handle("a.json", { requestPermission: () => Promise.resolve("prompt") }))).resolves.toBe(false);
    await expect(askToWrite(handle("a.json", { requestPermission: () => Promise.reject(named("SecurityError")) }))).resolves.toBe(false);
    await expect(askToWrite(handle("a.json"))).resolves.toBe(false);
  });
});

describe("writeText", () => {
  it("writeText writes and closes", async () => {
    const { calls, writable } = recorder();
    await writeText(handle("a.json", { createWritable: () => Promise.resolve(writable) }), "{\"kind\":1}");
    expect(calls).toEqual([["write", "{\"kind\":1}"], ["close"]]);
  });

  it("writeText aborts and rejects when the write fails", async () => {
    const { calls, writable } = recorder(true);
    await expect(writeText(handle("a.json", { createWritable: () => Promise.resolve(writable) }), "{}")).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
    expect(calls).toEqual([["write", "{}"], ["abort"]]);
  });

  it("writeText aborts and rejects with the close's error when the close fails", async () => {
    const { calls, writable } = recorder();
    const failing: Writable = {
      ...writable,
      close: () => {
        calls.push(["close"]);
        return Promise.reject(named("NotAllowedError"));
      },
    };
    await expect(writeText(handle("a.json", { createWritable: () => Promise.resolve(failing) }), "{}")).rejects.toMatchObject({
      name: "NotAllowedError",
    });
    expect(calls).toEqual([["write", "{}"], ["close"], ["abort"]]);
  });

  it("writeText keeps the write's error when abort throws at once", async () => {
    const { writable } = recorder(true);
    const throwing: Writable = {
      ...writable,
      abort: () => {
        throw named("InvalidStateError");
      },
    };
    await expect(writeText(handle("a.json", { createWritable: () => Promise.resolve(throwing) }), "{}")).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
  });

  it("writeText rejects without createWritable", async () => {
    await expect(writeText(handle("a.json"), "{}")).rejects.toThrow();
  });
});

describe("showSavePicker", () => {
  it("uses the save picker only where it is a function", () => {
    expect(hasSavePicker({ showSaveFilePicker: () => Promise.resolve(handle("a.json")) })).toBe(true);
    expect(hasSavePicker({ showSaveFilePicker: undefined })).toBe(false);
    expect(hasSavePicker({})).toBe(false);
  });

  it("asks for a JSON file with the suggested name and returns its handle", async () => {
    const calls: unknown[] = [];
    const picked = handle("Plan.rev2.urlaub.json");
    const scope = {
      showSaveFilePicker: (options: unknown) => {
        calls.push(options);
        return Promise.resolve(picked);
      },
    };
    await expect(showSavePicker(scope, "Plan.rev2.urlaub.json", "restlos files")).resolves.toBe(picked);
    expect(calls).toEqual([
      { suggestedName: "Plan.rev2.urlaub.json", types: [{ description: "restlos files", accept: { "application/json": [".json"] } }] },
    ]);
  });

  it("treats a cancelled save picker as no file and rejects on other errors", async () => {
    const cancelled = { showSaveFilePicker: () => Promise.reject(named("AbortError")) };
    await expect(showSavePicker(cancelled, "a.json", "")).resolves.toBeUndefined();
    const denied = { showSaveFilePicker: () => Promise.reject(named("SecurityError")) };
    await expect(showSavePicker(denied, "a.json", "")).rejects.toMatchObject({ name: "SecurityError" });
  });
});

describe("download", () => {
  it("download clicks a link with the name and a Blob URL of text or bytes, and revokes the URL later", async () => {
    const events: string[] = [];
    const blobs: BlobLike[] = [];
    const timers: { readonly run: () => void; readonly ms: number }[] = [];
    const revoked: string[] = [];
    const anchor: AnchorLike = {
      href: "",
      download: "",
      click: () => events.push(`click ${anchor.href} ${anchor.download}`),
      remove: () => events.push("remove"),
    };
    const scope: DownloadScope = {
      document: {
        createElement: () => anchor,
        body: { append: () => events.push("append") },
      },
      URL: {
        createObjectURL: (blob) => {
          blobs.push(blob as BlobLike);
          return "blob:fake";
        },
        revokeObjectURL: (url) => revoked.push(url),
      },
      setTimeout: (run, ms) => timers.push({ run, ms }),
    };

    download(scope, "{\"kind\":1}", "Plan.urlaub.json", JSON_TYPE);

    expect(anchor.download).toBe("Plan.urlaub.json");
    expect(anchor.href).toBe("blob:fake");
    expect(events).toEqual(["append", "click blob:fake Plan.urlaub.json", "remove"]);
    expect(blobs).toHaveLength(1);
    expect(blobs[0]?.type).toBe("application/json");
    expect(await blobs[0]?.text()).toBe("{\"kind\":1}");

    expect(revoked).toEqual([]);
    expect(timers.map((timer) => timer.ms)).toEqual([60_000]);
    timers[0]?.run();
    expect(revoked).toEqual(["blob:fake"]);

    download(scope, "BEGIN", "Urlaub_2027.ics", "text/calendar;charset=utf-8");
    expect(blobs[1]?.type).toBe("text/calendar;charset=utf-8");

    download(scope, Uint8Array.of(0x50, 0x4b, 0x03, 0x04, 0xff), "Urlaub_2027.zip", "application/zip");
    expect(blobs[2]?.type).toBe("application/zip");
    expect([...new Uint8Array(await blobs[2]!.arrayBuffer())]).toEqual([0x50, 0x4b, 0x03, 0x04, 0xff]);
  });
});
