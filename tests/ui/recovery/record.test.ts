// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { holdsOther, isDownload, matches, readCopy, type CopyRecord } from "../../../src/ui/recovery/record.ts";
import { wrap } from "../../../src/ui/storage/records.ts";

const A = "1:0123456789abcdef";
const B = "1:fedcba9876543210";
const copy: CopyRecord = { id: "plan", text: "{}", revision: 3, fingerprint: A, neverSaved: false, downloaded: true, changed: false, name: "Urlaub", time: 1_700_000_000_000 };

describe("readCopy", () => {
  it("reads a record, with and without the fingerprint, and nothing but its fields", () => {
    expect(readCopy(wrap(copy))).toEqual(copy);
    const { fingerprint, ...without } = copy;
    expect(fingerprint).toBe(A);
    expect(readCopy(wrap(without))).toEqual(without);
    expect(readCopy(wrap({ ...copy, fingerprint: undefined }))).toEqual(without);
    expect(readCopy(wrap({ ...copy, more: 1 }))).toEqual(copy);
  });

  it.each([
    ["id", [1, null, undefined, ""]],
    ["text", [1, null, undefined, {}]],
    ["revision", [0, -1, 1.5, NaN, Infinity, 2 ** 53, "3", null, undefined]],
    ["fingerprint", [1, null, "", "0123456789abcdef", "1:0123456789ABCDEF", "1:0123456789abcde", `${A}\n`]],
    ["neverSaved", [0, "false", null, undefined]],
    ["downloaded", [1, "true", null, undefined]],
    ["changed", [1, "true", null, undefined]],
    ["name", [1, null, undefined]],
    ["time", [-1, 1.5, NaN, Infinity, "0", null, undefined]],
  ] as const)("a wrong %s is damaged", (name, values) => {
    for (const value of values) expect(readCopy(wrap({ ...copy, [name]: value }))).toBe("damaged");
  });

  it("anything else than an envelope with an object is damaged", () => {
    for (const record of [undefined, null, 1, "x", [], {}, copy, { app: 1, schema: 1, value: copy }]) expect(readCopy(record)).toBe("damaged");
    for (const value of [undefined, null, 1, "x", []]) expect(readCopy(wrap(value))).toBe("damaged");
  });

  it("a newer schema is newer, whatever it holds", () => {
    expect(readCopy({ ...wrap(copy), schema: 2 })).toBe("newer");
    expect(readCopy({ schema: 2 })).toBe("newer");
  });

  it("a text over the plan file's size limit in UTF-8 is damaged", () => {
    expect(readCopy(wrap({ ...copy, text: "x".repeat(LIMITS.fileBytes) }))).not.toBe("damaged");
    expect(readCopy(wrap({ ...copy, text: "x".repeat(LIMITS.fileBytes + 1) }))).toBe("damaged");
    expect(readCopy(wrap({ ...copy, text: "ä".repeat(LIMITS.fileBytes / 2 + 1) }))).toBe("damaged");
  });
});

it("isDownload: the unchanged copy of a download", () => {
  expect(isDownload(copy)).toBe(true);
  expect(isDownload({ ...copy, changed: true })).toBe(false);
  expect(isDownload({ ...copy, downloaded: false })).toBe(false);
});

describe("matches", () => {
    const { fingerprint, ...unknown } = copy;
  const opened = { id: "plan", revision: 3, fingerprint };

  it("the same or a higher revision with the same content", () => {
    expect(matches(copy, opened)).toBe(true);
    expect(matches(copy, { ...opened, revision: 4 })).toBe(true);
  });

  it.each([
    ["another id", copy, { ...opened, id: "other" }],
    ["a lower revision", copy, { ...opened, revision: 2 }],
    ["another content", copy, { ...opened, fingerprint: B }],
    ["another fingerprint format", copy, { ...opened, fingerprint: A.replace("1:", "2:") }],
    ["a file whose content isn't known", copy, { ...opened, fingerprint: undefined }],
    ["a copy whose base isn't known", unknown, opened],
    ["neither known", unknown, { ...opened, fingerprint: undefined }],
    ["a changed copy", { ...copy, changed: true }, opened],
    ["a copy whose base wasn't downloaded", { ...copy, downloaded: false }, opened],
  ])("not %s", (_name, kept, file) => {
    expect(matches(kept, file)).toBe(false);
  });
});

describe("holdsOther", () => {
  const changed: CopyRecord = { ...copy, text: "{1}", changed: true };
  const download: CopyRecord = { ...copy, text: "{1}" };
  const unknown: CopyRecord = { ...download };
  delete (unknown as { fingerprint?: string }).fingerprint;
  const opened = { id: "plan", revision: 3, fingerprint: B };

  it.each([
    ["changes on the same revision", changed, opened],
    ["changes on a higher revision", changed, { ...opened, revision: 2 }],
    ["changes on a base with the file's content", changed, { ...opened, fingerprint: A }],
    ["changes, against a file whose content isn't known", changed, { ...opened, fingerprint: undefined }],
    ["a higher download", download, { ...opened, revision: 2 }],
    ["a higher download, against a file whose content isn't known", download, { ...opened, revision: 2, fingerprint: undefined }],
    ["another content of the downloaded revision", download, opened],
  ])("%s", (_name, kept, file) => {
    expect(holdsOther(kept, file, "{}")).toBe(true);
    expect(holdsOther(kept, file, "{1}")).toBe(false);
    expect(holdsOther(kept, { ...file, id: "other" }, "{}")).toBe(false);
    expect(holdsOther(kept, { ...file, revision: 4 }, "{}")).toBe(false);
  });

  it.each([
    ["the downloaded content", download, { ...opened, fingerprint: A }],
    ["the downloaded content under a lower revision", download, { ...opened, revision: 2, fingerprint: A }],
    ["the downloaded revision in another fingerprint format", download, { ...opened, fingerprint: B.replace("1:", "2:") }],
    ["the downloaded revision whose content isn't known", download, { ...opened, fingerprint: undefined }],
    ["a download whose content isn't known", unknown, opened],
  ])("not %s", (_name, kept, file) => {
    expect(holdsOther(kept, file, "{}")).toBe(false);
  });
});
