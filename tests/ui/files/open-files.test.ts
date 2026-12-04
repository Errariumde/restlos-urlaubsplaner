// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { readFile } from "../../../src/engine/file/read.ts";
import { INVALID_CORE, INVALID_CORE_ERRORS, NOT_JSON, NOT_JSON_AT } from "../../fixtures/open-files.ts";

describe("the files of the open dialog's end-to-end tests", () => {
  it("refuse INVALID_CORE with INVALID_CORE_ERRORS Errors", () => {
    const result = readFile(INVALID_CORE);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.refusal.code).toBe("invalidCore");
    expect(result.report.length).toBeGreaterThan(0);
    expect(result.report.length).toBe(INVALID_CORE_ERRORS);
  });

  it("refuse NOT_JSON as notJson at NOT_JSON_AT", () => {
    const result = readFile(NOT_JSON);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.refusal).toEqual({ code: "notJson", data: NOT_JSON_AT });
  });
});
