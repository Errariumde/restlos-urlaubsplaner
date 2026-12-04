// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { CopyRow } from "../../../src/ui/recovery/list.ts";
import type { Discarded } from "../../../src/ui/recovery/copies.ts";
import type { ExportedCopy, FoundCopies, RefusedCopy } from "../../../src/ui/recovery/recovery.svelte.ts";
import { RestoreList, type CopyNote, type ListedCopy, type ListMessage } from "../../../src/ui/recovery/restore-list.svelte.ts";
import { settle } from "./fakes.ts";

const row = (copyId: string, kind: CopyRow["kind"] = "unsaved", digest = "1"): CopyRow => ({
  copyId, kind, name: copyId, time: 1, rawTime: 1, id: "id", revision: 2, neverSaved: false, baseDownloaded: kind === "downloaded", digest, exportable: true,
});
const U = (id: string): CopyRow => row(id);
const D = (id: string): CopyRow => row(id, "downloaded");
const X = (id: string): CopyRow => row(id, "damaged");
const note: CopyNote = { newest: 5, date: 20_000, how: "saved" };

function setup(rows: readonly CopyRow[] = [], held = false) {
  const page = { rows, held, now: 0, state: "true on", lost: false, hidden: false, busy: false, restoring: false, at: undefined as { readonly row: string } | "part" | undefined };
  let looks = 0;
  let gate: Promise<void> = Promise.resolve();
  let fail = false;
  let settled: Promise<void> = Promise.resolve();
  let freed: Promise<void> = Promise.resolve();
  const refused = new Map<string, RefusedCopy>();
  const frames: (() => void)[] = [];
  let timers: { at: number; run: () => void }[] = [];
  const discarded: string[][] = [];
  let discard: () => Promise<Discarded> = () => Promise.resolve({ discarded: 1, kept: 0, failed: 0 });
  let exporting: Promise<void> = Promise.resolve();
  let exported: ExportedCopy | "gone" | "unavailable" = { name: "restlos-a.json", text: "{}" };
  const downloads: ExportedCopy[] = [];
  const list = new RestoreList({
    look: async (): Promise<FoundCopies> => {
      looks += 1;
      const found = { rows: page.rows, held: page.held };
      await gate;
      if (fail) throw new Error("look");
      return found;
    },
    state: () => page.state,
    lost: () => page.lost,
    settled: () => settled,
    freed: () => freed,
    note: ({ copyId }) => Promise.resolve(copyId === "noted" ? note : undefined),
    refused: () => refused,
    restoring: () => page.restoring,
    busy: () => page.busy,
    discard: (copies) => {
      discarded.push(copies.map(({ copyId, digest }) => `${copyId} ${digest}`));
      return discard();
    },
    export: async () => {
      await exporting;
      return exported;
    },
    download: (file) => void downloads.push(file),
    at: () => page.at,
    hidden: () => page.hidden,
    frame: (run) => void frames.push(run),
    now: () => page.now,
    later: (ms, run) => {
      const timer = { at: page.now + ms, run };
      timers.push(timer);
      return () => (timers = timers.filter((other) => other !== timer));
    },
  });
  const shown = async (): Promise<void> => {
    await list.show();
    await settle();
  };
  const read = async (now: readonly CopyRow[], isHeld = page.held): Promise<void> => {
    page.rows = now;
    page.held = isHeld;
    await list.read();
    await settle();
  };
  return {
    list, page, refused, discarded, downloads, shown, read,
    looks: () => looks,
    waits: (): (() => void) => {
      let go = (): void => undefined;
      gate = new Promise((resolve) => (go = resolve));
      return go;
    },
    fails: (on: boolean) => (fail = on),
    leaves: (): (() => void) => {
      let go = (): void => undefined;
      settled = new Promise((resolve) => (go = resolve));
      return go;
    },
    frees: (): (() => void) => {
      let go = (): void => undefined;
      freed = new Promise((resolve) => (go = resolve));
      return go;
    },
    onDiscard: (answer: typeof discard) => (discard = answer),
    exports: (): (() => void) => {
      let go = (): void => undefined;
      exporting = new Promise((resolve) => (go = resolve));
      return go;
    },
    onExport: (answer: typeof exported) => (exported = answer),
    frame: () => frames.splice(0).forEach((run) => run()),
    pass: async (ms: number): Promise<void> => {
      page.now += ms;
      for (const timer of timers.filter(({ at }) => at <= page.now)) {
        timers = timers.filter((other) => other !== timer);
        timer.run();
      }
      await settle();
    },
    timers: () => timers.map(({ at }) => at),
  };
}
/** What is due, and what the status line says: one message, or several. */
const one = (messages: readonly ListMessage[]): ListMessage | readonly ListMessage[] | undefined => (messages.length > 1 ? messages : messages[0]);
const due = (list: RestoreList) => one(list.due);
const said = (list: RestoreList) => one(list.messages);
const ids = (copies: readonly ListedCopy[]): string[] => copies.map(({ row: { copyId } }) => copyId);

describe("what shows", () => {
  it("without copies nothing is said or shown", async () => {
    const { list, shown, timers, looks } = setup();
    await shown();
    expect([list.section, list.downloads, due(list), list.focus, timers(), looks()]).toEqual([[], [], undefined, undefined, [], 1]);
  });

  it("unsaved and unreadable copies together above, two of them, and the downloads apart", async () => {
    const { list, shown } = setup([U("a"), D("d"), X("x"), U("b"), row("n", "newer"), D("e")]);
    await shown();
    expect(ids(list.section)).toEqual(["a", "x", "b", "n"]);
    expect(ids(list.shown)).toEqual(["a", "x"]);
    expect(ids(list.downloads)).toEqual(["d", "e"]);
    expect(list.unsaved).toBe(2);
    expect(list.open).toBe(false);
    list.toggle();
    expect(list.open).toBe(true);
    list.showAll();
    expect(ids(list.shown)).toEqual(["a", "x", "b", "n"]);
    expect(list.focus).toEqual({ to: { row: "b" }, lost: false });
  });

  it("a row has the record's note", async () => {
    const { list, shown } = setup([U("noted"), U("a")]);
    await shown();
    expect(list.section.map((copy) => copy.note)).toEqual([note, undefined]);
  });

  it("a refused copy is unreadable, and a refused download goes to the section", async () => {
    const { list, shown, refused } = setup([U("a"), U("b"), D("d")]);
    refused.set("a", "newer").set("d", "damaged");
    await shown();
    expect(list.section.map(({ row: { copyId }, kind }) => `${copyId} ${kind}`)).toEqual(["a newer", "b unsaved", "d damaged"]);
    expect(list.unsaved).toBe(1);
    expect(list.downloads).toEqual([]);
  });

  it("gone with the screen", async () => {
    const { list, shown, timers, looks, page, read } = setup([U("a")], true);
    await shown();
    list.showAll();
    list.ask(list.section[0]!);
    list.hide();
    expect([list.section, due(list), list.focus, list.question, timers()]).toEqual([[], undefined, undefined, undefined, []]);
    await read([U("a")]);
    expect(looks()).toBe(1);
    page.rows = [U("a"), U("b"), U("c")];
    await shown();
    expect(ids(list.shown)).toEqual(["a", "b"]);
    expect(due(list)).toEqual({ kind: "unsaved", count: 3 });
  });

  it("a read of the screen before shows nothing on this one", async () => {
    const { list, shown, waits, page } = setup([U("a")]);
    const go = waits();
    const first = list.show();
    await settle();
    list.hide();
    page.rows = [U("b")];
    const second = shown();
    go();
    await first;
    await second;
    expect(ids(list.section)).toEqual(["b"]);
  });
});

describe("when it is read", () => {
  it("once per showing, after the plan that left has settled", async () => {
    const { list, leaves, looks, shown } = setup([U("a")]);
    const go = leaves();
    const showing = shown();
    void list.show();
    await settle();
    expect(looks()).toBe(0);
    go();
    await showing;
    expect(looks()).toBe(1);
    expect(ids(list.section)).toEqual(["a"]);
  });

  it("at 1, 3 and 10 s while a copy is held, and no longer", async () => {
    const { shown, pass, looks, list, page, timers } = setup([], true);
    await shown();
    expect(timers()).toEqual([1000]);
    await pass(1000);
    expect([looks(), timers()]).toEqual([2, [3000]]);
    page.rows = [U("a")];
    page.held = false;
    await pass(2000);
    expect([looks(), timers()]).toEqual([3, []]);
    expect(ids(list.section)).toEqual(["a"]);
    expect(due(list)).toEqual({ kind: "unsaved", count: 1 });
  });

  it("at 10 s for the last time", async () => {
    const { shown, pass, looks, timers } = setup([], true);
    await shown();
    for (const ms of [1000, 2000, 7000, 60_000]) await pass(ms);
    expect([looks(), timers()]).toEqual([4, []]);
  });

  it("also while the plan that left never settles", async () => {
    const { list, leaves, pass, looks } = setup([U("a")]);
    leaves();
    void list.show();
    await settle();
    await pass(1000);
    expect(looks()).toBe(1);
    expect(ids(list.section)).toEqual(["a"]);
  });

  it("a held copy found later counts from the showing", async () => {
    const { shown, read, page, timers } = setup();
    await shown();
    page.now = 2500;
    await read([], true);
    expect(timers()).toEqual([3000]);
    page.now = 20_000;
    await read([], true);
    expect(timers()).toEqual([]);
  });

  it("when another tab says so, but not hidden", async () => {
    const { list, shown, looks, page } = setup();
    await shown();
    page.hidden = true;
    list.othersChanged();
    await settle();
    expect(looks()).toBe(1);
    page.hidden = false;
    list.othersChanged();
    await settle();
    expect(looks()).toBe(2);
  });

  it("when the storage or the switch changed since", async () => {
    const { list, shown, looks, page } = setup([U("a")]);
    list.stateChanged();
    await shown();
    list.stateChanged();
    await settle();
    expect(looks()).toBe(1);
    page.state = "true off";
    page.rows = [];
    list.stateChanged();
    await settle();
    expect([looks(), list.section]).toEqual([2, []]);
  });

  it("one read at a time, and one more for what came meanwhile", async () => {
    const { list, shown, looks, waits } = setup([U("a")]);
    await shown();
    const go = waits();
    const reads = [list.read(), list.read(), list.read()];
    await settle();
    expect(looks()).toBe(2);
    go();
    await Promise.all(reads);
    await settle();
    expect(looks()).toBe(3);
  });

  it("what can't be read leaves the rows, unless the storage is lost", async () => {
    const { list, shown, fails, page, read } = setup([U("a")]);
    await shown();
    fails(true);
    await read([]);
    expect(ids(list.section)).toEqual(["a"]);
    page.lost = true;
    await read([]);
    expect(list.section).toEqual([]);
  });

  it("not while a copy is being restored, but after, once it is free", async () => {
    const { list, shown, page, looks, read, frees } = setup([U("a")]);
    await shown();
    list.restores(U("a"));
    page.restoring = true;
    await read([]);
    expect([looks(), ids(list.section)]).toEqual([1, ["a"]]);
    page.restoring = false;
    const go = frees();
    list.restoreEnded();
    await settle();
    expect(looks()).toBe(1);
    page.rows = [U("a")];
    go();
    await settle();
    expect([looks(), ids(list.section)]).toEqual([2, ["a"]]);
  });

  it("a read that ran into a restore is dropped", async () => {
    const { list, shown, page, waits, looks } = setup([U("a")]);
    await shown();
    const go = waits();
    page.rows = [];
    const reading = list.read();
    await settle();
    list.restores(U("a"));
    page.restoring = true;
    go();
    await reading;
    expect(ids(list.section)).toEqual(["a"]);
    page.restoring = false;
    page.rows = [U("a")];
    list.restoreEnded();
    await settle();
    expect([looks(), ids(list.section)]).toEqual([3, ["a"]]);
  });

  it("nothing moves under a pressed pointer, nor before its click", async () => {
    const { list, shown, read, frame } = setup();
    await shown();
    list.pointer(true);
    await read([U("a")]);
    expect(list.section).toEqual([]);
    list.pointer(false);
    expect(list.section).toEqual([]);
    frame();
    expect(ids(list.section)).toEqual(["a"]);
    expect(due(list)).toEqual({ kind: "unsaved", count: 1 });
  });

  it("what waited for the pointer whose click restores is read again", async () => {
    const { list, shown, read, page, frame } = setup([U("a")]);
    await shown();
    list.pointer(true);
    await read([]);
    list.pointer(false);
    list.restores(U("a"));
    page.restoring = true;
    frame();
    expect(ids(list.section)).toEqual(["a"]);
  });
});

describe("what waited for the pointer is read again", () => {
  it("after an export", async () => {
    const { list, shown, read, frame } = setup([U("a"), X("x")]);
    await shown();
    list.pointer(true);
    await read([X("x")]);
    list.pointer(false);
    const exporting = list.export(X("x"));
    frame();
    await exporting;
    await settle();
    expect(ids(list.section)).toEqual(["x"]);
  });

  it("after a cancelled question whether to turn the copies off", async () => {
    const { list, shown, read, frame } = setup([U("a"), U("b")]);
    await shown();
    list.pointer(true);
    await read([U("b")]);
    list.pointer(false);
    list.offBegins();
    frame();
    await list.offEnded();
    await settle();
    expect(ids(list.section)).toEqual(["b"]);
  });

  it("nothing is read that didn't wait", async () => {
    const { list, shown, looks } = setup([U("a")]);
    await shown();
    list.offBegins();
    await list.offEnded();
    await settle();
    expect(looks()).toBe(1);
  });
});

describe("the status line", () => {
  it("says how many are unsaved, once due, and again only for a new one", async () => {
    const { list, shown, read } = setup([U("a"), X("x"), D("d")]);
    await shown();
    expect([said(list), due(list)]).toEqual([undefined, { kind: "unsaved", count: 1 }]);
    list.tell();
    expect([said(list), list.messageCount, due(list)]).toEqual([{ kind: "unsaved", count: 1 }, 1, undefined]);
    await read([U("a"), X("x")]);
    expect(due(list)).toBeUndefined();
    expect(said(list)).toEqual({ kind: "unsaved", count: 1 });
    await read([U("b"), U("a")]);
    expect(due(list)).toEqual({ kind: "unsaved", count: 2 });
  });

  it("nothing for downloads and unreadable ones", async () => {
    const { list, shown } = setup([X("x"), D("d"), row("n", "newer")]);
    await shown();
    expect(due(list)).toBeUndefined();
  });

  it("a count that isn't true any more goes without a word", async () => {
    const { list, shown, read } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    await read([U("a")]);
    expect([said(list), due(list)]).toEqual([undefined, undefined]);
  });

  it("a press empties it, and counts only while nothing else is going on", async () => {
    const { list, shown, page } = setup([U("a")]);
    await shown();
    list.tell();
    page.busy = true;
    expect(list.press()).toBe(false);
    page.busy = false;
    page.restoring = true;
    expect(list.press()).toBe(false);
    page.restoring = false;
    expect(said(list)).toBeDefined();
    expect(list.press()).toBe(true);
    expect(said(list)).toBeUndefined();
  });
});

describe("a row that goes", () => {
  it("leaves the focus where it is, when that isn't in it", async () => {
    const { list, shown, read, page } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    await read([U("b")]);
    expect([list.focus, due(list)]).toEqual([undefined, undefined]);
    page.at = { row: "b" };
    await read([U("b"), U("a")]);
    expect(list.focus).toEqual({ to: { row: "b" }, lost: true });
  });

  it.each([["a", "b"], ["b", "c"], ["c", "b"]])("with the focus in %s: it goes to %s", async (gone, to) => {
    const { list, shown, read, page } = setup([U("a"), U("b"), U("c")]);
    await shown();
    list.showAll();
    list.tell();
    page.at = { row: gone };
    await read([U("a"), U("b"), U("c")].filter(({ copyId }) => copyId !== gone));
    expect(list.focus).toEqual({ to: { row: to }, lost: false });
    expect(due(list)).toEqual({ kind: "gone" });
  });

  it("the second of three passes it to the third, which shows now", async () => {
    const { list, shown, read, page } = setup([U("a"), U("b"), U("c")]);
    await shown();
    page.at = { row: "b" };
    await read([U("a"), U("c")]);
    expect(list.focus).toEqual({ to: { row: "c" }, lost: false });
  });

  it("the last one passes it to the heading, also the last download beside the section", async () => {
    const { list, shown, read, page } = setup([U("a"), D("d")]);
    await shown();
    list.toggle();
    page.at = { row: "d" };
    await read([U("a")]);
    expect(list.focus).toEqual({ to: "heading", lost: false });
  });

  it("another part of the list with the focus: the heading takes it, if it is lost", async () => {
    const { list, shown, read, page } = setup([D("d")]);
    await shown();
    page.at = "part";
    await read([]);
    expect([list.focus, due(list)]).toEqual([{ to: "heading", lost: true }, undefined]);
  });

  it("a row with the focus stays in view when newer ones come", async () => {
    const { list, shown, read, page } = setup([U("a"), U("b"), U("c")]);
    await shown();
    page.at = { row: "b" };
    await read([U("new"), U("a"), U("b"), U("c")]);
    expect(ids(list.shown)).toContain("b");
  });
});

describe("the restore", () => {
  it("gone: the list is read again, the next row takes the focus, the status says so", async () => {
    const { list, shown, page, looks } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    list.restores(U("a"));
    page.rows = [U("b")];
    await list.failed(U("a"), "gone");
    expect([looks(), ids(list.section)]).toEqual([2, ["b"]]);
    expect([list.focus, due(list)]).toEqual([{ to: { row: "b" }, lost: false }, { kind: "gone" }]);
  });

  it("changed elsewhere: the row stays with its new content", async () => {
    const { list, shown, page } = setup([U("a")]);
    await shown();
    list.tell();
    page.rows = [row("a", "unsaved", "2")];
    await list.failed(U("a"), "gone");
    expect(list.section[0]?.row.digest).toBe("2");
    expect([list.focus, due(list)]).toEqual([{ to: { row: "a" }, lost: true }, { kind: "gone" }]);
  });

  it("unavailable: the status says so, and nothing changes", async () => {
    const { list, shown, looks } = setup([U("a")]);
    await shown();
    list.tell();
    await list.failed(U("a"), "unavailable");
    expect([looks(), due(list), list.focus]).toEqual([1, { kind: "unavailable" }, undefined]);
  });

  it("a refused download takes the focus in the section, also behind the first two", async () => {
    const { list, shown, refused } = setup([U("a"), U("b"), D("d")]);
    await shown();
    list.restores(D("d"));
    refused.set("d", "damaged");
    list.restoreEnded();
    expect(ids(list.shown)).toContain("d");
    expect(list.focus).toEqual({ to: { row: "d" }, lost: false });
  });

  it("refused in the section: the dialog's focus return is enough", async () => {
    const { list, shown, refused } = setup([U("a")]);
    await shown();
    list.restores(U("a"));
    refused.set("a", "damaged");
    list.restoreEnded();
    expect(list.focus).toBeUndefined();
  });
});

describe("discarding", () => {
  it("asks for each kind, and Cancel keeps all", async () => {
    const { list, shown, discarded } = setup([U("a"), X("x"), row("n", "newer"), D("d"), D("e")]);
    await shown();
    for (const copy of [...list.section, ...list.downloads]) {
      list.ask(copy);
      const kind = copy.kind === "unsaved" || copy.kind === "downloaded" ? copy.kind : "unreadable";
      expect(list.question).toEqual({ kind, rows: [copy.row] });
      list.cancel();
      expect(list.question).toBeUndefined();
    }
    list.askAll();
    expect(list.question).toEqual({ kind: "all", rows: [D("d"), D("e")] });
    list.cancel();
    expect(discarded).toEqual([]);
  });

  it("deletes the copy as its row showed it; the next row takes the focus", async () => {
    const { list, shown, page, discarded } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    list.ask(list.section[0]!);
    page.rows = [U("b")];
    await list.confirm();
    expect(discarded).toEqual([["a 1"]]);
    expect([list.question, list.focus, due(list)]).toEqual([undefined, { to: { row: "b" }, lost: false }, { kind: "discarded", count: 1, kept: 0, failed: 0 }]);
  });

  it.each([[{ discarded: 0, kept: 1, failed: 0 }], [{ discarded: 0, kept: 0, failed: 0 }]])("held, changed or gone: %o", async (answer) => {
    const { list, shown, onDiscard, page } = setup([U("a")]);
    await shown();
    list.ask(list.section[0]!);
    onDiscard(() => Promise.resolve(answer));
    page.rows = [];
    await list.confirm();
    expect([list.focus, due(list)]).toEqual([{ to: "heading", lost: false }, { kind: "gone" }]);
  });

  it("failed: the row stays, and the status says so", async () => {
    const { list, shown, onDiscard, looks } = setup([U("a")]);
    await shown();
    list.tell();
    list.ask(list.section[0]!);
    onDiscard(() => Promise.reject(new Error("no")));
    await list.confirm();
    expect([list.question, ids(list.section), due(list), looks()]).toEqual([undefined, ["a"], { kind: "unavailable" }, 1]);
  });

  it("all: some stay, and the button of the downloads takes the focus", async () => {
    const { list, shown, onDiscard, page, discarded } = setup([D("d"), D("e"), D("f")]);
    await shown();
    list.askAll();
    // One that came after the question isn't deleted.
    page.rows = [D("e"), D("new")];
    onDiscard(() => Promise.resolve({ discarded: 2, kept: 1, failed: 0 }));
    await list.confirm();
    expect(discarded).toEqual([["d 1", "e 1", "f 1"]]);
    expect([list.focus, due(list)]).toEqual([{ to: "downloads", lost: false }, { kind: "discarded", count: 2, kept: 1, failed: 0 }]);
    list.askAll();
    page.rows = [];
    await list.confirm();
    expect(list.focus).toEqual({ to: "heading", lost: false });
  });

  it("while it deletes, it can't be cancelled, confirmed again or read into", async () => {
    const { list, shown, onDiscard, discarded, page, looks } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    list.ask(list.section[0]!);
    let end: (answer: Discarded) => void = () => undefined;
    onDiscard(() => new Promise((resolve) => (end = resolve)));
    const confirming = list.confirm();
    list.cancel();
    void list.confirm();
    page.rows = [U("b")];
    void list.read();
    await settle();
    expect([list.deleting, list.question !== undefined, discarded.length, looks()]).toEqual([true, true, 1, 1]);
    end({ discarded: 1, kept: 0, failed: 0 });
    await confirming;
    await settle();
    expect([list.deleting, list.question, looks()]).toEqual([false, undefined, 2]);
    expect(due(list)).toEqual({ kind: "discarded", count: 1, kept: 0, failed: 0 });
  });

  it("a question whose copy goes is closed, with the status and the focus of its row", async () => {
    const { list, shown, read } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    list.ask(list.section[0]!);
    await read([U("b")]);
    expect([list.question, list.focus, due(list)]).toEqual([undefined, { to: { row: "b" }, lost: false }, { kind: "gone" }]);
  });

  it("a question about all stays while one of them is there", async () => {
    const { list, shown, read } = setup([D("d"), D("e")]);
    await shown();
    list.askAll();
    await read([D("e")]);
    expect(list.question?.rows).toHaveLength(2);
    await read([D("new")]);
    expect([list.question, list.focus]).toEqual([undefined, { to: "downloads", lost: false }]);
  });

  it("the screen that goes meanwhile hears nothing of it", async () => {
    const { list, shown } = setup([U("a")]);
    await shown();
    list.ask(list.section[0]!);
    const confirming = list.confirm();
    list.hide();
    await confirming;
    expect([due(list), list.focus, list.question, list.deleting]).toEqual([undefined, undefined, undefined, false]);
  });
});

describe("as a file", () => {
  it("downloads it and says so; the focus stays", async () => {
    const { list, shown, downloads } = setup([X("x")]);
    await shown();
    await list.export(X("x"));
    expect(downloads).toEqual([{ name: "restlos-a.json", text: "{}" }]);
    expect([due(list), list.focus, ids(list.section)]).toEqual([{ kind: "exported", name: "restlos-a.json" }, undefined, ["x"]]);
  });

  it("gone or unavailable", async () => {
    const { list, shown, onExport, page, downloads } = setup([X("x")]);
    await shown();
    list.tell();
    onExport("unavailable");
    await list.export(X("x"));
    expect(due(list)).toEqual({ kind: "unavailable" });
    list.tell();
    onExport("gone");
    page.rows = [];
    await list.export(X("x"));
    expect([due(list), list.focus, downloads]).toEqual([{ kind: "gone" }, { to: "heading", lost: false }, []]);
  });
});

describe("off", () => {
  it.each([["off", "off"], ["newer", "offNewer"]] as const)("%s: no rows, the heading and the status", async (how, kind) => {
    const { list, shown, page } = setup([U("a"), D("d")]);
    await shown();
    list.offBegins();
    page.rows = [];
    page.state = "true off";
    await list.offEnded(how);
    expect([list.section, list.downloads, list.focus, due(list)]).toEqual([[], [], { to: "heading", lost: false }, { kind }]);
  });

  it("failed", async () => {
    const { list, shown } = setup([U("a")]);
    await shown();
    list.tell();
    list.offBegins();
    await list.offEnded("failed");
    expect(due(list)).toEqual({ kind: "offFailed" });
  });

  it("its question, and the count before it, hold up reads and presses; then a due one runs", async () => {
    const { list, shown, read, looks, page } = setup([U("a")]);
    await shown();
    list.offBegins();
    await read([]);
    page.state = "true off";
    list.stateChanged();
    await settle();
    expect([looks(), ids(list.section), list.press()]).toEqual([1, ["a"], false]);
    await list.offEnded();
    await settle();
    expect([looks(), list.section, list.press()]).toEqual([2, [], true]);
  });

  it("a read that ran into the question is dropped", async () => {
    const { list, shown, waits, page } = setup([U("a")]);
    await shown();
    const go = waits();
    page.rows = [];
    const reading = list.read();
    await settle();
    list.offBegins();
    go();
    await reading;
    expect(ids(list.section)).toEqual(["a"]);
  });
});

describe("an export", () => {
  it("is busy until its lock is free: no second press, no read, then a due one", async () => {
    const { list, shown, exports, read, looks, downloads } = setup([X("x")]);
    await shown();
    const go = exports();
    expect(list.press()).toBe(true);
    const exporting = list.export(X("x"));
    expect(list.press()).toBe(false);
    await read([]);
    expect([looks(), ids(list.section)]).toEqual([1, ["x"]]);
    await read([X("x")]);
    go();
    await exporting;
    await settle();
    expect([looks(), ids(list.section), downloads.length, list.press()]).toEqual([2, ["x"], 1, true]);
  });

  it("drops a read that ran before it", async () => {
    const { list, shown, waits, page, looks } = setup([X("x")]);
    await shown();
    const go = waits();
    page.rows = [];
    const reading = list.read();
    await settle();
    page.rows = [X("x")];
    await list.export(X("x"));
    go();
    await reading;
    await settle();
    expect([looks(), ids(list.section)]).toEqual([3, ["x"]]);
  });
});

describe("the storage lost", () => {
  const loses = (page: ReturnType<typeof setup>["page"]): void => {
    page.state = "false on";
    page.lost = true;
    page.rows = [];
  };

  it.each(["discard", "restore", "export"])("at a %s: only that it didn't work", async (what) => {
    const { list, page, shown, onDiscard, onExport } = setup([U("a"), D("d"), X("x")]);
    await shown();
    list.tell();
    page.at = { row: "a" };
    loses(page);
    if (what === "discard") {
      list.ask(list.section[0]!);
      onDiscard(() => Promise.reject(new Error("no")));
      await list.confirm();
    } else if (what === "export") {
      onExport("unavailable");
      await list.export(X("x"));
    } else await list.failed(U("a"), "unavailable");
    list.stateChanged();
    await settle();
    expect([list.section, list.downloads, list.focus, due(list)]).toEqual([[], [], { to: "heading", lost: false }, { kind: "unavailable" }]);
  });

  it("while a question shows: it closes, and the status says that it didn't work", async () => {
    const { list, page, shown } = setup([U("a")]);
    await shown();
    list.tell();
    list.ask(list.section[0]!);
    loses(page);
    list.stateChanged();
    await settle();
    expect([list.question, list.focus, due(list)]).toEqual([undefined, { to: "heading", lost: false }, { kind: "unavailable" }]);
  });

  it("with the focus in a row and nothing pressed: nothing is said", async () => {
    const { list, page, shown } = setup([U("a")]);
    await shown();
    list.tell();
    page.at = { row: "a" };
    loses(page);
    list.stateChanged();
    await settle();
    expect([list.focus, due(list)]).toEqual([{ to: "heading", lost: false }, undefined]);
  });

  it.each([["failed", "offFailed"], ["unavailable", "unavailable"]] as const)("the question whether to turn the copies off ends as %s", async (how, kind) => {
    const { list, page, shown } = setup([U("a")]);
    await shown();
    list.tell();
    list.offBegins();
    loses(page);
    list.stateChanged();
    void list.offEnded(how);
    await settle();
    expect([list.section, due(list)]).toEqual([[], { kind }]);
  });
});

describe("several at once", () => {
  it("the storage lost during an export that then fails: the rows go", async () => {
    const { list, shown, exports, onExport, page, looks } = setup([X("x")]);
    await shown();
    const go = exports();
    onExport("unavailable");
    const exporting = list.export(X("x"));
    page.state = "false on";
    page.lost = true;
    page.rows = [];
    list.stateChanged();
    go();
    await exporting;
    await settle();
    expect([looks(), list.section, due(list)]).toEqual([2, [], { kind: "unavailable" }]);
  });

  it.each([["off", "off"], ["newer", "offNewer"]] as const)("the question opens, the state changes and it ends as %s, all in one step", async (how, kind) => {
    const { list, shown, page, looks } = setup([U("a")]);
    await shown();
    list.tell();
    list.offBegins();
    page.rows = [];
    page.state = "true off";
    list.stateChanged();
    void list.offEnded(how);
    await settle();
    expect([looks(), list.section, due(list)]).toEqual([2, [], { kind }]);
  });

  it("an end in the same step as a read, before and after it", async () => {
    const { list, shown, page } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    page.rows = [U("b")];
    void list.read();
    void list.failed(U("a"), "gone");
    await settle();
    expect([ids(list.section), due(list), list.focus?.to]).toEqual([["b"], { kind: "gone" }, { row: "b" }]);
    list.tell();
    list.focused();
    page.rows = [];
    void list.failed(U("b"), "gone");
    void list.read();
    await settle();
    expect([list.section, due(list), list.focus?.to]).toEqual([[], { kind: "gone" }, "heading"]);
  });

  it("a read in the very step in which the one before ends is made", async () => {
    const { list, shown, read, looks, page } = setup([U("a")]);
    await shown();
    for (let wait = 0; wait < 12; wait += 1) {
      const before = looks();
      void list.read();
      for (let i = 0; i < wait; i += 1) await Promise.resolve();
      page.rows = [U("a"), U(`b${String(wait)}`)];
      void list.read();
      await settle();
      expect(ids(list.section), String(wait)).toEqual(ids(list.section).slice(0, 1).concat(`b${String(wait)}`));
      expect(looks()).toBeGreaterThan(before);
    }
    await read([U("a")]);
  });

  it("what a read already removed keeps its focus, and is said", async () => {
    const { list, shown, read, page } = setup([U("a"), U("b")]);
    await shown();
    page.at = { row: "a" };
    list.restores(U("a"));
    await read([U("b")]);
    list.focused();
    list.tell();
    page.at = { row: "b" };
    await list.failed(U("a"), "gone");
    expect([list.focus, due(list)]).toEqual([undefined, { kind: "gone" }]);
  });

  it("a read for what failed and another one are one at a time", async () => {
    const { list, shown, waits, looks, page } = setup([U("a"), U("b")]);
    await shown();
    list.tell();
    const go = waits();
    const reading = list.read();
    await settle();
    page.rows = [U("b")];
    const failed = list.failed(U("a"), "gone");
    await settle();
    expect(looks()).toBe(2);
    go();
    await Promise.all([reading, failed]);
    expect([looks(), ids(list.section), due(list)]).toEqual([3, ["b"], { kind: "gone" }]);
  });

  it("both messages are said, in order; a press empties them", async () => {
    const { list, shown, page } = setup([U("a")]);
    await shown();
    list.tell();
    page.rows = [U("new")];
    await list.failed(U("a"), "gone");
    expect(due(list)).toEqual([{ kind: "gone" }, { kind: "unsaved", count: 1 }]);
    await list.read();
    expect(list.due).toHaveLength(2);
    list.tell();
    expect(said(list)).toEqual([{ kind: "gone" }, { kind: "unsaved", count: 1 }]);
    expect(list.due).toEqual([]);
    list.press();
    expect(list.messages).toEqual([]);
  });

  it("messages of other tabs read at once, and then a second apart", async () => {
    const { list, shown, looks, page, pass } = setup([U("a")]);
    await shown();
    for (let i = 0; i < 5; i += 1) list.othersChanged();
    await settle();
    expect(looks()).toBe(2);
    await pass(999);
    list.othersChanged();
    expect(looks()).toBe(2);
    page.rows = [U("a"), U("b")];
    await pass(1);
    expect([looks(), due(list)]).toEqual([3, { kind: "unsaved", count: 2 }]);
    await pass(5000);
    expect(looks()).toBe(3);
    list.othersChanged();
    await settle();
    expect(looks()).toBe(4);
    list.othersChanged();
    list.hide();
    await pass(5000);
    expect(looks()).toBe(4);
  });

  it("each read shows what it found, also while more are due", async () => {
    const { list, shown, waits, page } = setup([]);
    await shown();
    const go = waits();
    page.rows = [U("a")];
    const reading = list.read();
    void list.read();
    await settle();
    page.rows = [U("a"), U("b")];
    go();
    await reading;
    expect(ids(list.section)).toEqual(["a", "b"]);
    expect(due(list)).toEqual({ kind: "unsaved", count: 2 });
  });

  it("some deletions failed: said apart from those that are open or changed", async () => {
    const { list, shown, onDiscard } = setup([D("d"), D("e"), D("f")]);
    await shown();
    list.askAll();
    onDiscard(() => Promise.resolve({ discarded: 1, kept: 1, failed: 1 }));
    await list.confirm();
    expect(due(list)).toEqual({ kind: "discarded", count: 1, kept: 1, failed: 1 });
  });
});
