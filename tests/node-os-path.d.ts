// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Node path and system functions the tests use; the project has no @types/node (no new packages).
// For tests only: src/ must not import Node modules (ESLint no-restricted-imports in eslint.config.js).
declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:path" {
  export function join(...parts: string[]): string;
  export function dirname(path: string): string;
  export function resolve(...parts: string[]): string;
}
