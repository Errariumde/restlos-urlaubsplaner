// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The hash of the fingerprints and of the page's rows of recovery copies. This module imports nothing.

/** The final mix of one half: every bit of `h` reaches every bit of the result, and no two `h` give the same. */
function mix(h: number): number {
  let x = h;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

const hex = (half: number): string => half.toString(16).padStart(8, "0");

/**
 * 64 bits over the UTF-16 units of `text`, as 16 hexadecimal digits. Each half is a state of its own, and every step
 * maps different states to different states, so a text with one unit changed differs in both halves. Not a
 * cryptographic hash.
 */
export function hash(text: string): string {
  let a = 0x243f6a88;
  let b = 0x13198a2e;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    a = Math.imul(a ^ unit, 0x9e3779b1);
    a ^= a >>> 15;
    b = Math.imul(b ^ unit, 0x5f356495);
    b ^= b >>> 13;
  }
  return hex(mix(a)) + hex(mix(b));
}
