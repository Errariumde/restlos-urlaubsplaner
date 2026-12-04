// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { hash } from "../hash";
import type { AnyFile } from "./types";
import { writeIndented } from "./write";

/**
 * The number a fingerprint starts with. Fingerprints are kept between versions, so a change of the hash, of what
 * `writeIndented` writes for the same model, or of what the reader makes of the same text needs the next number.
 */
export const FINGERPRINT_FORMAT = 1;

/**
 * The fingerprint of a plan file or rule set: the format, a colon and the hash of the text `writeIndented` writes for it with
 * revision 1. Two files with the same content have the same fingerprint, whatever their revision, whitespace or the order
 * of the keys the writer orders.
 */
export function fingerprint(file: AnyFile): string {
  return `${String(FINGERPRINT_FORMAT)}:${hash(writeIndented({ ...file, revision: 1 }))}`;
}
