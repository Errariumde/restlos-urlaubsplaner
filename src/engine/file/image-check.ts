// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The content checks of a template image (docs/dev/en/reference/file-format.md, "Templates"): its bytes start as
// its type's do, and an SVG holds nothing that could load another file or run code. Node-safe, without `atob`.
import type { TemplateImage } from "./types";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG = [0xff, 0xd8, 0xff] as const;

/**
 * Whether an XML comment starts at `at`: a `<` and then `!--`, never written as one literal, since the page inlines
 * the engine worker in a script element, where those characters would open an HTML comment, and the build refuses a
 * worker that holds them.
 */
const commentAt = (text: string, at: number): boolean => text[at] === "<" && text.startsWith("!--", at + 1);

/** The Base64 digits in their order. */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** The value of each Base64 digit by its character code, 64 for `=`, 255 for anything else. */
const DIGITS = (() => {
  const table = new Uint8Array(128).fill(255);
  const alphabet = ALPHABET;
  for (let i = 0; i < alphabet.length; i++) table[alphabet.charCodeAt(i)] = i;
  table[0x3d] = 64;
  return table;
})();

const digit = (data: string, at: number): number => {
  const code = data.charCodeAt(at);
  return code < 128 ? (DIGITS[code] ?? 255) : 255;
};

/** The number of bytes of `data`, Base64 with padding, decoded; `data` must be Base64. */
export function decodedBytes(data: string): number {
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return (data.length / 4) * 3 - padding;
}

/** The bytes of `data`, Base64 with padding. Throws a RangeError when `data` isn't Base64. */
export function decodeBase64(data: string): Uint8Array {
  if (data.length % 4 !== 0) throw new RangeError("not Base64");
  const bytes = new Uint8Array(decodedBytes(data));
  let out = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = digit(data, i);
    const b = digit(data, i + 1);
    const c = digit(data, i + 2);
    const d = digit(data, i + 3);
    const last = i + 4 === data.length;
    // `=` only at the end: in the last two places, and a third `=` never follows a digit.
    if (a > 63 || b > 63 || c === 255 || d === 255 || (!last && (c === 64 || d === 64)) || (c === 64 && d !== 64)) throw new RangeError("not Base64");
    const group = (a << 18) | (b << 12) | ((c & 63) << 6) | (d & 63);
    bytes[out++] = group >> 16;
    if (c !== 64) bytes[out++] = (group >> 8) & 0xff;
    if (d !== 64) bytes[out++] = group & 0xff;
  }
  return bytes;
}

/** The character codes of the Base64 digits, by value. */
const CODES = Uint8Array.from(ALPHABET, (char) => char.charCodeAt(0));
/** The codes turned into text at a time: few strings for a large image, and few arguments per call. */
const CHUNK = 8192;

/** `bytes` as Base64 with padding, as `btoa` writes it. */
export function encodeBase64(bytes: Uint8Array): string {
  const codes = new Uint8Array(Math.ceil(bytes.length / 3) * 4);
  let out = 0;
  for (let i = 0; i < bytes.length; i += 3) {
    const rest = bytes.length - i;
    const group = (bytes[i]! << 16) | ((rest > 1 ? bytes[i + 1]! : 0) << 8) | (rest > 2 ? bytes[i + 2]! : 0);
    codes[out++] = CODES[group >> 18]!;
    codes[out++] = CODES[(group >> 12) & 63]!;
    codes[out++] = rest > 1 ? CODES[(group >> 6) & 63]! : 0x3d;
    codes[out++] = rest > 2 ? CODES[group & 63]! : 0x3d;
  }
  let text = "";
  for (let i = 0; i < codes.length; i += CHUNK) text += String.fromCharCode(...codes.subarray(i, i + CHUNK));
  return text;
}

const startsWith = (bytes: Uint8Array, magic: readonly number[]): boolean => bytes.length >= magic.length && magic.every((byte, i) => bytes[i] === byte);

/** True when `bytes` is well-formed UTF-8 without a NUL. */
function isText(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; ) {
    const lead = bytes[i] ?? 0;
    if (lead === 0) return false;
    if (lead < 0x80) {
      i++;
      continue;
    }
    // The count of continuation bytes and the range of the first one, which excludes overlong forms, surrogates
    // and code points over U+10FFFF.
    const [count, low, high] =
      lead >= 0xc2 && lead <= 0xdf ? [1, 0x80, 0xbf]
      : lead === 0xe0 ? [2, 0xa0, 0xbf]
      : lead === 0xed ? [2, 0x80, 0x9f]
      : lead >= 0xe1 && lead <= 0xef ? [2, 0x80, 0xbf]
      : lead === 0xf0 ? [3, 0x90, 0xbf]
      : lead >= 0xf1 && lead <= 0xf3 ? [3, 0x80, 0xbf]
      : lead === 0xf4 ? [3, 0x80, 0x8f]
      : [0, 0, 0];
    if (count === 0 || i + count >= bytes.length) return false;
    const first = bytes[i + 1] ?? 0;
    if (first < low || first > high) return false;
    for (let k = 2; k <= count; k++) {
      const next = bytes[i + k] ?? 0;
      if (next < 0x80 || next > 0xbf) return false;
    }
    i += count + 1;
  }
  return true;
}

/** The text of `bytes` with each byte as one character: the checks look only for ASCII. */
function byteText(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return parts.join("");
}

const isSpace = (text: string, at: number): boolean => {
  const char = text[at];
  return char === " " || char === "\t" || char === "\n" || char === "\r";
};

/**
 * Where the root element starts, after an optional XML declaration, comments and whitespace, or -1 when the
 * prolog doesn't end.
 */
function rootStart(text: string): number {
  let at = 0;
  const skipSpace = () => {
    while (isSpace(text, at)) at++;
  };
  if (text.startsWith("<?xml", at)) {
    const end = text.indexOf("?>", at);
    if (end < 0) return -1;
    at = end + 2;
  }
  for (;;) {
    skipSpace();
    if (!commentAt(text, at)) return at;
    const end = text.indexOf("-->", at + 4);
    if (end < 0) return -1;
    at = end + 3;
  }
}

/**
 * What an SVG may not hold, in lower case: a declaration, an element that loads or runs, with or without a
 * namespace prefix, a link elsewhere, and a style sheet's `@import`, anywhere, so in a `<style>` element and in a
 * `style` attribute.
 */
const DANGEROUS = /<!doctype|<!entity|<(?:[^\s<>/:="']+:)?(?:image|script|foreignobject)|href\s*=\s*(?:"(?!#)|'(?!#))|url\(\s*(?:["']\s*)?(?!["'\s#])|@import/;

/** A namespace prefix of an element name, such as `svg:`. */
const PREFIX = String.raw`(?:[^\s<>/:="']+:)?`;
const STYLE_OPEN = new RegExp(String.raw`^<${PREFIX}style[\s/>]`);
const STYLE_CLOSE = new RegExp(String.raw`</${PREFIX}style`, "g");

/**
 * True when a character reference (`&#`) stands inside a tag, quoted or not, or inside a `<style>` element: there
 * it could spell a link or a `url(` that the scan for them wouldn't see. `text` is in lower case.
 */
function hasEscape(text: string): boolean {
  let at = 0;
  for (;;) {
    const open = text.indexOf("<", at);
    if (open < 0) return false;
    if (commentAt(text, open)) {
      const end = text.indexOf("-->", open + 4);
      if (end < 0) return false;
      at = end + 3;
      continue;
    }
    // The tag ends at the first `>` outside quotes.
    let quote = "";
    let end = open + 1;
    for (; end < text.length; end++) {
      const char = text[end];
      if (quote !== "") {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") quote = char;
      else if (char === ">") break;
    }
    if (text.slice(open, end).includes("&#")) return true;
    at = end + 1;
    if (STYLE_OPEN.test(text.slice(open, open + 64)) && text[end - 1] !== "/") {
      STYLE_CLOSE.lastIndex = at;
      // The whole content, tags in it too, is checked here, so the scan goes on after it.
      const close = STYLE_CLOSE.exec(text)?.index ?? text.length;
      if (text.slice(at, close).includes("&#")) return true;
      at = close;
    }
  }
}

/** The problem of an SVG's bytes, or undefined. */
function svgProblem(bytes: Uint8Array): "type" | "svg" | undefined {
  if (!isText(bytes)) return "type";
  const original = byteText(bytes);
  const text = original.toLowerCase();
  const at = rootStart(text);
  if (at < 0) return "type";
  if (text.startsWith("<!doctype", at)) return "svg";
  // XML names are case-sensitive, and Typst reads only a lower-case root.
  if (!original.startsWith("<svg", at) || !(isSpace(text, at + 4) || text[at + 4] === ">" || text[at + 4] === "/")) return "type";
  return DANGEROUS.test(text) || hasEscape(text) ? "svg" : undefined;
}

/**
 * The problem of an image with the decoded `bytes`: `type` when they don't start as its type's do (an SVG is
 * UTF-8 text without a NUL whose first tag is a lower-case `<svg`), `svg` when an SVG holds a declaration, an
 * element that loads or runs something (with any namespace prefix), a link whose target isn't in the file, an
 * `@import`, or a character reference in a tag or a `<style>` element. Undefined when it has none.
 */
export function imageProblem(image: TemplateImage, bytes: Uint8Array): "type" | "svg" | undefined {
  switch (image.type) {
    case "image/png":
      return startsWith(bytes, PNG) ? undefined : "type";
    case "image/jpeg":
      return startsWith(bytes, JPEG) ? undefined : "type";
    case "image/svg+xml":
      return svgProblem(bytes);
  }
}
