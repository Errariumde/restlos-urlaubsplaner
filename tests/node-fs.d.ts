// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The few Node file functions the tests use; the project has no @types/node (no new packages).
// For tests only: src/ must not import Node modules (ESLint no-restricted-imports in eslint.config.js).
declare module "node:fs" {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readFileSync(path: string): Uint8Array;
  export function readdirSync(path: string): string[];
  export function readdirSync(path: string, options: { recursive: true; encoding: "utf8" }): string[];
  export function writeFileSync(path: string, data: string | Uint8Array): void;
  export function mkdirSync(path: string, options: { recursive: true }): void;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options: { recursive: true; force: true }): void;
  export function symlinkSync(target: string, path: string): void;
}
