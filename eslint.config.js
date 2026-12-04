// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import svelte from "eslint-plugin-svelte";
import tseslint from "typescript-eslint";
import svelteConfig from "./svelte.config.js";

const BROWSER_ONLY = "The engine and the app run in the browser; Node modules are for scripts and tests only.";
const NODE_MODULES = ["fs", "path", "os", "child_process", "http", "https", "net"];
const BUILD_ONLY =
  "markdown-it and scripts/ are for the build only: the help is converted at build time, and an import would pull them into the single HTML file (docs/dev/en/reference/help.md, \"Build and data\").";
const NODE_PATHS = [...NODE_MODULES.map((name) => ({ name, message: BROWSER_ONLY })), { name: "markdown-it", message: BUILD_ONLY }];
const NODE_PATTERNS = [
  { group: ["node:*", ...NODE_MODULES.map((name) => `${name}/*`)], message: BROWSER_ONLY },
  { group: ["markdown-it/*", "**/scripts/**", "**/scripts"], message: BUILD_ONLY },
];
const ICAL_ONLY = {
  name: "ical.js",
  message: "Only the iCal reader in src/import/ical/ imports ical.js (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};
const ENGINE_NOT_IMPORT = {
  group: ["**/import/**", "**/import"],
  message: "The engine never imports src/import/; the reader imports the engine (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};
// The engine's own src/engine/export/ is "../export" from a module one folder down, so the paths into src/export/
// are told apart by how far they climb: out of src/engine/ and then into export/.
const ENGINE_NOT_EXPORT_MESSAGE =
  "The engine never imports src/export/; the writers import the engine (docs/dev/en/reference/architecture.md, \"Calendar file writer\" and \"Typst export writers\").";
const ENGINE_NOT_EXPORT_TOP = { regex: "^(\\./)?(\\.\\./)+export(/|$)", message: ENGINE_NOT_EXPORT_MESSAGE };
const ENGINE_NOT_EXPORT = { regex: "^(\\./)?(\\.\\./){2,}export(/|$)", message: ENGINE_NOT_EXPORT_MESSAGE };
const EXPORT_NOT_READER = {
  regex: "(^|/)import/ical(/(?!zone$)|$)",
  message: "The calendar file's writer imports only the time zones of the iCal reader (docs/dev/en/reference/architecture.md, \"Calendar file writer\").",
};
const EXPORT_NOT_UI = {
  group: ["**/ui/**", "**/ui"],
  message: "The writers of the calendar file and of the Typst export never import the UI (docs/dev/en/reference/architecture.md, \"Calendar file writer\" and \"Typst export writers\").",
};

const PAGE_NOT_READER = {
  group: ["**/import/ical/**", "**/import/ical"],
  message: "Only the worker imports the iCal reader; on the page it would pull ical.js into the page (docs/dev/en/reference/architecture.md, \"iCal reader\").",
};
// The calendar file's modules that the page imports.
const PAGE_MODULES = ["write", "text", "stamp", "uid"];
const PAGE_EXPORT = PAGE_MODULES.map((name) => `src/export/ics/${name}.ts`);
// Any path into src/export/ics/, however it is spelled, but the plain ones of these modules.
const PAGE_NOT_PLACE = {
  regex: `^(?!(\\.\\./)+export/ics/(${PAGE_MODULES.join("|")})(\\.ts)?$)(.*/)?export/(.*/)?ics(/|$)`,
  message: "The page imports only the calendar file's text and ids; its other modules pull in the iCal reader's time zones (docs/dev/en/reference/architecture.md, \"Calendar file writer\").",
};
const TYPST_NOT_READER = {
  group: ["**/import/ical/**", "**/import/ical"],
  message: "The Typst export writers import nothing of the iCal reader (docs/dev/en/reference/architecture.md, \"Typst export writers\").",
};
const TYPST_NOT_PLACE = {
  regex: "(^|/)(place|clock)(\\.|/|$)",
  message: "The Typst export writers import neither the calendar file's placing nor its clock times, which pull in the iCal reader's time zones (docs/dev/en/reference/architecture.md, \"Typst export writers\").",
};
const TEXT_NOT_PLACE = {
  regex: "(^|/)(place|clock)(\\.|/|$)",
  message: "The page imports the calendar file's text, which has no time zones (docs/dev/en/reference/architecture.md, \"Calendar file writer\").",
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
  // Later blocks replace the rule's options for their files, so each repeats the Node modules and the build-only imports.
  {
    files: ["src/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: NODE_PATTERNS }] },
  },
  {
    files: ["src/import/ical/**"],
    rules: { "no-restricted-imports": ["error", { paths: NODE_PATHS, patterns: NODE_PATTERNS }] },
  },
  {
    files: ["src/export/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, EXPORT_NOT_READER, EXPORT_NOT_UI] }] },
  },
  {
    files: ["src/export/typst/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, TYPST_NOT_READER, EXPORT_NOT_UI, TYPST_NOT_PLACE] }] },
  },
  {
    files: [...PAGE_EXPORT, "src/export/text.ts"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, PAGE_NOT_READER, EXPORT_NOT_UI, TEXT_NOT_PLACE] }] },
  },
  {
    files: ["src/ui/**"],
    ignores: WORKER,
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, PAGE_NOT_READER, PAGE_NOT_PLACE] }] },
  },
  {
    files: ["src/engine/**"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, ENGINE_NOT_IMPORT, ENGINE_NOT_EXPORT] }] },
  },
  {
    files: ["src/engine/*"],
    rules: { "no-restricted-imports": ["error", { paths: [...NODE_PATHS, ICAL_ONLY], patterns: [...NODE_PATTERNS, ENGINE_NOT_IMPORT, ENGINE_NOT_EXPORT_TOP] }] },
  },
);
