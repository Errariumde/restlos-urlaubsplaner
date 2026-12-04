// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help set: converts every page of every language and runs the checks across the pages, the twins, help.json and
// the sync file (docs/dev/en/reference/help.md, "The checks"). It reads no file: the caller passes the sources.

import type { HelpData, HelpTopic } from "../../../src/ui/help/tree.ts";
import type { SchemaNode } from "../../../src/ui/print/typst/schema.ts";
import { convertPage, type PageFacts, type PageSource } from "./convert.ts";
import { EXTERNAL_LINKS } from "./links.ts";
import { outsidePattern, PAGE, USER_DOCS } from "./paths.ts";
import { checkSync } from "./sync.ts";

/** The languages of the app, which get help data and whose faults are errors. */
export const APP_LANGUAGES = ["de", "en"] as const;

export interface HelpInput {
  /** Every `.md` file under `docs/user/`; one outside the path pattern of a page fails. */
  pages: readonly PageSource[];
  /** The text of `help.json` in docs/user/. */
  helpJson: string;
  /** The text of `sync.json` in docs/user/. */
  syncJson: string;
  /** The catalogs of the app languages, `src/ui/i18n/<language>.json`. */
  catalogs: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** The shortcut actions that `{shortcut:<action>}` may name. */
  actions: ReadonlySet<string>;
  /** The shortcut groups that `{shortcuts:<group>}` may name. */
  groups: ReadonlySet<string>;
  /** The schema of the Typst data, whose fields `{typst:fields}` lists. */
  typst: SchemaNode;
}

interface Converted {
  path: string;
  /** The path below the language folder, such as `reference/privacy.md`. */
  rest: string;
  facts: PageFacts;
}

interface HelpFile {
  order: string[];
  aliases: Record<string, string>;
}

const HELP_FILE = `${USER_DOCS}/help.json`;

function isApp(language: string): boolean {
  return (APP_LANGUAGES as readonly string[]).includes(language);
}

/** `help.json`, or one error when it isn't an object of an `order` of strings and `aliases` of strings. */
function parseHelp(json: string): HelpFile | string {
  const wrong = `${HELP_FILE}: a file that isn't an object of "order", a list of topic IDs, and "aliases", an object of topic IDs; write it as {"order": ["privacy"], "aliases": {}}.`;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return wrong;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return wrong;
  const { order, aliases } = value as Record<string, unknown>;
  if (!Array.isArray(order) || !order.every((id) => typeof id === "string")) return wrong;
  if (typeof aliases !== "object" || aliases === null || Array.isArray(aliases)) return wrong;
  if (!Object.values(aliases).every((id) => typeof id === "string")) return wrong;
  return { order, aliases: aliases as Record<string, string> };
}

/** The errors of the order and the aliases against the English topics. */
function checkHelp(help: HelpFile, topics: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const listed = new Set<string>();
  for (const id of help.order) {
    if (listed.has(id)) {
      errors.push(`${HELP_FILE}: an order that lists "${id}" more than once; list each topic once.`);
      continue;
    }
    listed.add(id);
    if (!topics.has(id)) errors.push(`${HELP_FILE}: an order that lists "${id}", which no English page has; remove it, or add an alias if the topic was renamed.`);
  }
  for (const id of topics) {
    if (!listed.has(id)) errors.push(`${HELP_FILE}: an order without "${id}"; list it where it belongs in the contents.`);
  }
  for (const [alias, target] of Object.entries(help.aliases)) {
    if (topics.has(alias)) errors.push(`${HELP_FILE}: an alias "${alias}" that is a current topic; remove the alias.`);
    else if (topics.has(target)) continue;
    else if (Object.hasOwn(help.aliases, target)) errors.push(`${HELP_FILE}: an alias "${alias}" to the alias "${target}"; point it to the current topic.`);
    else errors.push(`${HELP_FILE}: an alias "${alias}" to "${target}", which no English page has; point it to a current topic.`);
  }
  return errors;
}

/** The heading's level and anchor, as in the source: `## {#anchor}`. */
function heading({ level, anchor }: PageFacts["headings"][number]): string {
  return anchor === undefined ? "#".repeat(level) : `${"#".repeat(level)} {#${anchor}}`;
}

function link({ topic, anchor }: PageFacts["links"][number]): string {
  return anchor === undefined ? topic : `${topic}#${anchor}`;
}

/** The first difference of two ordered lists, or undefined when they are the same. */
function firstDifference(english: readonly string[], translated: readonly string[]): number | undefined {
  for (let i = 0; i < Math.max(english.length, translated.length); i++) if (english[i] !== translated[i]) return i;
  return undefined;
}

/**
 * The twin check: the translation has the English page's headings, topic links and placeholders, in order. The
 * headings leave out the title, so the count of the first difference starts at the first level-2 or level-3 heading.
 */
function compareTwins(english: Converted, translated: Converted): string[] {
  const errors: string[] = [];
  const compare = (what: string, item: string, instead: string, en: string[], other: string[], lines: number[]) => {
    const i = firstDifference(en, other);
    if (i === undefined) return;
    const line = lines[i] ?? lines.at(-1) ?? 1;
    errors.push(
      `${translated.path}:${String(line)}: ${what} that differ from the English page's at ${item} ${String(i + 1)}: ${other[i] ?? "none"} here, ${en[i] ?? "none"} in ${english.path}; ${instead}.`,
    );
  };
  const headings = (facts: PageFacts) => facts.headings.filter((h) => h.level !== 1);
  const { facts: en } = english;
  const { facts: other } = translated;
  compare(
    "headings",
    "heading",
    "give the translation the English page's headings, with their levels and anchors, in the same order",
    headings(en).map(heading),
    headings(other).map(heading),
    headings(other).map((h) => h.line),
  );
  compare(
    "topic links",
    "link",
    "link to the English page's topics and anchors, in the same order",
    en.links.map(link),
    other.links.map(link),
    other.links.map((l) => l.line),
  );
  compare(
    "placeholders",
    "placeholder",
    "use the English page's placeholders, in the same order",
    en.placeholders.map((p) => p.value),
    other.placeholders.map((p) => p.value),
    other.placeholders.map((p) => p.line),
  );
  return errors;
}

/** Converts and checks the help set; `data` holds one help tree per app language. */
export function buildHelp(input: HelpInput): { data: Record<string, HelpData>; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const out = (language: string) => (isApp(language) ? errors : warnings);

  const byLanguage = new Map<string, PageSource[]>();
  for (const page of [...input.pages].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    const language = PAGE.exec(page.path)?.[1];
    if (language === undefined) errors.push(outsidePattern(page.path));
    else byLanguage.set(language, [...(byLanguage.get(language) ?? []), page]);
  }
  const further = [...byLanguage.keys()].filter((language) => !isApp(language)).sort();
  const languages = ["en", "de", ...further];

  const converted = new Map<string, Converted[]>();
  const topicsOf = new Map<string, Record<string, HelpTopic>>();
  let englishIds: ReadonlySet<string> = new Set();
  for (const language of languages) {
    const catalog = input.catalogs[isApp(language) ? language : "en"] ?? {};
    const context = { language, catalog, actions: input.actions, groups: input.groups, external: new Set(EXTERNAL_LINKS), typst: input.typst };
    const pages: Converted[] = [];
    const topics: Record<string, HelpTopic> = {};
    const anchors = new Map<string, Set<string>>();
    const paths = new Map<string, string>();
    for (const page of byLanguage.get(language) ?? []) {
      const result = convertPage(page, context);
      out(language).push(...result.errors);
      const [, , quadrant, id] = PAGE.exec(page.path) as unknown as [string, string, string, string];
      pages.push({ path: page.path, rest: `${quadrant}/${id}.md`, facts: result.facts });
      const first = paths.get(id);
      if (first !== undefined) {
        out(language).push(`${page.path}:1: a topic ID "${id}" that ${first} has too; rename one of the pages, since a topic ID is unique across the quadrants.`);
        continue;
      }
      paths.set(id, page.path);
      anchors.set(id, new Set(result.facts.headings.flatMap((h) => (h.anchor === undefined ? [] : [h.anchor]))));
      if (result.topic !== undefined) topics[id] = result.topic;
    }
    for (const { path, facts } of pages) {
      for (const { topic, anchor, line } of facts.links) {
        const at = `${path}:${String(line)}`;
        const has = anchors.get(topic);
        if (has === undefined) out(language).push(`${at}: a link to the topic "${topic}", which ${USER_DOCS}/${language}/ doesn't have; link to a topic of the same language.`);
        else if (anchor !== undefined && !has.has(anchor)) {
          out(language).push(`${at}: a link to the anchor "${anchor}" of "${topic}", which that page doesn't have; link to an anchor of its headings.`);
        }
      }
    }
    converted.set(language, pages);
    topicsOf.set(language, topics);
    if (language === "en") englishIds = new Set(paths.keys());
  }

  const english = new Map((converted.get("en") ?? []).map((page) => [page.rest, page]));
  for (const language of languages.slice(1)) {
    const pages = converted.get(language) ?? [];
    const translated = new Map(pages.map((page) => [page.rest, page]));
    for (const page of english.values()) {
      if (!translated.has(page.rest)) {
        out(language).push(`${page.path}:1: an English page without its translation ${USER_DOCS}/${language}/${page.rest}; translate it at that path${language === "de" ? " in the same commit" : ""}.`);
      }
    }
    for (const page of pages) {
      const source = english.get(page.rest);
      if (source === undefined) out(language).push(`${page.path}:1: a page without its English source ${USER_DOCS}/en/${page.rest}; write the English page first, or remove this one.`);
      else out(language).push(...compareTwins(source, page));
    }
  }

  const help = parseHelp(input.helpJson);
  if (typeof help === "string") errors.push(help);
  else errors.push(...checkHelp(help, englishIds));

  const sync = checkSync(input.pages, input.syncJson);
  errors.push(...sync.errors);
  warnings.push(...sync.warnings);

  const data: Record<string, HelpData> = {};
  for (const language of APP_LANGUAGES) {
    data[language] = {
      topics: topicsOf.get(language) ?? {},
      order: typeof help === "string" ? [] : [...help.order],
      aliases: typeof help === "string" ? {} : { ...help.aliases },
    };
  }
  return { data, errors, warnings };
}
