// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { SCHEMA, isNewer, unwrap, wrap } from "../../../src/ui/storage/records";

describe("wrap and unwrap", () => {
  it.each([["a string"], [false], [0], [null], [{ a: [1, 2] }]])("gives back %j", (value) => {
    expect(unwrap(wrap(value))).toEqual(value);
  });

  it("states the app version and the schema", () => {
    const record = wrap("x");
    expect(record).toEqual({ app: record.app, schema: SCHEMA, value: "x" });
    expect(record.app).toMatch(/^\d+\.\d+\.\d+/);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a number", 5],
    ["a string", "x"],
    ["an object without schema", { app: "x", value: 1 }],
    ["an object without app", { schema: 1, value: 1 }],
    ["an object without value", { app: "x", schema: 1 }],
    ["a schema that is no number", { app: "x", schema: "1", value: 1 }],
    ["a schema that is NaN", { app: "x", schema: NaN, value: 1 }],
    ["a newer schema", { app: "x", schema: 2, value: 1 }],
  ])("reads %s as absent", (_what, record) => {
    expect(unwrap(record)).toBeUndefined();
  });
});

describe("isNewer", () => {
  it("is true only for a higher schema", () => {
    expect(isNewer({ app: "x", schema: SCHEMA + 1, value: 1 })).toBe(true);
    // A newer version may have changed the rest of the envelope.
    expect(isNewer({ schema: SCHEMA + 1 })).toBe(true);
    for (const record of [wrap(1), undefined, null, 99, "x", {}, { schema: "2" }, { schema: NaN }]) expect(isNewer(record)).toBe(false);
  });
});
