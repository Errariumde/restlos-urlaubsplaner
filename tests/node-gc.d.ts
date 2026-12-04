// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The parts of Node's v8 and vm modules the tests use to run the garbage collector; the project has no @types/node (no
// new packages). For tests only: src/ must not import Node modules (ESLint no-restricted-imports in eslint.config.js).
declare module "node:v8" {
  export function setFlagsFromString(flags: string): void;
}
declare module "node:vm" {
  export function runInNewContext(code: string): unknown;
}
