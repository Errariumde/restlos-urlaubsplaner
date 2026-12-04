// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Draws the restlos icon and logo as SVG text: the icon is a month page with a sailing ship, the logo six
// month pages with the ship and the wordmark below. The files, their colours and the rules kept here are in
// docs/dev/en/reference/controls.md, "Logo and icon". This module only builds strings; scripts/make-brand.js
// reads the font and writes the files.

/** The wordmark's path data and its horizontal extent. */
export interface Outline {
  readonly d: string;
  readonly left: number;
  readonly right: number;
}

/** The folder the generator writes into. */
export const BRAND_DIR = "src/ui/brand";

/** A number rounded to two decimals, without trailing zeros or a trailing dot. */
export function num(value: number): string {
  return String(+value.toFixed(2));
}

// Mediterranean colours.
const INK = "#16324f";
const SAIL = "#d9694a";
const FRONT_SAIL = "#eab676";
const SEA = "#1f7a8c";
const PAPER = "#f7f7f4";
const DAY = "#c5cdd6";
const WEEKEND = "#9aa6b4";
const EDGE = "#fff";

// The ship, in the icon's 64 unit grid.
const MAIN = "M33.5 9C41 20 46.5 32 49 43H33.5Z";
const JIB = "M30.5 16C26.5 25 21 35 17 43H30.5Z";
const HULL = "M12 45.5H53C50.5 50.5 45 52.5 39 52.5H25C19 52.5 14.5 50 12 45.5Z";
const MAST = "M32 7V45.5";

// REUSE-IgnoreStart
const SPDX = "<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n";
// REUSE-IgnoreEnd

const line = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${num(width)}" stroke-linecap="round"/>`;

const ship = (stroke: number) =>
  `<path d="${JIB}" fill="${FRONT_SAIL}" stroke="${INK}" stroke-width="${num(stroke)}" stroke-linejoin="round"/>` +
  `<path d="${MAIN}" fill="${SAIL}" stroke="${INK}" stroke-width="${num(stroke)}" stroke-linejoin="round"/>` +
  line(MAST, INK, stroke) +
  `<path d="${HULL}" fill="${INK}"/>`;

const shipEdge = (width: number) =>
  `<g fill="${EDGE}" stroke="${EDGE}" stroke-width="${num(width)}" stroke-linejoin="round">` +
  `<path d="${JIB}"/><path d="${MAIN}"/><path d="${HULL}"/><path d="${MAST}" fill="none"/></g>`;

function waves(x0: number, x1: number, y: number, amplitude: number, length: number): string {
  let d = `M${num(x0)} ${num(y)}`;
  for (let x = x0, up = true; x < x1; x += length, up = !up)
    d += `q${num(length / 2)} ${num(up ? -amplitude * 2 : amplitude * 2)} ${num(length)} 0`;
  return d;
}

/** Clip paths of one file, numbered from 1 in the order they are written, each ID prefixed with the file. */
function clips(prefix: string): (shape: string) => { id: string; def: string } {
  let count = 0;
  return (shape) => {
    const id = `${prefix}-c${++count}`;
    return { id, def: `<clipPath id="${id}">${shape}</clipPath>` };
  };
}

const svg = (viewBox: string, content: string) =>
  `${SPDX}<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${content}</svg>\n`;

/** The whole text of restlos-icon.svg. */
export function iconSvg(): string {
  const clip = clips("restlos-icon");
  // July 2027: starts on a Thursday, Monday first, with a two-week leave block.
  const leave = new Set([12, 13, 14, 15, 16, 19, 20, 21, 22, 23]);
  let days = "";
  for (let row = 0; row < 5; row++)
    for (let column = 0; column < 7; column++) {
      const day = row * 7 + column - 2;
      if (day < 1 || day > 31) continue;
      const fill = leave.has(day) ? SEA : column > 4 ? WEEKEND : DAY;
      days += `<rect x="${num(8.8 + column * 6.95)}" y="${num(18 + row * 6.2)}" width="3.8" height="3.8" rx="0.6" fill="${fill}"/>`;
    }
  const page = '<rect x="4" y="4" width="56" height="56" rx="11"/>';
  const c = clip(page);
  return svg(
    "0 0 64 64",
    line("M20 2.7V8M44 2.7V8", EDGE, 4.4) +
      `<rect x="4" y="4" width="56" height="56" rx="11" fill="${EDGE}" stroke="${EDGE}" stroke-width="4.5"/>` +
      `<rect x="4" y="4" width="56" height="56" rx="11" fill="${PAPER}"/>` +
      c.def +
      line("M4.5 14.5H59.5", INK, 1.1) +
      line("M20 2.7V7.5M44 2.7V7.5", INK, 1.6) +
      days +
      `<g clip-path="url(#${c.id})"><rect x="4" y="47" width="56" height="13" fill="${PAPER}"/>` +
      [49.5, 53.2, 56.9].map((y) => line(waves(-2, 66, y, 0.7, 5.5), SEA, 1)).join("") +
      `</g><g transform="translate(0 0.5)">${ship(1.1)}</g>` +
      `<rect x="4" y="4" width="56" height="56" rx="11" fill="none" stroke="${INK}" stroke-width="1.4"/>`,
  );
}

// The logo: May to October 2027, Monday first.
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const LEAVE = new Set(["5-7", "5-28", "8-2", "8-3", "8-4", "8-5", "8-6", "8-9", "8-10", "8-11", "8-12", "8-13"]);
const HOLIDAYS = new Set(["5-1", "5-6", "5-17", "5-27", "8-15", "10-3"]);

function monthPage(clip: ReturnType<typeof clips>, month: number, length: number, weekdayOfFirst: number, x: number): string {
  const y = 46;
  const width = 84;
  const height = 68;
  const header = 14;
  const box = `x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="9"`;
  let days = "";
  for (let day = 1; day <= length; day++) {
    const position = weekdayOfFirst + day - 1;
    const column = position % 7;
    const row = Math.floor(position / 7);
    const key = `${month + 1}-${day}`;
    const fill = LEAVE.has(key) ? SEA : HOLIDAYS.has(key) ? SAIL : column > 4 ? WEEKEND : DAY;
    days += `<rect x="${num(x + 4.6 + column * 10.8)}" y="${num(y + header + 3 + row * 9.2)}" width="8.8" height="7.4" rx="1.4" fill="${fill}"/>`;
  }
  const waveLines = [15, 10, 5]
    .map((o) => line(waves(x - (((x - 15.5) / 5) % 20) - 10, x + width + 10, y + height - o, 1.5, 14), SEA, 1.4))
    .join("");
  const c = clip(`<rect ${box}/>`);
  return (
    `<rect ${box} fill="${EDGE}" stroke="${EDGE}" stroke-width="4"/>` +
    c.def +
    `<rect ${box} fill="${PAPER}"/>` +
    `<g clip-path="url(#${c.id})">${days}<rect x="${num(x)}" y="${num(y + height - 20)}" width="${num(width)}" height="20" fill="${PAPER}"/>${waveLines}</g>` +
    `<rect ${box} fill="none" stroke="${INK}" stroke-width="1.4"/>` +
    line(`M${num(x)} ${num(y + header)}H${num(x + width)}`, INK, 1.2)
  );
}

/** The whole text of a logo file; `wordmark` is the name's fill. */
export function logoSvg(name: Outline, wordmark: string): string {
  const clip = clips("restlos-logo");
  let pages = "";
  let weekday = 4; // 1 January 2027 is a Friday
  for (const [month, length] of MONTH_LENGTHS.entries()) {
    if (month >= 4 && month <= 9) pages += monthPage(clip, month, length, weekday, 15.5 + (month - 4) * 89); // May to October
    weekday = (weekday + length) % 7;
  }
  const nameX = num(280 - (name.left + name.right) / 2);
  return svg(
    "0 -30 560 210",
    pages +
      `<g transform="translate(184 -46) scale(3)">${shipEdge(0.9)}${ship(0.55)}</g>` +
      `<path transform="translate(${nameX} 170)" d="${name.d}" fill="${wordmark}"/>`,
  );
}

/** The four brand files, file name to text: the icon, the logo and its light and dark variants. */
export function brandFiles(name: Outline): ReadonlyMap<string, string> {
  return new Map([
    ["restlos-icon.svg", iconSvg()],
    ["restlos-logo.svg", logoSvg(name, "currentColor")],
    ["restlos-logo-light.svg", logoSvg(name, INK)],
    ["restlos-logo-dark.svg", logoSvg(name, PAPER)],
  ]);
}
