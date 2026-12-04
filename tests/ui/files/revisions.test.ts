// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import { openedNote, raised, readRecord, restoredNote, savedNote, type RevisionRecord, type SeenPlan } from "../../../src/ui/files/revisions.ts";

const A = "1:0123456789abcdef";
const B = "1:fedcba9876543210";
/** The same digits in another format. */
const OTHER_FORMAT = "2:fedcba9876543210";
const MAX = Number.MAX_SAFE_INTEGER;

const record = (revision: number, fingerprint?: string): RevisionRecord => ({
  revision,
  date: "2026-11-03",
  how: "saved",
  ...(fingerprint === undefined ? {} : { fingerprint }),
});
const plan = (revision: number, fingerprint?: string): SeenPlan => ({ id: "id", revision, fingerprint });
const date = dayFromYmd(2026, 11, 3);

describe("readRecord", () => {
  it("reads a valid record, with and without a fingerprint", () => {
    expect(readRecord({ revision: 3, date: "2026-11-03", how: "saved", fingerprint: A })).toEqual(record(3, A));
    expect(readRecord({ revision: 1, date: "2024-02-29", how: "downloaded" })).toEqual({ revision: 1, date: "2024-02-29", how: "downloaded" });
    expect(readRecord({ revision: MAX, date: "2026-11-03", how: "opened" })).toEqual({ revision: MAX, date: "2026-11-03", how: "opened" });
    expect(readRecord({ ...record(3), fingerprint: undefined })).toEqual(record(3));
    expect(readRecord({ ...record(3), fingerprint: OTHER_FORMAT })).toEqual(record(3, OTHER_FORMAT));
  });

  it("drops keys it doesn't know", () => {
    expect(readRecord({ ...record(3, A), more: 1 })).toEqual(record(3, A));
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a text", "3"],
    ["a list", [3]],
    ["no revision", { date: "2026-11-03", how: "saved" }],
    ["revision 0", { ...record(3), revision: 0 }],
    ["a negative revision", { ...record(3), revision: -1 }],
    ["a fraction", { ...record(3), revision: 1.5 }],
    ["NaN", { ...record(3), revision: Number.NaN }],
    ["Infinity", { ...record(3), revision: Infinity }],
    ["a revision over the safe ones", { ...record(3), revision: MAX + 1 }],
    ["a revision as a text", { ...record(3), revision: "3" }],
    ["no date", { revision: 3, how: "saved" }],
    ["a date that doesn't exist", { ...record(3), date: "2026-02-30" }],
    ["a date out of range", { ...record(3), date: "0001-01-01" }],
    ["a date with a time", { ...record(3), date: "2026-11-03T00:00" }],
    ["a date as a number", { ...record(3), date: 20_000 }],
    ["no how", { revision: 3, date: "2026-11-03" }],
    ["an unknown how", { ...record(3), how: "printed" }],
    ["a how of Object.prototype", { ...record(3), how: "toString" }],
    ["a fingerprint of null", { ...record(3), fingerprint: null }],
    ["a fingerprint without a format", { ...record(3), fingerprint: "0123456789abcdef" }],
    ["a short fingerprint", { ...record(3), fingerprint: "1:0123" }],
    ["a long fingerprint", { ...record(3), fingerprint: `${A}0` }],
    ["a fingerprint in upper case", { ...record(3), fingerprint: A.toUpperCase() }],
    ["a fingerprint with a line break", { ...record(3), fingerprint: `${A}\n` }],
    ["a fingerprint as a number", { ...record(3), fingerprint: 1 }],
  ])("reads %s as absent", (_name, value) => {
    expect(readRecord(value)).toBeUndefined();
  });
});

describe("openedNote", () => {
  it("says nothing without a record and for a lower one", () => {
    expect(openedNote(undefined, plan(3, A))).toBeUndefined();
    expect(openedNote(record(2, A), plan(3, A))).toBeUndefined();
    expect(openedNote(record(2, B), plan(3, A))).toBeUndefined();
  });

  it("says nothing for the same revision with the same or an unknown fingerprint", () => {
    expect(openedNote(record(3, A), plan(3, A))).toBeUndefined();
    expect(openedNote(record(3), plan(3, A))).toBeUndefined();
    expect(openedNote(record(3, A), plan(3))).toBeUndefined();
    expect(openedNote(record(3), plan(3))).toBeUndefined();
    expect(openedNote(record(3, OTHER_FORMAT), plan(3, A))).toBeUndefined();
  });

  it("names another version of the same revision", () => {
    expect(openedNote({ ...record(3, B), how: "downloaded" }, plan(3, A))).toEqual({ kind: "other", own: 3, date, how: "downloaded" });
  });

  it("names a higher revision whatever its fingerprint", () => {
    for (const higher of [record(5, A), record(5, B), record(5), record(5, OTHER_FORMAT)]) {
      expect(openedNote(higher, plan(3, A))).toEqual({ kind: "older", own: 3, newest: 5, date, how: "saved" });
    }
    expect(openedNote(record(5, A), plan(3))).toMatchObject({ kind: "older" });
    expect(openedNote(record(MAX, A), plan(3, A))).toMatchObject({ kind: "older", newest: MAX });
  });
});

describe("savedNote", () => {
  it("says nothing without a record, for a lower one, and for the same content", () => {
    expect(savedNote(undefined, plan(3, A))).toBeUndefined();
    expect(savedNote(record(2, B), plan(3, A))).toBeUndefined();
    expect(savedNote(record(3, A), plan(3, A))).toBeUndefined();
    expect(savedNote(record(5, A), plan(3, A))).toBeUndefined();
  });

  it("says nothing for an unknown fingerprint", () => {
    for (const revision of [3, 5]) {
      expect(savedNote(record(revision), plan(3, A))).toBeUndefined();
      expect(savedNote(record(revision, B), plan(3))).toBeUndefined();
      expect(savedNote(record(revision, OTHER_FORMAT), plan(3, A))).toBeUndefined();
    }
  });

  it("names the same or a higher revision with other content", () => {
    expect(savedNote(record(3, B), plan(3, A))).toEqual({ kind: "clash", own: 3, newest: 3, date, how: "saved" });
    expect(savedNote({ ...record(5, B), how: "opened" }, plan(3, A))).toEqual({ kind: "clash", own: 3, newest: 5, date, how: "opened" });
    expect(savedNote(record(MAX, B), plan(MAX, A))).toMatchObject({ kind: "clash", own: MAX, newest: MAX });
  });
});

describe("raised", () => {
  it("writes a first record and over a lower one, without a fingerprint it doesn't know", () => {
    expect(raised(undefined, plan(3, A), "2026-11-24", "opened")).toEqual({ revision: 3, date: "2026-11-24", how: "opened", fingerprint: A });
    expect(raised(record(2, B), plan(3, A), "2026-11-24", "saved")).toEqual({ revision: 3, date: "2026-11-24", how: "saved", fingerprint: A });
    expect(Object.keys(raised(record(2, B), plan(3), "2026-11-24", "opened") ?? {})).toEqual(["revision", "date", "how"]);
  });

  it("leaves a record of the same or a higher revision, whatever its fingerprint", () => {
    for (const revision of [3, 5, MAX]) {
      for (const fingerprint of [A, B, undefined, OTHER_FORMAT]) {
        expect(raised(record(revision, fingerprint), plan(3, A), "2026-11-24", "saved")).toBeUndefined();
      }
    }
    expect(raised(record(MAX, B), plan(MAX, A), "2026-11-24", "saved")).toBeUndefined();
  });
});

describe("restoredNote", () => {
  it("compares the base of the copy as an opened file", () => {
    expect(restoredNote(undefined, plan(3, A))).toBeUndefined();
    expect(restoredNote(record(2, B), plan(3, A))).toBeUndefined();
    expect(restoredNote(record(3, A), plan(3, A))).toBeUndefined();
    expect(restoredNote(record(3, B), plan(3))).toBeUndefined();
    expect(restoredNote(record(3, B), plan(3, A))).toEqual({ kind: "restoredOther", own: 3, date, how: "saved" });
    expect(restoredNote(record(5, A), plan(3, A))).toEqual({ kind: "restoredOlder", own: 3, newest: 5, date, how: "saved" });
    expect(restoredNote(record(5), plan(3))).toMatchObject({ kind: "restoredOlder" });
  });
});
