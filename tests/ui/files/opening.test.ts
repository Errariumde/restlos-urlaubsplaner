// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { tooLargeToRead } from "../../../src/ui/files/opening.ts";

describe("tooLargeToRead", () => {
  it("reads up to the limit plus a byte-order mark", () => {
    // 10,485,760 bytes is the reader's limit; a UTF-8 byte-order mark adds three bytes that `file.size` counts.
    expect(tooLargeToRead(10_485_760)).toBe(false);
    expect(tooLargeToRead(10_485_763)).toBe(false);
    expect(tooLargeToRead(10_485_764)).toBe(true);
    expect(tooLargeToRead(0)).toBe(false);
  });
});
