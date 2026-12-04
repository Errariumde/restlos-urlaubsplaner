// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FIELDS, SETTINGS_FILE_BYTES, SETTINGS_FILE_NAME, changedFields, readSettings, shownNames, writeSettings, type SettingsFile } from "../../../src/ui/settings/file.ts";
import { DEFAULTS, validField, type Settings } from "../../../src/ui/state/settings.svelte.ts";

const NONE: SettingsFile = { values: {}, unknown: [], invalid: [] };
/** A value other than the default for each field. */
const CHOSEN: Settings = {
  language: "de",
  mode: "dark",
  scheme: "cvd",
  view: "columns",
  weeks: false,
  align: true,
  shortcuts: false,
  recovery: false,
  halves: { morning: { from: 0, to: 660 }, afternoon: { from: 660, to: 1439 } },
};

/** The text of a file with the JSON text `settings`. */
const withSettings = (settings: string): string => `{"schema":"restlos/1","kind":"settings","settings":${settings}}`;
const file = (parts: Readonly<Record<string, unknown>>): string => JSON.stringify({ schema: "restlos/1", kind: "settings", settings: {}, ...parts });
const read = (settings: Readonly<Record<string, unknown>>): ReturnType<typeof readSettings> => readSettings(withSettings(JSON.stringify(settings)));

describe("writeSettings", () => {
  it("writes every field in the fields' order, the language as the one that shows", () => {
    expect(writeSettings(DEFAULTS, "en", true)).toBe(`{
  "schema": "restlos/1",
  "kind": "settings",
  "settings": {
    "language": "en",
    "mode": "auto",
    "scheme": "standard",
    "view": "tiles",
    "weeks": true,
    "align": false,
    "shortcuts": true,
    "recovery": true,
    "halves": {
      "morning": {
        "from": "08:00",
        "to": "12:00"
      },
      "afternoon": {
        "from": "12:30",
        "to": "16:30"
      }
    }
  }
}
`);
  });

  it("gives every field back when it is read", () => {
    expect(readSettings(writeSettings(CHOSEN, "de", true))).toEqual({ ...NONE, values: CHOSEN });
  });

  it("leaves the recovery copies' switch out when copies aren't possible, and reads the others", () => {
    for (const recovery of [true, false]) {
      const text = writeSettings({ ...CHOSEN, recovery }, "de", false);
      expect(text).not.toContain("recovery");
      expect(readSettings(text)).toEqual({ ...NONE, values: { ...CHOSEN, recovery: undefined } });
      const file = readSettings(text) as SettingsFile;
      expect(changedFields(file, { ...CHOSEN, recovery: !recovery }, "de")).toEqual([]);
    }
  });

  it("names the file and the fields", () => {
    expect(SETTINGS_FILE_NAME).toBe("restlos.einstellungen.json");
    expect(FIELDS).toEqual(["language", "mode", "scheme", "view", "weeks", "align", "shortcuts", "recovery", "halves"]);
  });
});

describe("readSettings refuses", () => {
  it.each([
    ["the empty text", "", "other"],
    ["text that isn't JSON", "{", "other"],
    ["a lone byte-order mark", "\ufeff", "other"],
    ["two byte-order marks", `\ufeff\ufeff${file({})}`, "other"],
    ["null", "null", "other"],
    ["a list", "[]", "other"],
    ["a string", '"x"', "other"],
    ["an object without a kind", '{"schema":"restlos/1","settings":{}}', "other"],
    ["another kind", file({ kind: "theme" }), "other"],
    ["a kind that isn't a string", file({ kind: ["plan"] }), "other"],
    ["a plan", file({ kind: "plan" }), "plan"],
    ["a rule set", file({ kind: "ruleSet" }), "plan"],
    ["a plan with a newer schema", file({ kind: "plan", schema: "restlos/2" }), "plan"],
    ["another kind with a newer schema", file({ kind: "theme", schema: "restlos/2" }), "other"],
    ["a newer schema", file({ schema: "restlos/2" }), "newer"],
    ["a much newer schema", file({ schema: "restlos/100000000000000000000" }), "newer"],
    ["a newer schema without settings", '{"schema":"restlos/2","kind":"settings"}', "newer"],
    ["a schema with a leading zero", file({ schema: "restlos/01" }), "other"],
    ["schema 0", file({ schema: "restlos/0" }), "other"],
    ["a schema with a line break", file({ schema: "restlos/2\n" }), "other"],
    ["another schema", file({ schema: "other/1" }), "other"],
    ["a schema that isn't a string", file({ schema: 1 }), "other"],
    ["a missing schema", '{"kind":"settings","settings":{}}', "other"],
    ["missing settings", '{"schema":"restlos/1","kind":"settings"}', "other"],
    ["settings that are a list", file({ settings: [] }), "other"],
    ["settings that are null", file({ settings: null }), "other"],
    ["settings that are a string", file({ settings: "x" }), "other"],
  ])("%s", (_name, text, refused) => {
    expect(readSettings(text)).toEqual({ refused });
  });

  it("a text of more than 65,536 bytes, before it looks at the text", () => {
    expect(SETTINGS_FILE_BYTES).toBe(65_536);
    const good = file({});
    const full = good + " ".repeat(65_536 - good.length);
    expect(readSettings(full)).toEqual(NONE);
    expect(readSettings(`${full} `)).toEqual({ refused: "tooLarge" });
    expect(readSettings("x".repeat(65_537))).toEqual({ refused: "tooLarge" });
  });

  it("counts UTF-8 bytes, not characters", () => {
    const good = file({ note: "ä" });
    const full = good + " ".repeat(65_536 - good.length - 1);
    expect(readSettings(full)).toEqual(NONE);
    expect(readSettings(`${full} `)).toEqual({ refused: "tooLarge" });
  });
});

describe("readSettings reads", () => {
  it("a file with a byte-order mark", () => {
    expect(readSettings(`\ufeff${writeSettings(CHOSEN, "de", true)}`)).toEqual({ ...NONE, values: CHOSEN });
  });

  it("no field from empty settings, and none as undefined", () => {
    const found = read({});
    expect(found).toEqual(NONE);
    expect("values" in found && Object.keys(found.values)).toEqual([]);
  });

  it("the last one of a repeated key", () => {
    expect(readSettings(withSettings('{"mode":"light","mode":"dark"}'))).toEqual({ ...NONE, values: { mode: "dark" } });
  });

  it("nothing from other keys of the file or of the half-day times", () => {
    const halves = { morning: { from: "08:00", to: "12:00", x: 1 }, afternoon: { from: "12:30", to: "16:30" }, evening: 1 };
    const found = readSettings(file({ mode: "dark", id: "x", settings: { halves } }));
    expect(found).toEqual({ ...NONE, values: { halves: DEFAULTS.halves } });
  });

  it.each([
    ["language", [1, null, "auto", "fr", "DE", ["de"]]],
    ["mode", [1, null, "dim", ["dark"]]],
    // "x-1" stands for a scheme of a later version.
    ["scheme", [1, null, "x-1", "Standard", ["contrast"]]],
    ["view", [true, null, "rows"]],
    ["weeks", ["true", 1, null]],
    ["align", ["false", 0, null]],
    ["shortcuts", ["on", 1, {}]],
    ["recovery", ["off", 0, null]],
    ["halves", [null, 1, "08:00", [], {}, { morning: { from: "08:00", to: "12:00" } }, { morning: [], afternoon: null }]],
  ] as const)("every other field when %s is invalid", (name, values) => {
    const good = (JSON.parse(writeSettings(CHOSEN, "de", true)) as { settings: Record<string, unknown> }).settings;
    const others = Object.fromEntries(Object.entries(CHOSEN).filter(([field]) => field !== name));
    for (const value of values) expect(read({ ...good, [name]: value })).toEqual({ values: others, unknown: [], invalid: [name] });
  });

  it("names the invalid fields in the fields' order, not the file's", () => {
    expect(read({ halves: 1, recovery: 1, shortcuts: 1, align: 1, weeks: 1, view: 1, scheme: 1, mode: 1, language: 1 })).toEqual({ ...NONE, invalid: FIELDS });
  });

  it.each(["24:00", "08:60", "8:00", "08:00:30", "08:00:00", "08:00\n", "", "ab:cd", 480, null])("%j as no time", (from) => {
    expect(read({ halves: { morning: { from, to: "12:00" }, afternoon: { from: "12:30", to: "16:30" } } })).toEqual({ ...NONE, invalid: ["halves"] });
  });

  it.each([
    [["12:00", "08:00"], ["12:30", "16:30"]],
    [["08:00", "08:00"], ["12:30", "16:30"]],
    [["08:00", "12:00"], ["16:30", "12:30"]],
    [["08:00", "13:00"], ["12:30", "16:30"]],
  ] as const)("no half-day times out of order: %j, %j", ([a, b], [c, d]) => {
    expect(read({ halves: { morning: { from: a, to: b }, afternoon: { from: c, to: d } } })).toEqual({ ...NONE, invalid: ["halves"] });
  });

  it("the prototype's names as unknown, and leaves the prototype alone", () => {
    const before = Object.getOwnPropertyNames(Object.prototype);
    const found = readSettings(withSettings('{"__proto__":1,"constructor":2,"colorSchemes":[]}'));
    expect(found).toEqual({ ...NONE, unknown: ["__proto__", "constructor", "colorSchemes"] });
    expect(Object.getOwnPropertyNames(Object.prototype)).toEqual(before);
  });

  it("no field or time from a key __proto__", () => {
    const halves = '{"morning":{"from":"08:00","to":"12:00"},"afternoon":{"from":"12:30","to":"16:30"}}';
    expect(readSettings(withSettings(`{"__proto__":{"mode":"dark","halves":${halves}}}`))).toEqual({ ...NONE, unknown: ["__proto__"] });
    expect(readSettings(withSettings(`{"halves":{"__proto__":${halves}}}`))).toEqual({ ...NONE, invalid: ["halves"] });
  });

  it("a hundred unknown names in the file's order", () => {
    const names = Array.from({ length: 100 }, (_, i) => `field${String(100 - i)}`);
    expect(read({ ...Object.fromEntries(names.map((name) => [name, 1])), mode: "light" })).toEqual({ values: { mode: "light" }, unknown: names, invalid: [] });
  });

  it("random input without throwing, and only valid values from it", () => {
    const settings = fc.dictionary(fc.oneof(fc.constantFrom(...FIELDS, "__proto__"), fc.string()), fc.oneof(fc.jsonValue(), fc.constantFrom("de", "dark", "tiles", true)));
    const text = fc.oneof(fc.string(), fc.json(), settings.map((value) => withSettings(JSON.stringify(value))));
    fc.assert(
      fc.property(text, (input) => {
        const found = readSettings(input);
        if ("refused" in found) return;
        for (const name of FIELDS) if (Object.hasOwn(found.values, name)) expect(found.values[name] !== undefined && validField(name, found.values[name])).toBe(true);
        expect(Object.keys(found.values).every((name) => (FIELDS as readonly string[]).includes(name))).toBe(true);
      }),
      { seed: 20_261_124, numRuns: 2000 },
    );
  });
});

describe("changedFields", () => {
  it("gives none for the values that apply, and none for an empty file", () => {
    expect(changedFields({ ...NONE, values: { ...DEFAULTS, language: "en" } }, DEFAULTS, "en")).toEqual([]);
    expect(changedFields(NONE, DEFAULTS, "en")).toEqual([]);
  });

  it("gives every field that differs, in the fields' order", () => {
    const reversed = Object.fromEntries(Object.entries(CHOSEN).reverse()) as Partial<Settings>;
    expect(changedFields({ ...NONE, values: reversed }, DEFAULTS, "en")).toEqual(FIELDS);
  });

  it("leaves the colour scheme out for a file of an older version, which has none", () => {
    const older = read({ mode: "dark", view: "columns" }) as SettingsFile;
    expect(older).toEqual({ ...NONE, values: { mode: "dark", view: "columns" } });
    expect(changedFields(older, { ...DEFAULTS, scheme: "contrast" }, "en")).toEqual(["mode", "view"]);
  });

  it("compares the language with the one that shows", () => {
    const german = { ...NONE, values: { language: "de" } } as const;
    expect(changedFields(german, DEFAULTS, "de")).toEqual([]);
    expect(changedFields(german, DEFAULTS, "en")).toEqual(["language"]);
    // A pseudo-locale or another tab: the stored choice is not what shows.
    expect(changedFields(german, { ...DEFAULTS, language: "de" }, "en")).toEqual(["language"]);
  });

  it("sees a change of each of the four times", () => {
    const { morning, afternoon } = DEFAULTS.halves;
    for (const halves of [
      { morning: { ...morning, from: 1 }, afternoon },
      { morning: { ...morning, to: 719 }, afternoon },
      { morning, afternoon: { ...afternoon, from: 751 } },
      { morning, afternoon: { ...afternoon, to: 991 } },
    ]) {
      expect(changedFields({ ...NONE, values: { halves } }, DEFAULTS, "en")).toEqual(["halves"]);
    }
  });
});

describe("shownNames", () => {
  const letters = (count: number): string[] => Array.from("abcdefghij").slice(0, count);

  it.each([
    [0, 0, 0],
    [5, 5, 0],
    [6, 6, 0],
    [7, 5, 2],
    [10, 5, 5],
  ])("of %i names shows %i and counts %i", (count, shown, more) => {
    expect(shownNames(letters(count))).toEqual({ names: letters(shown), more });
  });

  it("cuts a name to 60 code points, and keeps an astral character whole", () => {
    const sixty = `${"a".repeat(59)}😀`;
    expect(shownNames([sixty]).names).toEqual([sixty]);
    expect(shownNames([`${sixty}b`]).names).toEqual([`${sixty}…`]);
    expect(shownNames(["x".repeat(10_000)]).names).toEqual([`${"x".repeat(60)}…`]);
  });

  it("removes control and bidirectional characters, before the cut", () => {
    const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const removed = [...range(0, 0x1f), ...range(0x7f, 0x9f), 0x200e, 0x200f, 0x61c, ...range(0x202a, 0x202e), ...range(0x2066, 0x2069)];
    for (const code of removed) expect(shownNames([`a${String.fromCodePoint(code)}b`]).names, code.toString(16)).toEqual(["ab"]);
    const kept = [0x20, 0x7e, 0xa0, 0x200d, 0x2029, 0x202f, 0x2065, 0x206a].map((code) => `a${String.fromCodePoint(code)}b`);
    for (const name of kept) expect(shownNames([name]).names).toEqual([name]);
    expect(shownNames(["\u202e".repeat(61) + "a".repeat(60)]).names).toEqual(["a".repeat(60)]);
  });

  it("shows an empty name as an ellipsis", () => {
    expect(shownNames(["", "\u202e\n"]).names).toEqual(["…", "…"]);
  });

  it("keeps two names that are equal after the cut", () => {
    const same = "a".repeat(60);
    expect(shownNames([`${same}b`, `${same}c`])).toEqual({ names: [`${same}…`, `${same}…`], more: 0 });
  });
});
