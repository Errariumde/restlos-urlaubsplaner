// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Turns text into SVG path data from the glyph outlines of a TrueType font, for the logo's wordmark
// (docs/dev/en/reference/controls.md, "Logo and icon"). Reads simple glyphs through a cmap of format 4 only.
import { num, type Outline } from "./brand.ts";

interface Point {
  readonly x: number;
  readonly y: number;
  readonly on: boolean;
}

/** The outline of `text` at `size` units per em, with `tracking` units added after each glyph. */
export function outline(font: Uint8Array, text: string, size: number, tracking: number): Outline {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const u8 = (o: number) => view.getUint8(o);
  const u16 = (o: number) => view.getUint16(o);
  const i16 = (o: number) => view.getInt16(o);
  const u32 = (o: number) => view.getUint32(o);
  const tables = new Map<string, number>();
  for (let i = 0; i < u16(4); i++) {
    const o = 12 + i * 16;
    tables.set(String.fromCharCode(u8(o), u8(o + 1), u8(o + 2), u8(o + 3)), u32(o + 8));
  }
  const table = (tag: string) => {
    const offset = tables.get(tag);
    if (offset === undefined) throw new Error(`no ${tag} table`);
    return offset;
  };
  const head = table("head");
  const cmapTable = table("cmap");
  const loca = table("loca");
  const glyf = table("glyf");
  const hmtx = table("hmtx");
  const unitsPerEm = u16(head + 18);
  const longLoca = i16(head + 50) === 1;
  const metricsCount = u16(table("hhea") + 34);
  let cmap = -1;
  for (let i = 0; i < u16(cmapTable + 2); i++) {
    const platform = u16(cmapTable + 4 + i * 8);
    const encoding = u16(cmapTable + 6 + i * 8);
    const offset = cmapTable + u32(cmapTable + 8 + i * 8);
    if (((platform === 3 && encoding === 1) || platform === 0) && u16(offset) === 4) {
      cmap = offset;
      break;
    }
  }
  if (cmap < 0) throw new Error("no cmap format 4");
  const glyphIndex = (code: number) => {
    const segments = u16(cmap + 6) / 2;
    const ends = cmap + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const ranges = deltas + segments * 2;
    for (let i = 0; i < segments; i++) {
      if (code > u16(ends + i * 2)) continue;
      if (code < u16(starts + i * 2)) return 0;
      const range = u16(ranges + i * 2);
      return range === 0 ? (code + i16(deltas + i * 2)) & 0xffff : u16(ranges + i * 2 + range + (code - u16(starts + i * 2)) * 2);
    }
    return 0;
  };
  const glyphOffset = (g: number) => (longLoca ? u32(loca + g * 4) : u16(loca + g * 2) * 2);
  const k = size / unitsPerEm;
  let d = "";
  let pen = 0;
  let left = Infinity;
  let right = -Infinity;
  for (const char of text) {
    const g = glyphIndex(char.codePointAt(0) ?? 0);
    let p = glyf + glyphOffset(g);
    if (glyphOffset(g + 1) > glyphOffset(g)) {
      const contours = i16(p);
      if (contours < 0) throw new Error(`compound glyph ${char}`);
      p += 10;
      const contourEnds: number[] = [];
      for (let i = 0; i < contours; i++, p += 2) contourEnds.push(u16(p));
      p += 2 + u16(p); // skip the instructions
      const count = (contourEnds.at(-1) ?? -1) + 1;
      const flags: number[] = [];
      while (flags.length < count) {
        const flag = u8(p++);
        flags.push(flag);
        if (flag & 8) for (let r = u8(p++); r > 0; r--) flags.push(flag);
      }
      const read = (shortBit: number, sameBit: number) => {
        const values: number[] = [];
        let v = 0;
        for (const flag of flags) {
          if (flag & shortBit) {
            const delta = u8(p++);
            v += flag & sameBit ? delta : -delta;
          } else if (!(flag & sameBit)) {
            v += i16(p);
            p += 2;
          }
          values.push(v);
        }
        return values;
      };
      const xs = read(2, 16);
      const ys = read(4, 32);
      let first = 0;
      for (const end of contourEnds) {
        const points: Point[] = [];
        for (let i = first; i <= end; i++) {
          const x = xs[i];
          const y = ys[i];
          const flag = flags[i];
          if (x === undefined || y === undefined || flag === undefined) throw new Error(`contour end past the points in ${char}`);
          points.push({ x: pen + x * k, y: -y * k, on: Boolean(flag & 1) });
        }
        first = end + 1;
        for (const q of points) {
          left = Math.min(left, q.x);
          right = Math.max(right, q.x);
        }
        const i0 = points.findIndex((q) => q.on);
        const start = points[i0];
        if (start === undefined) throw new Error(`contour without an on-curve point in ${char}`);
        d += `M${num(start.x)} ${num(start.y)}`;
        let control: Point | null = null;
        for (const q of [...points.slice(i0 + 1), ...points.slice(0, i0), start]) {
          if (q.on) {
            d += control ? `Q${num(control.x)} ${num(control.y)} ${num(q.x)} ${num(q.y)}` : `L${num(q.x)} ${num(q.y)}`;
            control = null;
          } else {
            if (control) d += `Q${num(control.x)} ${num(control.y)} ${num((control.x + q.x) / 2)} ${num((control.y + q.y) / 2)}`;
            control = q;
          }
        }
        d += "Z";
      }
    }
    pen += u16(hmtx + Math.min(g, metricsCount - 1) * 4) * k + tracking;
  }
  return { d, left, right };
}
