// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The schema of the data the Typst templates read, `api` 1 (docs/dev/en/reference/typst-data.md): every field with
// its type and description, the check of a value against it, and the field table of that page. No Svelte module and
// no DOM, so Node can load it.

/**
 * A field's type. `date` is `{iso, text}` and `amount` is `{units, text}`; `list` holds `item`s, `map` holds an
 * `item` under each of its keys, `image` is `{path}` or `{base64}`, and `lane` is an integer or the string "more".
 */
export type SchemaType = "integer" | "string" | "boolean" | "date" | "amount" | "object" | "list" | "map" | "image" | "lane";

export interface SchemaNode {
  /** Dot-separated from the data's top, `[]` for a list's items and `{key}` for a map's: `overview.lines[].from`. */
  readonly path: string;
  readonly type: SchemaType;
  readonly description: string;
  /** The only values the field takes. */
  readonly values?: readonly (string | number)[];
  /** The field may be null. */
  readonly nullable?: true;
  /** The field is there exactly when the sibling `field` has one of `values`. */
  readonly only?: { readonly field: string; readonly values: readonly string[] };
  /** An object's fields. */
  readonly fields?: readonly SchemaNode[];
  /** A list's or a map's items. */
  readonly item?: SchemaNode;
}

type Extra = Omit<SchemaNode, "path" | "type" | "description">;

const node = (path: string, type: SchemaType, description: string, extra: Extra = {}): SchemaNode => ({ path, type, description, ...extra });

const ROW = { field: "kind", values: ["leave", "mandatory"] } as const;

function allowance(path: string, description: string, extra: Extra = {}): SchemaNode {
  return node(path, "object", description, {
    ...extra,
    fields: [
      node(`${path}.allowance`, "amount", "The allowance of the plan's period."),
      node(`${path}.planned`, "amount", "The leave planned in the period."),
      node(`${path}.remaining`, "amount", "The allowance less the planned leave; negative over the allowance."),
      node(`${path}.over`, "boolean", "The planned leave is over the allowance."),
      node(`${path}.text`, "string", "The sheet's allowance sentence."),
    ],
  });
}

const OVERVIEW = "overview";
const LINES = `${OVERVIEW}.lines[]`;
const WALL = "wall";
const DAYS = `${WALL}.months[].days[]`;
const MARKS = `${DAYS}.marks[]`;

/** Every field of the data, `api` 1. */
export const TYPST_SCHEMA: SchemaNode = node("", "object", "The data of one printed sheet.", {
  fields: [
    node("api", "integer", "The version of the data interface.", { values: [1] }),
    node("sheet", "string", "The sheet the data is for.", { values: ["overview", "band", "tiles"] }),
    node("language", "string", "The language of every text in the data.", { values: ["de", "en"] }),
    node("heading", "string", "The sheet's heading as typed, made safe text; it may be empty."),
    node("period", "object", "The plan's period.", {
      fields: [
        node("period.from", "date", "The period's first day."),
        node("period.to", "date", "The period's last day."),
        node("period.text", "string", "The period as the app writes it, by months."),
      ],
    }),
    node("texts", "map", "The texts of the sheets in the data's language, by catalog key.", {
      item: node("texts.{key}", "string", "A text; only `typ.check.sheet`, `typ.check.field` and `typ.check.api` keep placeholders."),
    }),
    node("images", "map", "The template's images by key; empty for the built-in templates.", {
      item: node("images.{key}", "image", "An image: `{path}` in the project zip, `{base64}` in the single file."),
    }),
    node(OVERVIEW, "object", "The leave overview.", {
      only: { field: "sheet", values: ["overview"] },
      fields: [
        node(`${OVERVIEW}.name`, "string", "The name as typed, made safe text; it may be empty."),
        node(`${OVERVIEW}.date`, "date", "The date of \"Stand\"."),
        node(`${OVERVIEW}.stand`, "string", "The sheet's \"Stand\" sentence with the date."),
        node(`${OVERVIEW}.signatures`, "boolean", "The sheet has lines for signatures."),
        node(`${OVERVIEW}.lines`, "list", "The table's lines: printed rows and the rows left out between them, by last day.", {
          item: node(LINES, "object", "A line of the table.", {
            fields: [
              node(`${LINES}.kind`, "string", "A row of own or of mandatory leave, or a gap line for rows left out.", { values: ["leave", "mandatory", "gap"] }),
              node(`${LINES}.from`, "date", "The row's first day.", { only: ROW }),
              node(`${LINES}.to`, "date", "The row's last day.", { only: ROW }),
              node(`${LINES}.days`, "amount", "The line's charged days."),
              node(`${LINES}.note`, "string", "The row's partial days, the column \"Hinweis\"; empty without one.", { only: ROW }),
              node(`${LINES}.left`, "amount", "The allowance less all leave up to the line's last day; negative over the allowance."),
            ],
          }),
        }),
        node(`${OVERVIEW}.sum`, "object", "The sum of the printed rows.", {
          fields: [
            node(`${OVERVIEW}.sum.leave`, "amount", "The printed rows' own leave."),
            node(`${OVERVIEW}.sum.mandatory`, "amount", "The printed rows' mandatory leave."),
            node(`${OVERVIEW}.sum.text`, "string", "The sheet's sum sentence."),
          ],
        }),
        allowance(`${OVERVIEW}.allowance`, "The allowance block."),
      ],
    }),
    node(WALL, "object", "The year band or the month tiles.", {
      only: { field: "sheet", values: ["band", "tiles"] },
      fields: [
        node(`${WALL}.weeks`, "boolean", "The sheet shows calendar weeks."),
        node(`${WALL}.align`, "boolean", "The year band's months are aligned by weekday; the month tiles ignore it."),
        node(`${WALL}.weekStart`, "integer", "The ISO weekday the weeks start on, Monday 1 to Sunday 7.", { values: [1, 2, 3, 4, 5, 6, 7] }),
        allowance(`${WALL}.allowance`, "The allowance line beside the heading; null with its switch off.", { nullable: true }),
        node(`${WALL}.months`, "list", "The period's months in order.", {
          item: node(`${WALL}.months[]`, "object", "A month.", {
            fields: [
              node(`${WALL}.months[].year`, "integer", "The month's year."),
              node(`${WALL}.months[].month`, "integer", "The month, 1 to 12."),
              node(`${WALL}.months[].text`, "string", "The month's head as the browser's sheet writes it: in the year band the month's name, with its short name and its year over more than one calendar year; in the month tiles the name and the year."),
              node(`${WALL}.months[].days`, "list", "The month's days in order.", {
                item: node(DAYS, "object", "A day.", {
                  fields: [
                    node(`${DAYS}.date`, "date", "The day."),
                    node(`${DAYS}.weekday`, "integer", "The ISO weekday, Monday 1 to Sunday 7.", { values: [1, 2, 3, 4, 5, 6, 7] }),
                    node(`${DAYS}.week`, "integer", "The ISO week number where the sheet shows it, else 0: in the year band on a week's first day and on the period's first day, in the month tiles on the first day in the month of each week row."),
                    node(`${DAYS}.off`, "boolean", "No required work and no holiday: a weekend or a free day."),
                    node(`${DAYS}.holiday`, "string", "The holiday's name, made safe text; empty without one."),
                    node(`${DAYS}.frame`, "string", "The frame of the day's leave.", { values: ["none", "leave", "mandatory"] }),
                    node(`${DAYS}.marks`, "list", "The day's letters in the order the sheet writes them.", {
                      item: node(MARKS, "object", "A letter.", {
                        fields: [
                          node(`${MARKS}.letter`, "string", "The letter, which the legend explains."),
                          node(`${MARKS}.share`, "string", "The share's amount before the letter; empty for a whole day."),
                          node(`${MARKS}.slashed`, "boolean", "The share is written with a slash, such as 1/32."),
                        ],
                      }),
                    }),
                    node(`${DAYS}.shares`, "list", "The spans of the day's leave on a day not wholly of one kind, which the paper fills where they lie; empty on a day wholly of one kind or without leave.", {
                      item: node(`${DAYS}.shares[]`, "object", "A span of a share.", {
                        fields: [
                          node(`${DAYS}.shares[].kind`, "string", "Own or mandatory leave.", { values: ["own", "mandatory"] }),
                          node(`${DAYS}.shares[].from`, "integer", "Where the span starts in the day, in units from 0."),
                          node(`${DAYS}.shares[].to`, "integer", "Where the span ends in the day, in units up to 480."),
                        ],
                      }),
                    }),
                    node(`${DAYS}.sources`, "list", "The day's printed calendar sources, in the order of the lanes the paper draws, not sorted by number.", {
                      item: node(`${DAYS}.sources[]`, "object", "A calendar source's line on the day.", {
                        fields: [
                          node(`${DAYS}.sources[].number`, "integer", "Its legend number."),
                          node(`${DAYS}.sources[].lane`, "lane", "The paper's lane, 0 to 2 counted from the cell's edge, or \"more\" for a source beyond the third, which draws no line.", { values: [0, 1, 2, "more"] }),
                          node(`${DAYS}.sources[].start`, "boolean", "The source's run starts on the day: in the year band its first day in the month, in the month tiles also its first day in a week row. The paper shows the number there."),
                        ],
                      }),
                    }),
                  ],
                }),
              }),
            ],
          }),
        }),
        node(`${WALL}.legend`, "object", "The legend.", {
          fields: [
            node(`${WALL}.legend.marks`, "list", "The letters that occur in the period, each once.", {
              item: node(`${WALL}.legend.marks[]`, "object", "A letter of the legend.", {
                fields: [
                  node(`${WALL}.legend.marks[].kind`, "string", "What the letter marks, which gives its frame: own leave, mandatory leave, another plan's leave, a holiday, or no work.", { values: ["leave", "mandatory", "otherPlan", "holiday", "off"] }),
                  node(`${WALL}.legend.marks[].letter`, "string", "The letter."),
                  node(`${WALL}.legend.marks[].name`, "string", "What it marks."),
                ],
              }),
            }),
            node(`${WALL}.legend.calendars`, "list", "The printed calendar sources; empty with their switch off.", {
              item: node(`${WALL}.legend.calendars[]`, "object", "A calendar source of the legend.", {
                fields: [
                  node(`${WALL}.legend.calendars[].number`, "integer", "Its number, from 1."),
                  node(`${WALL}.legend.calendars[].name`, "string", "Its name, made safe text."),
                  node(`${WALL}.legend.calendars[].text`, "string", "The legend's entry for it, number and name."),
                  node(`${WALL}.legend.calendars[].style`, "string", "Its line style on paper and on screen.", { values: ["solid", "dashed", "dotted"] }),
                ],
              }),
            }),
          ],
        }),
      ],
    }),
  ],
});

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const hasKeys = (value: Json, keys: readonly string[]): boolean => {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
};
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const fieldName = (path: string): string => path.slice(path.lastIndexOf(".") + 1);
const join = (at: string, key: string): string => (at === "" ? key : `${at}.${key}`);

/** The value has the shape of its type, apart from an object's fields and a list's or map's items. */
function shaped(type: SchemaType, value: unknown): boolean {
  switch (type) {
    case "integer":
      return Number.isInteger(value);
    case "string":
      return typeof value === "string";
    case "boolean":
      return typeof value === "boolean";
    case "date":
      return isRecord(value) && hasKeys(value, ["iso", "text"]) && typeof value["iso"] === "string" && ISO_DATE.test(value["iso"]) && typeof value["text"] === "string";
    case "amount":
      return isRecord(value) && hasKeys(value, ["units", "text"]) && Number.isInteger(value["units"]) && typeof value["text"] === "string";
    case "image":
      return isRecord(value) && (hasKeys(value, ["path"]) ? typeof value["path"] === "string" : hasKeys(value, ["base64"]) && typeof value["base64"] === "string");
    case "object":
    case "map":
      return isRecord(value);
    case "list":
      return Array.isArray(value);
    case "lane":
      return Number.isInteger(value) || value === "more";
  }
}

function checkNode(schema: SchemaNode, value: unknown, at: string, broken: string[]): void {
  if (value === null && schema.nullable) return;
  if (!shaped(schema.type, value) || (schema.values !== undefined && !schema.values.includes(value as string | number))) {
    broken.push(at);
    return;
  }
  if (schema.type === "list" && schema.item) {
    (value as unknown[]).forEach((item, index) => checkNode(schema.item!, item, `${at}[${String(index)}]`, broken));
  } else if (schema.type === "map" && schema.item) {
    for (const [key, item] of Object.entries(value as Json)) checkNode(schema.item, item, join(at, key), broken);
  } else if (schema.type === "object" && schema.fields) {
    const record = value as Json;
    const known = new Set<string>();
    for (const field of schema.fields) {
      const key = fieldName(field.path);
      known.add(key);
      const wanted = field.only === undefined || field.only.values.includes(record[field.only.field] as string);
      if (Object.hasOwn(record, key) !== wanted) broken.push(join(at, key));
      else if (wanted) checkNode(field, record[key], join(at, key), broken);
    }
    for (const key of Object.keys(record)) if (!known.has(key)) broken.push(join(at, key));
  }
}

/**
 * The paths at which `value` breaks the schema, with each list item's index, such as `wall.months[0].days[3].marks`:
 * a missing or unknown field, a field of the wrong type or value, or a sheet's part with the wrong sheet. "" is the
 * value itself. Empty when the value holds.
 */
export function checkTypstData(value: unknown, schema: SchemaNode = TYPST_SCHEMA): readonly string[] {
  const broken: string[] = [];
  checkNode(schema, value, "", broken);
  return broken;
}

const quoted = (value: string | number): string => (typeof value === "string" ? `"${value}"` : String(value));

function typeText(schema: SchemaNode): string {
  const item = schema.item ? ` of ${schema.item.type === "object" ? "objects" : `${schema.item.type}s`}` : "";
  const values = schema.values ? `: ${schema.values.map(quoted).join(", ")}` : "";
  return `${schema.type}${item}${values}${schema.nullable ? " or null" : ""}`;
}

function rows(schema: SchemaNode, all: string[]): void {
  if (schema.path !== "") {
    const only = schema.only ? ` Only with \`${schema.only.field}\` ${schema.only.values.map(quoted).join(" or ")}.` : "";
    all.push(`| \`${schema.path}\` | ${typeText(schema)} | ${schema.description}${only} |`);
  }
  for (const field of schema.fields ?? []) rows(field, all);
  if (schema.item) rows(schema.item, all);
}

/** The field table of the reference page: one row per field, with its path, type and description. */
export function renderReference(schema: SchemaNode): string {
  const all = ["| Path | Type | Description |", "| --- | --- | --- |"];
  rows(schema, all);
  return `${all.join("\n")}\n`;
}

/**
 * The comments around the field table on the reference page, which `npm run reference:typst` rewrites. They are
 * matched with the class `[!]`, so no literal holds a comment's start and the page's inline script never does.
 */
const REFERENCE_START = /<[!]-- The field table, generated from TYPST_SCHEMA by npm run reference:typst\. -->/u;
const REFERENCE_END = /<[!]-- End of the generated field table\. -->/u;

/**
 * Where the field table lies on the reference page: after its start comment and before its end comment. Throws
 * without them.
 */
function tableBounds(page: string): { readonly from: number; readonly to: number } {
  const start = REFERENCE_START.exec(page);
  const end = REFERENCE_END.exec(page);
  if (start === null || end === null || end.index < start.index) throw new Error("The reference page has no field table between its comments");
  return { from: start.index + start[0].length, to: end.index };
}

/** The generated part of the reference page, between its comments. Throws without them. */
export function referencePart(page: string): string {
  const { from, to } = tableBounds(page);
  return page.slice(from, to).replace(/^\n+/, "").replace(/\n+$/, "\n");
}

/** The reference page with its field table rewritten from `schema`. */
export function withReference(page: string, schema: SchemaNode = TYPST_SCHEMA): string {
  const { from, to } = tableBounds(page);
  return `${page.slice(0, from)}\n\n${renderReference(schema)}\n${page.slice(to)}`;
}
