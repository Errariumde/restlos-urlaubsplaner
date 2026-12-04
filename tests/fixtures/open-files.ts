// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Files the open dialog's end-to-end tests open (e2e/open.spec.ts), with what reading them gives. Playwright can't
// load the reader, whose holiday data are JSON modules imported without an import attribute; so
// tests/ui/files/open-files.test.ts checks these values against `readFile`.

/** Refused with `invalidCore`: a plan file without contract and plan. */
export const INVALID_CORE = '{"schema":"restlos/1","kind":"plan","id":"x","revision":1}';
/** How many Errors reading `INVALID_CORE` finds, all of which its refusal lists. */
export const INVALID_CORE_ERRORS = 2;

/** Refused with `notJson`: a bare word in place of a key. */
export const NOT_JSON = '{\n  "schema": "restlos/1",\n  oops\n}';
/** Where `NOT_JSON`'s syntax error is. */
export const NOT_JSON_AT = { line: 3, column: 3 };
