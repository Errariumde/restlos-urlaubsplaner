// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The store-only zip of the Typst project (docs/dev/en/reference/typst-export.md, "The project zip"): the files as
// they are, with CRC-32, a fixed date and ASCII names; no directory entries, extra fields, data descriptors or Zip64.

/** CRC-32 of zip (IEEE 802.3, reflected polynomial 0xEDB88320), one entry per byte value. */
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  return crc >>> 0;
});

/** The CRC-32 of `bytes`, as zip stores it. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** 1980-01-01 as a DOS date, the earliest a zip can hold; the time is 00:00. */
const DOS_DATE = (1 << 5) | 1;
/** Version 1.0 is enough to extract stored files. */
const VERSION = 10;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
/** Zip64's sentinels: without Zip64, offsets and sizes stay below 0xffffffff and the count below 0xffff. */
const OFFSET_SENTINEL = 0xffffffff;
const COUNT_SENTINEL = 0xffff;

export interface ZipFile {
  /** The path in the zip, printable ASCII with `/` between folders. */
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** Throws unless `name` is printable ASCII without `\`, the characters Windows refuses (`:*?"<>|`), `..` and a leading or trailing `/`, and not empty. */
function checkName(name: string): void {
  if (!/^[\x20-\x7e]+$/u.test(name) || /[\\:*?"<>|]/u.test(name) || name.includes("..") || name.startsWith("/") || name.endsWith("/")) {
    throw new Error(`The zip can't hold the name ${JSON.stringify(name)}`);
  }
}

/** The bytes of a store-only zip of `files`, in their order. Throws for a name `checkName` refuses, a name given twice, or too much for a zip without Zip64. */
export function zipStore(files: readonly ZipFile[]): Uint8Array {
  if (files.length >= COUNT_SENTINEL) throw new Error("Too many files for a zip without Zip64");
  const seen = new Set<string>();
  for (const { name } of files) {
    checkName(name);
    if (seen.has(name)) throw new Error(`The zip holds ${name} twice`);
    seen.add(name);
  }
  const directorySize = files.reduce((sum, file) => sum + CENTRAL_SIZE + file.name.length, 0);
  const directoryStart = files.reduce((sum, file) => sum + LOCAL_SIZE + file.name.length + file.bytes.length, 0);
  if (directoryStart >= OFFSET_SENTINEL || directorySize >= OFFSET_SENTINEL) throw new Error("Too much data for a zip without Zip64");

  const zip = new Uint8Array(directoryStart + directorySize + END_SIZE);
  const view = new DataView(zip.buffer);
  const ascii = (at: number, text: string): void => {
    for (let i = 0; i < text.length; i++) zip[at + i] = text.charCodeAt(i);
  };
  let local = 0;
  let central = directoryStart;
  for (const { name, bytes } of files) {
    const crc = crc32(bytes);
    // The fields the local header and the directory entry share, from "version needed" on.
    const common = (at: number): void => {
      view.setUint16(at, VERSION, true);
      view.setUint16(at + 2, 0, true); // flags
      view.setUint16(at + 4, 0, true); // method: stored
      view.setUint16(at + 6, 0, true); // time
      view.setUint16(at + 8, DOS_DATE, true);
      view.setUint32(at + 10, crc, true);
      view.setUint32(at + 14, bytes.length, true); // compressed size
      view.setUint32(at + 18, bytes.length, true);
      view.setUint16(at + 22, name.length, true);
      view.setUint16(at + 24, 0, true); // extra field length
    };
    view.setUint32(local, 0x04034b50, true);
    common(local + 4);
    ascii(local + LOCAL_SIZE, name);
    zip.set(bytes, local + LOCAL_SIZE + name.length);

    view.setUint32(central, 0x02014b50, true);
    view.setUint16(central + 4, VERSION, true); // version made by: MS-DOS, 1.0
    common(central + 6);
    // File comment length, disk, internal and external attributes stay 0.
    view.setUint32(central + 42, local, true);
    ascii(central + CENTRAL_SIZE, name);

    local += LOCAL_SIZE + name.length + bytes.length;
    central += CENTRAL_SIZE + name.length;
  }
  const end = directoryStart + directorySize;
  view.setUint32(end, 0x06054b50, true);
  view.setUint16(end + 8, files.length, true);
  view.setUint16(end + 10, files.length, true);
  view.setUint32(end + 12, directorySize, true);
  view.setUint32(end + 16, directoryStart, true);
  return zip;
}
