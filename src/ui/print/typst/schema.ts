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

/**
 * A field's description by language: English and German always, which the reference page and the help's field
 * table use; a further help language may add its own.
 */
export interface Descriptions {
  readonly en: string;
  readonly de: string;
  readonly [language: string]: string;
}

export interface SchemaNode {
  /** Dot-separated from the data's top, `[]` for a list's items and `{key}` for a map's: `overview.lines[].from`. */
  readonly path: string;
  readonly type: SchemaType;
  readonly description: Descriptions;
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

const node = (path: string, type: SchemaType, description: Descriptions, extra: Extra = {}): SchemaNode => ({ path, type, description, ...extra });

const ROW = { field: "kind", values: ["leave", "mandatory"] } as const;

function allowance(path: string, description: Descriptions, extra: Extra = {}): SchemaNode {
  return node(path, "object", description, {
    ...extra,
    fields: [
      node(`${path}.allowance`, "amount", { en: "The allowance of the plan's period.", de: "Das Kontingent des Planzeitraums." }),
      node(`${path}.planned`, "amount", { en: "The leave planned in the period.", de: "Der im Planzeitraum geplante Urlaub." }),
      node(`${path}.remaining`, "amount", {
        en: "The allowance less the planned leave; negative over the allowance.",
        de: "Das Kontingent abzüglich des geplanten Urlaubs; negativ über dem Kontingent.",
      }),
      node(`${path}.over`, "boolean", { en: "The planned leave is over the allowance.", de: "Der geplante Urlaub liegt über dem Kontingent." }),
      node(`${path}.text`, "string", { en: "The sheet's allowance sentence.", de: "Der Kontingentsatz des Blatts." }),
    ],
  });
}

const OVERVIEW = "overview";
const LINES = `${OVERVIEW}.lines[]`;
const WALL = "wall";
const DAYS = `${WALL}.months[].days[]`;
const MARKS = `${DAYS}.marks[]`;

/** Every field of the data, `api` 1. */
export const TYPST_SCHEMA: SchemaNode = node("", "object", { en: "The data of one printed sheet.", de: "Die Daten eines gedruckten Blatts." }, {
  fields: [
    node("api", "integer", { en: "The version of the data interface.", de: "Die Version der Datenschnittstelle." }, { values: [1] }),
    node("sheet", "string", { en: "The sheet the data is for.", de: "Das Blatt, für das die Daten sind." }, { values: ["overview", "band", "tiles"] }),
    node("language", "string", { en: "The language of every text in the data.", de: "Die Sprache aller Texte in den Daten." }, { values: ["de", "en"] }),
    node("heading", "string", {
      en: "The sheet's heading as typed, made safe text; it may be empty.",
      de: "Die Überschrift des Blatts wie getippt, als sicherer Text; sie kann leer sein.",
    }),
    node("period", "object", { en: "The plan's period.", de: "Der Zeitraum des Plans." }, {
      fields: [
        node("period.from", "date", { en: "The period's first day.", de: "Der erste Tag des Planzeitraums." }),
        node("period.to", "date", { en: "The period's last day.", de: "Der letzte Tag des Planzeitraums." }),
        node("period.text", "string", { en: "The period as the app writes it, by months.", de: "Der Planzeitraum, wie die App ihn schreibt, nach Monaten." }),
      ],
    }),
    node("texts", "map", { en: "The texts of the sheets in the data's language, by catalog key.", de: "Die Texte der Blätter in der Sprache der Daten, nach Katalogschlüssel." }, {
      item: node("texts.{key}", "string", {
        en: "A text; only `typ.check.sheet`, `typ.check.field` and `typ.check.api` keep placeholders.",
        de: "Ein Text; nur `typ.check.sheet`, `typ.check.field` und `typ.check.api` behalten Platzhalter.",
      }),
    }),
    node("images", "map", { en: "The template's images by key; empty for the built-in templates.", de: "Die Bilder der Vorlage nach Schlüssel; leer bei den eingebauten Vorlagen." }, {
      item: node("images.{key}", "image", {
        en: "An image: `{path}` in the project zip, `{base64}` in the single file.",
        de: "Ein Bild: `{path}` im Projekt-Zip, `{base64}` in der einzelnen Datei.",
      }),
    }),
    node(OVERVIEW, "object", { en: "The leave overview.", de: "Die Urlaubsübersicht." }, {
      only: { field: "sheet", values: ["overview"] },
      fields: [
        node(`${OVERVIEW}.name`, "string", { en: "The name as typed, made safe text; it may be empty.", de: "Der Name wie getippt, als sicherer Text; er kann leer sein." }),
        node(`${OVERVIEW}.date`, "date", { en: 'The date of "Stand".', de: "Das Datum von „Stand“." }),
        node(`${OVERVIEW}.stand`, "string", { en: 'The sheet\'s "Stand" sentence with the date.', de: "Der Satz „Stand“ des Blatts mit dem Datum." }),
        node(`${OVERVIEW}.signatures`, "boolean", { en: "The sheet has lines for signatures.", de: "Das Blatt hat Zeilen für Unterschriften." }),
        node(`${OVERVIEW}.lines`, "list", {
          en: "The table's lines: printed rows and the rows left out between them, by last day.",
          de: "Die Zeilen der Tabelle: gedruckte Zeiträume und die zwischen ihnen ausgelassenen Zeiträume, nach dem letzten Tag.",
        }, {
          item: node(LINES, "object", { en: "A line of the table.", de: "Eine Zeile der Tabelle." }, {
            fields: [
              node(`${LINES}.kind`, "string", {
                en: "A row of own or of mandatory leave, or a gap line for rows left out.",
                de: "Ein Zeitraum mit eigenem Urlaub oder mit Pflichturlaub, oder eine Lückenzeile für ausgelassene Zeiträume.",
              }, { values: ["leave", "mandatory", "gap"] }),
              node(`${LINES}.from`, "date", { en: "The row's first day.", de: "Der erste Tag des Zeitraums." }, { only: ROW }),
              node(`${LINES}.to`, "date", { en: "The row's last day.", de: "Der letzte Tag des Zeitraums." }, { only: ROW }),
              node(`${LINES}.days`, "amount", { en: "The line's charged days.", de: "Die angerechneten Tage der Zeile." }),
              node(`${LINES}.note`, "string", {
                en: 'The row\'s partial days, the column "Hinweis"; empty without one.',
                de: "Die Teiltage des Zeitraums, die Spalte „Hinweis“; leer ohne einen.",
              }, { only: ROW }),
              node(`${LINES}.left`, "amount", {
                en: "The allowance less all leave up to the line's last day; negative over the allowance.",
                de: "Das Kontingent abzüglich allen Urlaubs bis zum letzten Tag der Zeile; negativ über dem Kontingent.",
              }),
            ],
          }),
        }),
        node(`${OVERVIEW}.sum`, "object", { en: "The sum of the printed rows.", de: "Die Summe der gedruckten Zeiträume." }, {
          fields: [
            node(`${OVERVIEW}.sum.leave`, "amount", { en: "The printed rows' own leave.", de: "Der eigene Urlaub der gedruckten Zeiträume." }),
            node(`${OVERVIEW}.sum.mandatory`, "amount", { en: "The printed rows' mandatory leave.", de: "Der Pflichturlaub der gedruckten Zeiträume." }),
            node(`${OVERVIEW}.sum.text`, "string", { en: "The sheet's sum sentence.", de: "Der Summensatz des Blatts." }),
          ],
        }),
        allowance(`${OVERVIEW}.allowance`, { en: "The allowance block.", de: "Der Kontingentblock." }),
      ],
    }),
    node(WALL, "object", { en: "The year band or the month tiles.", de: "Das Jahresband oder die Monatskacheln." }, {
      only: { field: "sheet", values: ["band", "tiles"] },
      fields: [
        node(`${WALL}.weeks`, "boolean", { en: "The sheet shows calendar weeks.", de: "Das Blatt zeigt Kalenderwochen." }),
        node(`${WALL}.align`, "boolean", {
          en: "The year band's months are aligned by weekday; the month tiles ignore it.",
          de: "Die Monate des Jahresbands sind nach Wochentag ausgerichtet; die Monatskacheln ignorieren es.",
        }),
        node(`${WALL}.weekStart`, "integer", {
          en: "The ISO weekday the weeks start on, Monday 1 to Sunday 7.",
          de: "Der ISO-Wochentag, mit dem die Wochen beginnen, Montag 1 bis Sonntag 7.",
        }, { values: [1, 2, 3, 4, 5, 6, 7] }),
        allowance(`${WALL}.allowance`, {
          en: "The allowance line beside the heading; null with its switch off.",
          de: "Die Kontingentzeile neben der Überschrift; null, wenn ihr Schalter aus ist.",
        }, { nullable: true }),
        node(`${WALL}.months`, "list", { en: "The period's months in order.", de: "Die Monate des Planzeitraums in ihrer Reihenfolge." }, {
          item: node(`${WALL}.months[]`, "object", { en: "A month.", de: "Ein Monat." }, {
            fields: [
              node(`${WALL}.months[].year`, "integer", { en: "The month's year.", de: "Das Jahr des Monats." }),
              node(`${WALL}.months[].month`, "integer", { en: "The month, 1 to 12.", de: "Der Monat, 1 bis 12." }),
              node(`${WALL}.months[].text`, "string", {
                en: "The month's head as the browser's sheet writes it: in the year band the month's name, or its short name and its year over more than one calendar year; in the month tiles the name and the year.",
                de: "Der Kopf des Monats, wie ihn das Blatt im Browser schreibt: im Jahresband der Name des Monats, oder über mehr als ein Kalenderjahr sein kurzer Name und sein Jahr; in den Monatskacheln der Name und das Jahr.",
              }),
              node(`${WALL}.months[].days`, "list", { en: "The month's days in order.", de: "Die Tage des Monats in ihrer Reihenfolge." }, {
                item: node(DAYS, "object", { en: "A day.", de: "Ein Tag." }, {
                  fields: [
                    node(`${DAYS}.date`, "date", { en: "The day.", de: "Der Tag." }),
                    node(`${DAYS}.weekday`, "integer", { en: "The ISO weekday, Monday 1 to Sunday 7.", de: "Der ISO-Wochentag, Montag 1 bis Sonntag 7." }, { values: [1, 2, 3, 4, 5, 6, 7] }),
                    node(`${DAYS}.week`, "integer", {
                      en: "The ISO week number where the sheet shows it, else 0: in the year band on a week's first day and on the period's first day, in the month tiles on the first day in the month of each week row.",
                      de: "Die ISO-Wochennummer, wo das Blatt sie zeigt, sonst 0: im Jahresband am ersten Tag einer Woche und am ersten Tag des Planzeitraums, in den Monatskacheln am ersten Tag im Monat jeder Wochenreihe.",
                    }),
                    node(`${DAYS}.off`, "boolean", {
                      en: "No required work and no holiday: a weekend or a free day.",
                      de: "Kein Soll und kein Feiertag: ein Wochenende oder ein freier Tag.",
                    }),
                    node(`${DAYS}.holiday`, "string", {
                      en: "The holiday's name, made safe text; empty without one.",
                      de: "Der Name des Feiertags, als sicherer Text; leer ohne einen.",
                    }),
                    node(`${DAYS}.frame`, "string", { en: "The frame of the day's leave.", de: "Der Rahmen des Urlaubs des Tages." }, { values: ["none", "leave", "mandatory"] }),
                    node(`${DAYS}.marks`, "list", {
                      en: "The day's letters in the order the sheet writes them.",
                      de: "Die Buchstaben des Tages in der Reihenfolge, in der das Blatt sie schreibt.",
                    }, {
                      item: node(MARKS, "object", { en: "A letter.", de: "Ein Buchstabe." }, {
                        fields: [
                          node(`${MARKS}.letter`, "string", { en: "The letter, which the legend explains.", de: "Der Buchstabe, den die Legende erklärt." }),
                          node(`${MARKS}.share`, "string", {
                            en: "The share's amount before the letter; empty for a whole day.",
                            de: "Die Menge des Anteils vor dem Buchstaben; leer bei einem ganzen Tag.",
                          }),
                          node(`${MARKS}.slashed`, "boolean", {
                            en: "The share is written with a slash, such as 1/32.",
                            de: "Der Anteil ist mit Schrägstrich geschrieben, etwa 1/32.",
                          }),
                        ],
                      }),
                    }),
                    node(`${DAYS}.shares`, "list", {
                      en: "The spans of the day's leave on a day not wholly of one kind, which the paper fills where they lie; empty on a day wholly of one kind or without leave.",
                      de: "Die Teile des Urlaubs an einem Tag, der nicht ganz von einer Art ist; das Papier füllt sie, wo sie liegen. Leer an einem Tag ganz von einer Art oder ohne Urlaub.",
                    }, {
                      item: node(`${DAYS}.shares[]`, "object", { en: "A span of a share.", de: "Ein Teil eines Anteils." }, {
                        fields: [
                          node(`${DAYS}.shares[].kind`, "string", { en: "Own or mandatory leave.", de: "Eigener Urlaub oder Pflichturlaub." }, { values: ["own", "mandatory"] }),
                          node(`${DAYS}.shares[].from`, "integer", {
                            en: "Where the span starts in the day, in units from 0.",
                            de: "Wo der Teil im Tag beginnt, in Einheiten ab 0.",
                          }),
                          node(`${DAYS}.shares[].to`, "integer", {
                            en: "Where the span ends in the day, in units up to 480.",
                            de: "Wo der Teil im Tag endet, in Einheiten bis 480.",
                          }),
                        ],
                      }),
                    }),
                    node(`${DAYS}.sources`, "list", {
                      en: "The day's printed calendar sources, in the order of the lanes the paper draws, not sorted by number.",
                      de: "Die gedruckten Kalenderquellen des Tages, in der Reihenfolge der Bahnen, die das Papier zeichnet, nicht nach Nummer sortiert.",
                    }, {
                      item: node(`${DAYS}.sources[]`, "object", { en: "A calendar source's line on the day.", de: "Die Linie einer Kalenderquelle an dem Tag." }, {
                        fields: [
                          node(`${DAYS}.sources[].number`, "integer", { en: "Its legend number.", de: "Ihre Nummer in der Legende." }),
                          node(`${DAYS}.sources[].lane`, "lane", {
                            en: 'The paper\'s lane, 0 to 2 counted from the cell\'s edge, or "more" for a source beyond the third, which draws no line.',
                            de: 'Die Bahn auf dem Papier, 0 bis 2 vom Rand der Zelle gezählt, oder "more" für eine Quelle nach der dritten, die keine Linie zeichnet.',
                          }, { values: [0, 1, 2, "more"] }),
                          node(`${DAYS}.sources[].start`, "boolean", {
                            en: "The source's run starts on the day: in the year band its first day in the month, in the month tiles also its first day in a week row. The paper shows the number there.",
                            de: "Die Folge der Quelle beginnt an dem Tag: im Jahresband ihr erster Tag im Monat, in den Monatskacheln auch ihr erster Tag in einer Wochenreihe. Das Papier zeigt dort die Nummer.",
                          }),
                        ],
                      }),
                    }),
                  ],
                }),
              }),
            ],
          }),
        }),
        node(`${WALL}.legend`, "object", { en: "The legend.", de: "Die Legende." }, {
          fields: [
            node(`${WALL}.legend.marks`, "list", { en: "The letters that occur in the period, each once.", de: "Die Buchstaben, die im Planzeitraum vorkommen, jeder einmal." }, {
              item: node(`${WALL}.legend.marks[]`, "object", { en: "A letter of the legend.", de: "Ein Buchstabe der Legende." }, {
                fields: [
                  node(`${WALL}.legend.marks[].kind`, "string", {
                    en: "What the letter marks, which gives its frame: own leave, mandatory leave, another plan's leave, a holiday, or no work.",
                    de: "Was der Buchstabe markiert, was seinen Rahmen bestimmt: eigener Urlaub, Pflichturlaub, Urlaub aus anderem Plan, ein Feiertag oder keine Arbeit.",
                  }, { values: ["leave", "mandatory", "otherPlan", "holiday", "off"] }),
                  node(`${WALL}.legend.marks[].letter`, "string", { en: "The letter.", de: "Der Buchstabe." }),
                  node(`${WALL}.legend.marks[].name`, "string", { en: "What it marks.", de: "Was er markiert." }),
                ],
              }),
            }),
            node(`${WALL}.legend.calendars`, "list", {
              en: "The printed calendar sources; empty with their switch off.",
              de: "Die gedruckten Kalenderquellen; leer, wenn ihr Schalter aus ist.",
            }, {
              item: node(`${WALL}.legend.calendars[]`, "object", { en: "A calendar source of the legend.", de: "Eine Kalenderquelle der Legende." }, {
                fields: [
                  node(`${WALL}.legend.calendars[].number`, "integer", { en: "Its number, from 1.", de: "Ihre Nummer, ab 1." }),
                  node(`${WALL}.legend.calendars[].name`, "string", { en: "Its name, made safe text.", de: "Ihr Name, als sicherer Text." }),
                  node(`${WALL}.legend.calendars[].text`, "string", { en: "The legend's entry for it, number and name.", de: "Ihr Eintrag in der Legende, Nummer und Name." }),
                  node(`${WALL}.legend.calendars[].style`, "string", {
                    en: "Its line style on paper and on screen.",
                    de: "Ihre Linienart auf dem Papier und auf dem Bildschirm.",
                  }, { values: ["solid", "dashed", "dotted"] }),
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
    all.push(`| \`${schema.path}\` | ${typeText(schema)} | ${schema.description.en}${only} |`);
  }
  for (const field of schema.fields ?? []) rows(field, all);
  if (schema.item) rows(schema.item, all);
}

/** The field table of the reference page: one row per field, with its path, type and English description. */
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
