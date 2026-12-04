// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The ids of a calendar file's events (docs/dev/en/reference/calendar-file.md, "Ids"). The types are declared by hand,
// without DOM names, so the tests run in Node.
import { uidFromHex } from "../../export/ics/uid.ts";

/** The page's `crypto`, as far as the ids go. Browsers leave out `subtle` where a page is no secure context. */
export interface IdCrypto {
  readonly subtle?: { digest(algorithm: string, data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> } | undefined;
  getRandomValues(array: Uint8Array<ArrayBuffer>): unknown;
}

/** The `TextEncoder` constructor, which the browser and Node both have; the project's lib types lack it. */
const { TextEncoder } = globalThis as unknown as { readonly TextEncoder: new () => { encode(text: string): Uint8Array<ArrayBuffer> } };

const uidOf = (bytes: Uint8Array): string => uidFromHex(Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(""));

/**
 * The id of each key, in their order: from the key's SHA-256 (`fixed`), or random ones of the same form for all of
 * them where the browser can't hash every key.
 */
export async function uidsOf(keys: readonly string[], crypto: IdCrypto): Promise<{ readonly uids: readonly string[]; readonly fixed: boolean }> {
  try {
    const { subtle } = crypto;
    if (subtle !== undefined) {
      const encoder = new TextEncoder();
      const hashes = await Promise.all(keys.map((key) => subtle.digest("SHA-256", encoder.encode(key))));
      return { uids: hashes.map((hash) => uidOf(new Uint8Array(hash))), fixed: true };
    }
  } catch {
    // The random ids follow, for every key; `fixed` tells the page.
  }
  const random = (): string => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return uidOf(bytes);
  };
  return { uids: keys.map(random), fixed: false };
}
