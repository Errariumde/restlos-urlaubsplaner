// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { crc32, zipStore } from "../../../src/export/typst/zip";
import { readZip } from "./zip-reader";

const bytesOf = (text: string): Uint8Array => Uint8Array.from(text, (char) => char.charCodeAt(0));

/** 1980-01-01 as a DOS date: year 0 from 1980, month 1, day 1. */
const DOS_DATE = (1 << 5) | 1;

describe("crc32", () => {
  it("gives the check value of CRC-32/ISO-HDLC", () => {
    expect(crc32(bytesOf("123456789"))).toBe(0xcbf43926);
  });

  it("gives 0 for no bytes", () => {
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("zipStore", () => {
  it("writes an empty zip as only the end record", () => {
    const zip = zipStore([]);
    expect(zip).toHaveLength(22);
    expect(readZip(zip)).toEqual([]);
  });

  it("writes one file", () => {
    const [entry, ...rest] = readZip(zipStore([{ name: "plan.typ", bytes: bytesOf("#show: x\n") }]));
    expect(rest).toEqual([]);
    expect(entry).toEqual({ name: "plan.typ", bytes: bytesOf("#show: x\n"), date: DOS_DATE, time: 0, method: 0 });
  });

  it("writes many files with the names in order, the fixed date, method 0 and no directory entries", () => {
    const files = Array.from({ length: 40 }, (_, i) => ({ name: i % 2 ? `images/logo-${String(i)}.png` : `file-${String(i)}.txt`, bytes: bytesOf("x".repeat(i)) }));
    const entries = readZip(zipStore(files));
    expect(entries.map((entry) => entry.name)).toEqual(files.map((file) => file.name));
    expect(entries.map((entry) => entry.bytes)).toEqual(files.map((file) => file.bytes));
    expect(entries.every((entry) => entry.method === 0 && entry.date === DOS_DATE && entry.time === 0)).toBe(true);
    expect(entries.some((entry) => entry.name.endsWith("/"))).toBe(false);
  });

  it("writes a file of 1 MB", () => {
    const bytes = new Uint8Array(1 << 20);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7919) & 0xff;
    const [entry] = readZip(zipStore([{ name: "images/big.png", bytes }]));
    // One comparison for the whole file: an element-wise toEqual of 1 MB is slow.
    expect(entry!.bytes.length).toBe(bytes.length);
    expect(entry!.bytes.every((byte, i) => byte === bytes[i])).toBe(true);
  });

  it("writes the same bytes for the same files", () => {
    const files = [{ name: "a.txt", bytes: bytesOf("a") }];
    expect(zipStore(files)).toEqual(zipStore(files));
  });

  it.each<[string, string]>([
    ["a letter outside ASCII", "Übersicht.typ"],
    ["a control character", "a\tb.typ"],
    ["DEL", "a\u007f.typ"],
    ["a backslash", "images\\logo.png"],
    ["..", "../plan.typ"],
    [".. inside", "images/../../x"],
    ["a leading /", "/etc/passwd"],
    ["a directory entry", "images/"],
    ["an empty name", ""],
    ["a character Windows refuses", 'plan"x.typ'],
    ["a colon", "c:plan.typ"],
  ])("throws for a name with %s", (_, name) => {
    expect(() => zipStore([{ name, bytes: new Uint8Array() }])).toThrow();
  });

  it("throws for a name given twice", () => {
    expect(() => zipStore([{ name: "a.txt", bytes: new Uint8Array() }, { name: "a.txt", bytes: new Uint8Array() }])).toThrow();
  });

  it("writes 65,534 files and throws for 65,535, whose count zip reads as the Zip64 sentinel", () => {
    const files = (count: number) => Array.from({ length: count }, (_, i) => ({ name: i.toString(36), bytes: new Uint8Array() }));
    const zip = zipStore(files(0xfffe));
    expect(new DataView(zip.buffer).getUint16(zip.length - 22 + 10, true)).toBe(0xfffe);
    expect(() => zipStore(files(0xffff))).toThrow(/Zip64/);
  });

  it("throws when the directory would start at 0xffffffff, the Zip64 sentinel of an offset", () => {
    // A stand-in for 4 GiB of bytes: zipStore reads the length before it writes.
    const huge = { length: 0xffffffff - 30 - 1 } as Uint8Array;
    expect(() => zipStore([{ name: "a", bytes: huge }])).toThrow(/Zip64/);
  });
});
