// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { exportOf, isRow, rowOf, sortRows, type CopyRow } from "../../../src/ui/recovery/list.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import { wrap } from "../../../src/ui/storage/records.ts";

/** The tests in Node are type-checked without the DOM types. */
const { structuredClone } = globalThis as unknown as { readonly structuredClone: <T>(value: T) => T };

const A = "1:0123456789abcdef";
const NOW = 1_800_000_000_000;
const DAY = 86_400_000;
const copy: CopyRecord = { id: "plan", text: "{}", revision: 3, fingerprint: A, neverSaved: false, downloaded: false, changed: true, name: "Urlaub 2027", time: NOW - 1000 };
const row = (record: unknown, copyId = "c"): CopyRow => rowOf(copyId, record, NOW);
const of = (changes: Partial<Record<keyof CopyRecord, unknown>>): CopyRow => row(wrap({ ...copy, ...changes }));

describe("rowOf", () => {
  const digest: unknown = expect.any(String);
  const facts = { copyId: "c", digest, name: "Urlaub 2027", time: NOW - 1000, rawTime: NOW - 1000, id: "plan", revision: 3, fingerprint: A, exportable: true };

  it("changes since a base, and since a downloaded one", () => {
    expect(of({})).toEqual({ ...facts, kind: "unsaved", neverSaved: false, baseDownloaded: false });
    expect(of({ downloaded: true })).toEqual({ ...facts, kind: "unsaved", neverSaved: false, baseDownloaded: true });
  });

  it("never saved, and a base whose content isn't known", () => {
    const { fingerprint, ...without } = facts;
    expect(fingerprint).toBe(A);
    expect(of({ neverSaved: true, fingerprint: undefined })).toEqual({ ...without, kind: "unsaved", neverSaved: true, baseDownloaded: false });
  });

  it("an unchanged download", () => {
    expect(of({ downloaded: true, changed: false })).toEqual({ ...facts, kind: "downloaded", neverSaved: false, baseDownloaded: true });
  });

  it("an unchanged copy without a download, which the app never writes, is offered like changes", () => {
    expect(of({ changed: false }).kind).toBe("unsaved");
  });

  it("a newer app's, with what is readable of it", () => {
    const unread = { copyId: "c", digest, kind: "newer", neverSaved: false, baseDownloaded: false, exportable: true };
    expect(row({ ...wrap(copy), schema: 2 })).toEqual({ ...unread, name: "Urlaub 2027", time: NOW - 1000, rawTime: NOW - 1000 });
    expect(row({ schema: 2 })).toEqual({ ...unread, name: "", time: undefined, rawTime: undefined });
  });

  it("a damaged one, with what is readable of it", () => {
    expect(of({ revision: 0 })).toEqual({ copyId: "c", digest, kind: "damaged", name: "Urlaub 2027", time: NOW - 1000, rawTime: NOW - 1000, neverSaved: false, baseDownloaded: false, exportable: true });
    for (const record of [null, 1, "x", [], {}, wrap(null), wrap([]), copy]) expect(row(record)).toMatchObject({ kind: "damaged", exportable: true });
  });

  it.each([
    ["bidi controls and line breaks", "a‮b\nc\u0000", "a-b-c"],
    ["a script", "<script>alert(1)</script>", "script-alert(1)-script"],
    ["a path", "../../etc", "etc"],
    ["nothing usable", "///‮", ""],
    ["empty", "", ""],
    ["the fallback of file names", "restlos", "restlos"],
    ["no text", 1, ""],
    ["an object", { toString: "x" }, ""],
  ])("a name with %s", (_what, name, shown) => {
    expect(of({ name }).name).toBe(shown);
  });

  it("a name of 10 MB, also one of combining marks", () => {
    expect(of({ name: "x".repeat(10_000_000) }).name).toBe("x".repeat(100));
    expect(of({ name: `a${"̖́".repeat(5_000_000)}` }).name.length).toBeLessThanOrEqual(100);
  });

  it.each([
    ["2019", 1_577_836_799_999, undefined],
    ["2020", 1_577_836_800_000, 1_577_836_800_000],
    ["a day ahead", NOW + DAY, NOW + DAY],
    ["more than a day ahead", NOW + DAY + 1, undefined],
    ["negative", -1, undefined],
    ["not a number", NaN, undefined],
    ["endless", Infinity, undefined],
    ["a text", "2027-01-01", undefined],
    ["nothing", undefined, undefined],
    ["an object", {}, undefined],
  ])("a time: %s", (_what, time, shown) => {
    expect(of({ time }).time).toBe(shown);
  });

  it("keeps the stored time only while it is a number, a boolean or a short text", () => {
    expect(of({ time: "x" }).rawTime).toBe("x");
    expect(of({ time: true }).rawTime).toBe(true);
    expect(of({ time: NaN }).rawTime).toBeNaN();
    for (const time of ["x".repeat(101), {}, null, 1n]) expect(of({ time }).rawTime).toBeUndefined();
  });
});

describe("isRow", () => {
  const is = (a: unknown, b: unknown): boolean => isRow(row(a), b);
  const D = { ...copy, downloaded: true, changed: false };

  it("the same content, whatever the app version and the name", () => {
    expect(is(wrap(copy), wrap({ ...copy }))).toBe(true);
    expect(is(wrap(copy), { ...wrap(copy), app: "0.0.1" })).toBe(true);
    for (const value of [1, "x", {}, { schema: 2, value: { text: "a" } }, wrap({ ...copy, time: NaN })]) expect(is(value, structuredClone(value))).toBe(true);
  });

  it.each<[string, object]>([
    ["another time", { time: copy.time + 1 }],
    ["another text", { text: "{ }" }],
    ["another id", { id: "other" }],
    ["another revision", { revision: 4 }],
    ["another fingerprint", { fingerprint: A.replace("f", "0") }],
    ["none", { fingerprint: undefined }],
    ["saved or not", { neverSaved: true }],
    ["downloaded", { downloaded: !copy.downloaded }],
    ["changed", { changed: false }],
    ["damaged by now", { revision: 0 }],
  ])("not a copy with %s at the same time", (_what, changes) => {
    expect(is(wrap(copy), wrap({ ...copy, ...changes }))).toBe(false);
    expect(is(wrap(D), wrap({ ...D, revision: 4, text: "{4}" }))).toBe(false);
  });

  it("not one that is gone or a newer app's by now", () => {
    expect(is(wrap(copy), undefined)).toBe(false);
    expect(is(wrap(copy), { ...wrap(copy), schema: 2 })).toBe(false);
  });

  it.each<[string, unknown, unknown]>([
    ["a newer app's text", { schema: 2, value: { text: "a" } }, { schema: 2, value: { text: "b" } }],
    ["a type", { a: 1 }, { a: "1" }],
    ["a key", { a: 1 }, { b: 1 }],
    ["where a list ends", { a: [1], b: 2 }, { a: [1, 2], b: [] }],
    ["no list", [], {}],
    ["nothing", { a: null }, { a: undefined }],
    ["no number", { a: NaN }, { a: Infinity }],
    ["zero's sign", { a: 0 }, { a: -0 }],
  ])("not an unreadable record that differs in %s", (_what, a, b) => {
    expect(is(a, b)).toBe(false);
  });

  it("without a digest, one with the same bounded summary", () => {
    const map = (time: number) => wrap({ ...copy, revision: 0, time, more: new Map([[1, 2]]) });
    expect(is(map(1), map(1))).toBe(true);
    expect(is(map(1), map(2))).toBe(false);
    expect(is(map(1), wrap({ ...copy, revision: 0, time: 1 }))).toBe(false);
    expect(is(map(1), wrap({ ...copy, revision: 0, time: 1, more: new Set([1]) }))).toBe(false);
    const wide = (first: number) => [first, ...Array<number>(1_000_000).fill(0)];
    expect(is(wide(1), wide(1))).toBe(true);
    expect(is(wide(1), wide(2))).toBe(false);
  });
});

function cyclicOf(): object {
  const record: { self?: unknown } = {};
  record.self = record;
  return record;
}

/** An array that counts the reads of its elements. */
function counted(length: number): { readonly array: unknown[]; reads: number } {
  const result = {
    reads: 0,
    array: new Proxy(Array<number>(length).fill(0), {
      get: (target, key, receiver): unknown => {
        if (typeof key === "string" && key !== "length") result.reads += 1;
        return Reflect.get(target, key, receiver);
      },
    }) as unknown[],
  };
  return result;
}

describe("the work on hostile data is bounded", () => {
  it("a list too wide is hardly looked at", () => {
    const wide = counted(5_000_000);
    expect(row([wide.array]).exportable).toBe(false);
    expect(wide.reads).toBeLessThan(1000);
  });

  it("lists shared without end are walked up to the budget", () => {
    const leaf = counted(10);
    let shared: unknown = leaf.array;
    for (let i = 0; i < 60; i += 1) shared = [shared, shared];
    expect(row(shared).exportable).toBe(false);
    expect(leaf.reads).toBeLessThan(2_000_000);
  });

  it("a row reads no more of a record than once for the digest and once for the summary", () => {
    const list = counted(1000);
    expect(row([list.array]).exportable).toBe(true);
    expect(list.reads).toBeLessThanOrEqual(2000);
  });

  describe("by what is stored once", () => {
    /** The arguments of each `Object.keys` while `run` runs. */
    const listed = (run: () => void): unknown[] => {
      const spy = vi.spyOn(Object, "keys");
      try {
        run();
        return spy.mock.calls.map(([value]) => value);
      } finally {
        spy.mockRestore();
      }
    };
    const wide = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`k${String(i)}`, i]));
    const sparse = Object.assign(new Array<unknown>(1000), { 0: 1 });
    it.each<[string, object, unknown]>([
      ["a wide object in the walk", wide, Array(100).fill(wide)],
      ["a wide object in the summary", wide, [new Map(), ...Array<unknown>(90).fill(wide)]],
      ["a sparse list", sparse, Array(500).fill(sparse)],
      ["a wide object under many keys", wide, { a: wide, b: { c: wide, d: [wide] } }],
    ])("%s, met often, is listed once by the walk and once by the summary", (_what, shared, record) => {
      let exportable = true;
      const calls = listed(() => (exportable = row(record).exportable));
      expect(calls.filter((value) => value === shared).length).toBeLessThanOrEqual(2);
      expect(calls.length).toBeLessThan(20);
      expect(exportable).toBe(false);
    });

    it("one wide object is listed once, and one wider than the budget at most twice", () => {
      expect(listed(() => expect(row({ wide }).exportable).toBe(true)).filter((value) => value === wide)).toHaveLength(1);
      const wider = Object.fromEntries(Array.from({ length: 900_000 }, (_, i) => [i, 0]));
      expect(listed(() => expect(row(wider).exportable).toBe(false)).filter((value) => value === wider).length).toBeLessThanOrEqual(2);
    });

    it("a list's holes are paid before its keys are asked for", () => {
      const lists = Array.from({ length: 20 }, () => new Array<unknown>(100_000));
      expect(listed(() => row(lists)).length).toBeLessThanOrEqual(10);
    });

    it("a record read twice is the same row, and one that shares otherwise isn't", () => {
      const a = { x: 1 };
      for (const record of [{ a, b: a }, [wide, wide, sparse, sparse], cyclicOf()]) expect(isRow(row(structuredClone(record)), structuredClone(record))).toBe(true);
      expect(isRow(row({ a, b: a }), { a, b: { x: 1 } })).toBe(false);
      expect(isRow(row([a, [2], a]), [a, [2], [2]])).toBe(false);
      const c = [2];
      expect(isRow(row([a, c, a]), [a, c, c])).toBe(false);
    });
  });

  it("a wide list nested deep is told without indentation", () => {
    let deep: unknown = Array<number>(300_000).fill(0);
    for (let i = 0; i < 500; i += 1) deep = [deep];
    expect(row(deep).exportable).toBe(true);
    expect(exportOf(deep, "u")?.text.length).toBe(600_001 + 1000);
  });

  it("text that JSON escapes counts as escaped", () => {
    const parts = Array.from({ length: 5 }, () => "\u0001".repeat(LIMITS.fileBytes / 2));
    expect(row(wrap(parts)).exportable).toBe(false);
    expect(row(wrap(["\u0001".repeat(LIMITS.fileBytes)])).exportable).toBe(true);
  });
});

describe("sortRows", () => {
  it("the newest first, unknown times last, equal ones by key", () => {
    const at = (copyId: string, time: number): CopyRow => row(wrap({ ...copy, time }), copyId);
    const rows = [at("d", NOW - 5), at("z", 1), at("b", NOW - 5), at("a", NOW + 2 * DAY), at("e", NOW)];
    expect(sortRows(rows).map(({ copyId }) => copyId)).toEqual(["e", "b", "d", "a", "z"]);
    expect(rows[0]?.copyId).toBe("d");
  });
});

describe("exportOf", () => {
  it("the plan's text as it is", () => {
    for (const record of [wrap({ ...copy, revision: 0 }), { schema: 2, value: { name: copy.name, text: "{}" } }, { name: copy.name, text: "{}" }])
      expect(exportOf(record, "restlos-kopie")).toEqual({ name: "restlos-Urlaub 2027.urlaub.json", text: "{}" });
    expect(exportOf(wrap({ text: "x".repeat(LIMITS.fileBytes + 1) }), "u")?.text).toHaveLength(LIMITS.fileBytes + 1);
  });

  it("else the record as JSON", () => {
    const record = wrap({ ...copy, text: 1 });
    const file = exportOf(record, "restlos-kopie");
    expect(file?.name).toBe("restlos-Urlaub 2027.json");
    expect(JSON.parse(file!.text)).toEqual(record);
    expect(exportOf(1, "restlos-kopie")).toEqual({ name: "restlos-kopie.json", text: "1" });
  });

  it("without a readable name, under the given one", () => {
    expect(exportOf(wrap({ name: "//", text: "{}" }), "restlos-kopie")?.name).toBe("restlos-kopie.urlaub.json");
  });

  it("a name of the rule of file names", () => {
    expect(exportOf(wrap({ name: "../‮gpj.exe", text: "{}" }), "u")?.name).toBe("restlos-gpj.exe.urlaub.json");
    expect(exportOf(wrap({ name: "x".repeat(500), text: "{}" }), "u")?.name).toBe(`restlos-${"x".repeat(92)}.urlaub.json`);
  });

  const cyclic: { value?: unknown } = {};
  cyclic.value = cyclic;
  let shared: unknown = "x";
  for (let i = 0; i < 60; i += 1) shared = [shared, shared];
  let deep: unknown = 1;
  for (let i = 0; i < 100_000; i += 1) deep = [deep];
  const text = "x".repeat(LIMITS.fileBytes);
  it.each<[string, unknown]>([
    ["nothing", undefined],
    ["no number", wrap({ a: NaN })],
    ["an endless number", wrap({ a: -Infinity })],
    ["a negative zero", wrap({ a: -0 })],
    ["no value", wrap(undefined)],
    ["an undefined value", wrap({ a: undefined })],
    ["a hole in a list", wrap(new Array(2))],
    ["a list without end of holes", wrap(new Array(4_000_000_000))],
    ["a list with a name", wrap(Object.assign([1], { a: 1 }))],
    ["a date", wrap(new Date(0))],
    ["an invalid date", wrap(new Date(NaN))],
    ["a cycle", cyclic],
    ["a big integer", wrap({ a: 1n })],
    ["a map", wrap(new Map([[1, 2]]))],
    ["binary data", wrap(new Uint8Array(3))],
    ["values shared without end", wrap(shared)],
    ["a long text shared many times", wrap(Array(9).fill(text))],
    ["a deep one", wrap(deep)],
  ])("can't be told as JSON: %s", (_what, record) => {
    expect(exportOf(record, "u")).toBeUndefined();
    expect(row(record)).toMatchObject({ kind: "damaged", exportable: false });
  });
});
