// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import svelte from "eslint-plugin-svelte";
import tseslint from "typescript-eslint";
import svelteConfig from "./svelte.config.js";

const BROWSER_ONLY = "The engine and the app run in the browser; Node modules are for scripts and tests only.";
const NODE_MODULES = ["fs", "path", "os", "child_process", "http", "https", "net"];
const NODE_PATHS = NODE_MODULES.map((name) => ({ name, message: BROWSER_ONLY }));
const NODE_PATTERNS = [{ group: ["node:*", ...NODE_MODULES.map((name) => `${name}/*`)], message: BROWSER_ONLY }];
const ICAL_ONLY = {
  name: "ical.js",
  message: "Only the iCal reader in src/import/ical/ imports ical.js (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};
const ENGINE_NOT_IMPORT = {
  group: ["**/import/**", "**/import"],
  message: "The engine never imports src/import/; the reader imports the engine (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};

const PAGE_NOT_READER = {
  group: ["**/import/ical/**", "**/import/ical"],
  message: "Only the worker imports the iCal reader; on the page it would pull ical.js into the page (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};
// The modules under src/ui/ that run in the worker (docs/dev/en/reference/architecture.md, "Engine").
const WORKER = ["src/ui/worker/session.ts", "src/ui/worker/serve.ts", "src/ui/worker/engine-worker.ts"];

export default defineConfig(
  { ignores: ["coverage/", "dist/", "dist-gallery/", "playwright-report/", "test-results/", ".direnv/", ".superpowers/"] },
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  svelte.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        // Both programs: the engine, scripts and tests (tsconfig.json) and the UI, e2e tests and build
        // configs with the DOM types (tsconfig.ui.json).
        project: ["./tsconfig.json", "./tsconfig.ui.json"],
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".svelte"],
      },
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: { parserOptions: { parser: tseslint.parser, svelteConfig } },
    // TypeScript checks undefined names (typescript-eslint turns the rule off for .ts files the same way).
    rules: { "no-undef": "off" },
  },
  {
    // Svelte state modules (runes in plain TypeScript files).
    files: ["**/*.svelte.ts"],
    languageOptions: { parserOptions: { parser: tseslint.parser, svelteConfig } },
  },
  { files: ["**/*.js"], extends: [tseslint.configs.disableTypeChecked] },
  {
    files: ["src/engine/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "Date", message: "The engine counts calendar days as integer day numbers (docs/dev/en/reference/architecture.md, \"Day numbers\")." },
      ],
    },
  },
  // Later blocks replace the rule's options for their files, so each repeats the Node modules.
  {
    files: ["src/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: NODE_PATTERNS }] },
  },
  {
    files: ["src/import/ical/**"],
    rules: { "no-restricted-imports": ["error", { paths: NODE_PATHS, patterns: NODE_PATTERNS }] },
  },
  {
    files: ["src/ui/**"],
    ignores: WORKER,
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, PAGE_NOT_READER] }] },
  },
  {
    files: ["src/engine/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, ENGINE_NOT_IMPORT] }] },
  },
);
