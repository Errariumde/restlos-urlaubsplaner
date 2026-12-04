// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** Where a JSON syntax error is: both from 1, the column in code points since the line's start. */
export interface JsonPosition {
  readonly line: number;
  readonly column: number;
}

// What the scanner expects next.
/** A value; after `[` also `]`. */
const VALUE = 0;
/** A key; after `{` also `}`. */
const KEY = 1;
const COLON_NEXT = 2;
/** `,` or the closer of the open container, or the end of the text at the top level. */
const AFTER = 3;
const ARRAY = 0;
const OBJECT = 1;

const TAB = 0x09;
const LF = 0x0a;
const CR = 0x0d;
const SPACE = 0x20;
const QUOTE = 0x22;
const PLUS = 0x2b;
const COMMA = 0x2c;
const MINUS = 0x2d;
const DOT = 0x2e;
const ZERO = 0x30;
const NINE = 0x39;
const COLON = 0x3a;
const BRACKET_OPEN = 0x5b;
const BACKSLASH = 0x5c;
const BRACKET_CLOSE = 0x5d;
const BRACE_OPEN = 0x7b;
const BRACE_CLOSE = 0x7d;

const isDigit = (c: number): boolean => c >= ZERO && c <= NINE;
const isHex = (c: number): boolean => isDigit(c) || (c >= 0x41 && c <= 0x46) || (c >= 0x61 && c <= 0x66);
/** The characters a backslash may escape, other than `u`. */
const ESCAPES = '"\\/bfnrt';
const LITERALS: Readonly<Record<number, string>> = { 0x74: "true", 0x66: "false", 0x6e: "null" };

/**
 * The position of the first character of `text` that can't continue a JSON text, or of its end when it stops
 * too early; `undefined` when `text` is JSON. The grammar is the one `JSON.parse` reads: whitespace is only
 * space, tab, LF and CR, a string holds no raw U+0000 to U+001F, and a lone surrogate is allowed. LF, CR LF and
 * a lone CR each end a line. One pass with an explicit stack, so any depth of nesting is safe.
 */
export function jsonErrorPosition(text: string): JsonPosition | undefined {
  const length = text.length;
  const stack: number[] = [];
  let i = 0;
  let line = 1;
  let lineStart = 0;
  // Surrogate pairs since the line's start: each is two code units but one code point. Only strings hold them,
  // and strings hold no line ends, so the count is reset only in whitespace.
  let pairs = 0;
  let expect: number = VALUE;
  let mayClose = false;
  const at = (offset: number): JsonPosition => ({ line, column: offset - lineStart - pairs + 1 });

  for (;;) {
    while (i < length) {
      const c = text.charCodeAt(i);
      if (c === SPACE || c === TAB) {
        i++;
      } else if (c === CR || c === LF) {
        // A LF right after a CR ends the line the CR ended already.
        if (c === CR || i === 0 || text.charCodeAt(i - 1) !== CR) line++;
        i++;
        lineStart = i;
        pairs = 0;
      } else {
        break;
      }
    }
    if (i === length) return expect === AFTER && stack.length === 0 ? undefined : at(i);
    const c = text.charCodeAt(i);

    if (expect === COLON_NEXT) {
      if (c !== COLON) return at(i);
      i++;
      expect = VALUE;
      mayClose = false;
      continue;
    }
    if (expect === AFTER) {
      const top = stack[stack.length - 1];
      if (top === undefined) return at(i);
      if (c === COMMA) {
        i++;
        expect = top === OBJECT ? KEY : VALUE;
        mayClose = false;
      } else if (c === (top === OBJECT ? BRACE_CLOSE : BRACKET_CLOSE)) {
        i++;
        stack.pop();
      } else {
        return at(i);
      }
      continue;
    }
    if (mayClose && c === (expect === KEY ? BRACE_CLOSE : BRACKET_CLOSE)) {
      i++;
      stack.pop();
      expect = AFTER;
      mayClose = false;
      continue;
    }
    if (expect === KEY && c !== QUOTE) return at(i);

    if (c === BRACE_OPEN || c === BRACKET_OPEN) {
      i++;
      stack.push(c === BRACE_OPEN ? OBJECT : ARRAY);
      expect = c === BRACE_OPEN ? KEY : VALUE;
      mayClose = true;
      continue;
    }
    mayClose = false;

    if (c === QUOTE) {
      i++;
      for (;;) {
        if (i === length) return at(i);
        const s = text.charCodeAt(i);
        if (s === QUOTE) break;
        if (s < SPACE) return at(i);
        if (s === BACKSLASH) {
          i++;
          if (i === length) return at(i);
          const e = text.charCodeAt(i);
          if (e === 0x75) {
            for (let k = 0; k < 4; k++) {
              i++;
              if (i === length) return at(i);
              if (!isHex(text.charCodeAt(i))) return at(i);
            }
          } else if (!ESCAPES.includes(text[i] ?? "")) {
            return at(i);
          }
        } else if (s >= 0xdc00 && s <= 0xdfff) {
          const previous = text.charCodeAt(i - 1);
          if (previous >= 0xd800 && previous <= 0xdbff) pairs++;
        }
        i++;
      }
      i++;
      expect = expect === KEY ? COLON_NEXT : AFTER;
      continue;
    }

    if (c === MINUS || isDigit(c)) {
      if (c === MINUS) i++;
      if (i === length) return at(i);
      if (text.charCodeAt(i) === ZERO) {
        i++;
      } else if (isDigit(text.charCodeAt(i))) {
        while (i < length && isDigit(text.charCodeAt(i))) i++;
      } else {
        return at(i);
      }
      if (i < length && text.charCodeAt(i) === DOT) {
        i++;
        if (i === length) return at(i);
        if (!isDigit(text.charCodeAt(i))) return at(i);
        while (i < length && isDigit(text.charCodeAt(i))) i++;
      }
      const e = i < length ? text.charCodeAt(i) : 0;
      if (e === 0x65 || e === 0x45) {
        i++;
        if (i < length && (text.charCodeAt(i) === PLUS || text.charCodeAt(i) === MINUS)) i++;
        if (i === length) return at(i);
        if (!isDigit(text.charCodeAt(i))) return at(i);
        while (i < length && isDigit(text.charCodeAt(i))) i++;
      }
      expect = AFTER;
      continue;
    }

    const literal = LITERALS[c];
    if (literal === undefined) return at(i);
    for (let k = 0; k < literal.length; k++, i++) {
      if (i === length) return at(i);
      if (text.charCodeAt(i) !== literal.charCodeAt(k)) return at(i);
    }
    expect = AFTER;
  }
}
