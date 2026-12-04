// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The settings file, written and read (docs/dev/en/reference/file-format.md, "Device settings").
import type { IcsTimes } from "../../engine/file/ics.ts";
import { utf8Length } from "../../engine/file/limits.ts";
import { isRecord } from "../../engine/file/report.ts";
import { HALF_FIELDS, halfMinutes, minutesOf, timeValue } from "../half-days/half-times.ts";
import { DEFAULTS, validField, type Settings } from "../state/settings.svelte.ts";

export const SETTINGS_FILE_NAME = "restlos.einstellungen.json";
/** The most UTF-8 bytes a settings file may have. */
export const SETTINGS_FILE_BYTES = 65_536;

/** The fields, in the order they are written, read and named. */
export const FIELDS = Object.keys(DEFAULTS) as readonly (keyof Settings)[];

/**
 * The text of a settings file with `values`; `language` is the one that shows. Without `copies`, when no recovery copies
 * are possible, it leaves their switch out.
 */
export function writeSettings(values: Settings, language: "de" | "en", copies: boolean): string {
  const { mode, scheme, view, weeks, align, shortcuts, recovery, halves } = values;
  const times = ({ from, to }: IcsTimes): { readonly from: string; readonly to: string } => ({ from: timeValue(from), to: timeValue(to) });
  const settings = {
    language,
    mode,
    scheme,
    view,
    weeks,
    align,
    shortcuts,
    ...(copies ? { recovery } : {}),
    halves: { morning: times(halves.morning), afternoon: times(halves.afternoon) },
  };
  return `${JSON.stringify({ schema: "restlos/1", kind: "settings", settings }, null, 2)}\n`;
}

/**
 * Why a file isn't read: a plan file or rule set, over the size limit, made with a newer version, or anything else.
 * `readSettings` never gives "unreadable", which is a file whose text the browser can't give.
 */
export type SettingsRefusal = "plan" | "tooLarge" | "newer" | "unreadable" | "other";

export interface SettingsFile {
  /** The valid fields of the file. */
  readonly values: Partial<Settings>;
  /** The names of the fields this version doesn't know, as they are in the file. */
  readonly unknown: readonly string[];
  /** The fields whose value is invalid. */
  readonly invalid: readonly (keyof Settings)[];
}

/** The settings of an untrusted text, or why it isn't read. */
export function readSettings(text: string): SettingsFile | { readonly refused: SettingsRefusal } {
  if (utf8Length(text) > SETTINGS_FILE_BYTES) return { refused: "tooLarge" };
  let json: unknown;
  try {
    json = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return { refused: "other" };
  }
  if (!isRecord(json)) return { refused: "other" };
  const { kind, schema, settings } = json;
  if (kind === "plan" || kind === "ruleSet") return { refused: "plan" };
  if (kind !== "settings" || typeof schema !== "string") return { refused: "other" };
  if (schema !== "restlos/1") return { refused: /^restlos\/[1-9]\d*$/.test(schema) ? "newer" : "other" };
  if (!isRecord(settings)) return { refused: "other" };

  const values: Record<string, unknown> = {};
  const invalid: (keyof Settings)[] = [];
  for (const name of FIELDS) {
    if (!Object.hasOwn(settings, name)) continue;
    const value = name === "halves" ? readHalves(settings[name]) : settings[name];
    // `undefined` is valid as a language that was never chosen, which a file can't say.
    if (value !== undefined && validField(name, value)) values[name] = value;
    else invalid.push(name);
  }
  const known: readonly string[] = FIELDS;
  return { values, unknown: Object.keys(settings).filter((name) => !known.includes(name)), invalid };
}

/** `halves` with its times in minutes, which `validField` checks. */
function readHalves(value: unknown): unknown {
  if (!isRecord(value)) return undefined;
  return { morning: readTimes(value["morning"]), afternoon: readTimes(value["afternoon"]) };
}

function readTimes(value: unknown): unknown {
  if (!isRecord(value)) return undefined;
  return { from: readTime(value["from"]), to: readTime(value["to"]) };
}

/** Minutes after midnight; `undefined` for anything but `HH:MM`, also where a time field takes it. */
function readTime(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const minutes = minutesOf(value);
  return minutes !== undefined && timeValue(minutes) === value ? minutes : undefined;
}

/** The fields of `file` that differ from `values`, the language from the one that shows. */
export function changedFields(file: SettingsFile, values: Settings, language: "de" | "en"): readonly (keyof Settings)[] {
  return FIELDS.filter((name) => {
    if (name === "halves") {
      if (file.values.halves === undefined) return false;
      const next = halfMinutes(file.values.halves);
      const now = halfMinutes(values.halves);
      return HALF_FIELDS.some((field) => next[field] !== now[field]);
    }
    return file.values[name] !== undefined && file.values[name] !== (name === "language" ? language : values[name]);
  });
}

const SHOWN_NAMES = 5;
const SHOWN_LENGTH = 60;

/** The first names of a file as they can stand in a sentence, and how many more there are. */
export function shownNames(names: readonly string[]): { readonly names: readonly string[]; readonly more: number } {
  // A sixth name takes no more room than "1 more".
  const count = names.length === SHOWN_NAMES + 1 ? names.length : SHOWN_NAMES;
  return { names: names.slice(0, count).map(shownName), more: Math.max(0, names.length - count) };
}

/** Without the characters that could turn the sentence round it, and cut by code points. */
function shownName(name: string): string {
  const points = Array.from(name.replace(/[\p{Cc}\p{Bidi_Control}]/gu, ""));
  if (points.length === 0) return "…";
  return points.length > SHOWN_LENGTH ? `${points.slice(0, SHOWN_LENGTH).join("")}…` : points.join("");
}
