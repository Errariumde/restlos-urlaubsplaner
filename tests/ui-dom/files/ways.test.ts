// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { waysIn } from "../../../src/ui/files/new/ways.ts";

// The ways-in page of New lists its ways in this order (docs/dev/en/reference/new-plan.md, "Ways-in page").
describe("waysIn", () => {
  it("puts the rule sets from restlos between the empty plan and the rule set file", () => {
    expect(waysIn({ next: false, bundled: true })).toEqual(["empty", "bundled", "ruleSet"]);
  });

  it("puts the next period first", () => {
    expect(waysIn({ next: true, bundled: true })).toEqual(["next", "empty", "bundled", "ruleSet"]);
  });

  it("leaves the rule sets from restlos out when the page carries none", () => {
    expect(waysIn({ next: false, bundled: false })).toEqual(["empty", "ruleSet"]);
    expect(waysIn({ next: true, bundled: false })).toEqual(["next", "empty", "ruleSet"]);
  });
});
