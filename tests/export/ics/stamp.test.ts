// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { stampOf } from "../../../src/export/ics/stamp";

describe("stampOf", () => {
  it.each([
    [0, "19700101T000000Z"],
    [Date.UTC(2026, 10, 25, 12, 34, 56), "20261125T123456Z"],
    [Date.UTC(2026, 10, 25, 12, 34, 56, 999), "20261125T123456Z"],
  ])("gives %d as %s", (ms, stamp) => expect(stampOf(ms)).toBe(stamp));
});
