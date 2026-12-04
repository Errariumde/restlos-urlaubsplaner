// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The envelope of every record the app keeps in the browser: the app version that wrote it, for a person who looks
// at the database, and the schema of its value.
import { version } from "../../../package.json";

/** The newest schema this version reads and the one it writes. */
export const SCHEMA = 1;

export interface Envelope {
  readonly app: string;
  readonly schema: number;
  readonly value: unknown;
}

export function wrap(value: unknown): Envelope {
  return { app: version, schema: SCHEMA, value };
}

/** The value of a record; undefined for a newer record and for anything that isn't an envelope. */
export function unwrap(record: unknown): unknown {
  if (typeof record !== "object" || record === null) return undefined;
  if (!("app" in record && "schema" in record && "value" in record)) return undefined;
  if (typeof record.app !== "string" || typeof record.schema !== "number") return undefined;
  return record.schema <= SCHEMA ? record.value : undefined;
}

/** A newer version of the app wrote the record: this one never overwrites it. The rest of its envelope may differ. */
export function isNewer(record: unknown): boolean {
  return typeof record === "object" && record !== null && "schema" in record && typeof record.schema === "number" && record.schema > SCHEMA;
}
