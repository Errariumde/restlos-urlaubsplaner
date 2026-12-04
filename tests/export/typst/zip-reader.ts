// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A test-only reader of the store-only zip the Typst export writes: it checks every local header against the central
// directory, every CRC and size against the bytes, and that nothing lies between, after or outside the records.

/** CRC-32 bit by bit, apart from the writer's table, so a wrong table can't pass. */
function bitwiseCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  readonly name: string;
  readonly bytes: Uint8Array;
  /** The DOS date and time, as stored. */
  readonly date: number;
  readonly time: number;
  readonly method: number;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

function fail(message: string): never {
  throw new Error(`zip: ${message}`);
}

function expectEqual(what: string, actual: number | string, expected: number | string): void {
  if (actual !== expected) fail(`${what} is ${String(actual)}, expected ${String(expected)}`);
}

/** The entries of `zip`, in the order of its central directory. Throws on any record that doesn't hold. */
export function readZip(zip: Uint8Array): ZipEntry[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const u16 = (at: number): number => view.getUint16(at, true);
  const u32 = (at: number): number => view.getUint32(at, true);
  const ascii = (at: number, length: number): string => String.fromCharCode(...zip.subarray(at, at + length));

  if (zip.length < 22) fail("shorter than the end record");
  const end = zip.length - 22;
  expectEqual("end record's signature", u32(end), END);
  expectEqual("disk number", u16(end + 4), 0);
  expectEqual("directory's disk", u16(end + 6), 0);
  const count = u16(end + 8);
  expectEqual("entries on this disk", u16(end + 10), count);
  const directorySize = u32(end + 12);
  const directoryStart = u32(end + 16);
  expectEqual("comment length", u16(end + 20), 0);
  expectEqual("directory's end", directoryStart + directorySize, end);

  const entries: ZipEntry[] = [];
  let at = directoryStart;
  let local = 0;
  for (let i = 0; i < count; i++) {
    expectEqual("directory signature", u32(at), CENTRAL);
    const flags = u16(at + 8);
    const method = u16(at + 10);
    const time = u16(at + 12);
    const date = u16(at + 14);
    const crc = u32(at + 16);
    const packed = u32(at + 20);
    const size = u32(at + 24);
    const nameLength = u16(at + 28);
    expectEqual("directory extra length", u16(at + 30), 0);
    expectEqual("file comment length", u16(at + 32), 0);
    expectEqual("start disk", u16(at + 34), 0);
    const offset = u32(at + 42);
    const name = ascii(at + 46, nameLength);
    expectEqual(`${name}: data descriptor flag`, flags & 0x8, 0);
    expectEqual(`${name}: stored size`, packed, size);
    expectEqual(`${name}: local header offset`, offset, local);

    expectEqual(`${name}: local signature`, u32(local), LOCAL);
    expectEqual(`${name}: local version`, u16(local + 4), u16(at + 6));
    expectEqual(`${name}: local flags`, u16(local + 6), flags);
    expectEqual(`${name}: local method`, u16(local + 8), method);
    expectEqual(`${name}: local time`, u16(local + 10), time);
    expectEqual(`${name}: local date`, u16(local + 12), date);
    expectEqual(`${name}: local CRC`, u32(local + 14), crc);
    expectEqual(`${name}: local compressed size`, u32(local + 18), packed);
    expectEqual(`${name}: local size`, u32(local + 22), size);
    expectEqual(`${name}: local name length`, u16(local + 26), nameLength);
    expectEqual(`${name}: local extra length`, u16(local + 28), 0);
    expectEqual(`${name}: local name`, ascii(local + 30, nameLength), name);
    const start = local + 30 + nameLength;
    if (start + size > directoryStart) fail(`${name}: data runs into the directory`);
    const bytes = zip.slice(start, start + size);
    expectEqual(`${name}: CRC of the data`, bitwiseCrc32(bytes), crc);
    entries.push({ name, bytes, date, time, method });
    local = start + size;
    at += 46 + nameLength;
  }
  expectEqual("first byte after the last entry", local, directoryStart);
  expectEqual("first byte after the directory", at, end);
  return entries;
}
