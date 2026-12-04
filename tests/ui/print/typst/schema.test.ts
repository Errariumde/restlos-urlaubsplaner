// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../../src/engine/days.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../../src/ui/i18n/locale.ts";
import { typstData, type TypstInput } from "../../../../src/ui/print/typst/data.ts";
import { checkTypstData, referencePart, renderReference, TYPST_SCHEMA, withReference, type SchemaNode } from "../../../../src/ui/print/typst/schema.ts";
import type { PlanState } from "../../../../src/ui/worker/protocol.ts";
import { Session } from "../../../../src/ui/worker/session.ts";
import { openPlan } from "../../../fixtures/open-plan.ts";

const PAGE = "docs/dev/en/reference/typst-data.md";

const catalogs: Record<"de" | "en", Catalog> = { de, en };

const session = new Session();
const state: PlanState = openPlan(session, readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"), true);
const inputOf = (language: "de" | "en"): TypstInput => ({
  result: state.result,
  meta: state.meta,
  period: state.meta.period,
  language,
  t: (key, args) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args)),
  locale: language,
});

/** A copy of the data as JSON gives it back, for changing. */
const copy = (value: unknown): Record<string, unknown> => JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
const overview = (): Record<string, unknown> =>
  copy(typstData({ sheet: "overview", heading: "H", name: "N", signatures: false, date: dayFromIso("2027-05-14"), overview: session.printOverview(undefined) }, inputOf("de")));
const band = (allowance = true): Record<string, unknown> => copy(typstData({ sheet: "band", heading: "H", weeks: true, align: true, sources: true, allowance }, inputOf("en")));

/** The value at a dotted path with list indices, for changing a copy. */
function parentOf(value: unknown, path: string): [Record<string, unknown>, string] {
  const parts = path.split(".").flatMap((part) => part.split(/\[(\d+)\]/).filter((piece) => piece !== ""));
  let at = value as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) at = at[part] as Record<string, unknown>;
  return [at, parts.at(-1)!];
}

describe("the check against the schema", () => {
  it("passes the builder's data of every sheet, also with the allowance line off", () => {
    expect(checkTypstData(overview())).toEqual([]);
    expect(checkTypstData(band())).toEqual([]);
    expect(checkTypstData(band(false))).toEqual([]);
    expect(checkTypstData(copy(typstData({ sheet: "tiles", heading: "", weeks: false, align: false, sources: false, allowance: false }, inputOf("de"))))).toEqual([]);
  });

  it.each([
    ["a missing field", "overview.lines[0].from", (parent: Record<string, unknown>, key: string) => void delete parent[key]],
    ["a field of the wrong type", "overview.lines[0].days", (parent: Record<string, unknown>, key: string) => void (parent[key] = 2)],
    ["a date without its ISO form", "period.from", (parent: Record<string, unknown>, key: string) => void (parent[key] = { iso: "1.1.2027", text: "x" })],
    ["an amount of a fraction", "overview.sum.leave", (parent: Record<string, unknown>, key: string) => void (parent[key] = { units: 0.5, text: "x" })],
    ["a value outside its values", "language", (parent: Record<string, unknown>, key: string) => void (parent[key] = "fr")],
    ["an unknown field", "overview.extra", (parent: Record<string, unknown>, key: string) => void (parent[key] = 1)],
    ["a text that isn't one", "texts.sheet.mark.leave", (parent: Record<string, unknown>) => void (parent["sheet.mark.leave"] = 1)],
  ])("names the path of %s in the overview's data", (_name, path, change) => {
    const data = overview();
    if (path.startsWith("texts.")) change(data["texts"] as Record<string, unknown>, "");
    else change(...parentOf(data, path));
    expect(checkTypstData(data)).toEqual([path]);
  });

  it.each([
    ["a day's marks", "wall.months[0].days[3].marks", (parent: Record<string, unknown>, key: string) => void (parent[key] = "U")],
    ["a mark's share", "wall.months[0].days[0].marks[0].share", (parent: Record<string, unknown>, key: string) => void (parent[key] = null)],
    ["a frame", "wall.months[0].days[0].frame", (parent: Record<string, unknown>, key: string) => void (parent[key] = "double")],
    ["the allowance line", "wall.allowance.over", (parent: Record<string, unknown>, key: string) => void delete parent[key]],
  ])("names the path of %s in a wall sheet's data", (_name, path, change) => {
    const data = band();
    change(...parentOf(data, path));
    expect(checkTypstData(data)).toEqual([path]);
  });

  it("names a sheet's part that doesn't belong to the sheet, and a missing one", () => {
    const data = overview();
    data["sheet"] = "band";
    expect(checkTypstData(data)).toEqual(["overview", "wall"]);
  });

  it("takes an image as a path or as Base64, never both", () => {
    const data = overview();
    data["images"] = { logo: { path: "images/logo" }, seal: { base64: "AA==" } };
    expect(checkTypstData(data)).toEqual([]);
    data["images"] = { logo: { path: "images/logo", base64: "AA==" } };
    expect(checkTypstData(data)).toEqual(["images.logo"]);
  });

  it("names the value itself when it isn't an object", () => expect(checkTypstData([])).toEqual([""]));
});

describe("the field reference", () => {
  const paths = (node: SchemaNode): string[] => [node.path, ...(node.fields ?? []).flatMap(paths), ...(node.item ? paths(node.item) : [])];

  it("has one row per field with its path, type and description", () => {
    const table = renderReference(TYPST_SCHEMA);
    const lines = table.trimEnd().split("\n");
    expect(lines.slice(0, 2)).toEqual(["| Path | Type | Description |", "| --- | --- | --- |"]);
    expect(lines).toHaveLength(2 + paths(TYPST_SCHEMA).length - 1);
    expect(lines).toContain("| `api` | integer: 1 | The version of the data interface. |");
    expect(lines).toContain('| `overview.lines[].from` | date | The row\'s first day. Only with `kind` "leave" or "mandatory". |');
    expect(lines).toContain("| `wall.allowance` | object or null | The allowance line beside the heading; null with its switch off. |");
    expect(lines).toContain('| `wall` | object | The year band or the month tiles. Only with `sheet` "band" or "tiles". |');
  });

  it("renderReference keeps the English table", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(withReference(page)).toBe(page);
    expect(renderReference(TYPST_SCHEMA)).toContain("| `api` | integer: 1 | The version of the data interface. |");
  });

  it("gives every field a description in English and German", () => {
    const nodes = (node: SchemaNode): SchemaNode[] => [node, ...(node.fields ?? []).flatMap(nodes), ...(node.item ? nodes(node.item) : [])];
    for (const node of nodes(TYPST_SCHEMA)) {
      expect(node.description.en, node.path).not.toBe("");
      expect(node.description.de, node.path).not.toBe("");
      expect(node.description.de, node.path).not.toBe(node.description.en);
    }
  });

  it("is the page's generated part, which npm run reference:typst rewrites", () => {
    const page = readFileSync(PAGE, "utf8");
    expect(referencePart(page)).toBe(renderReference(TYPST_SCHEMA));
    expect(withReference(page)).toBe(page);
  });
});
