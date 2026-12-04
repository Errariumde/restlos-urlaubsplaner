// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fileCommands } from "../../../src/ui/files/commands.svelte.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { app } from "../../../src/ui/state/app.svelte.ts";
import type { PlanState } from "../../../src/ui/worker/protocol.ts";

// The app state module starts the engine's worker from this virtual module (src/ui/vite-env.d.ts).
vi.mock("virtual:restlos-worker", () => ({ default: "/* worker */" }));

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const file = {} as HTMLElement;
const more = {} as HTMLElement;

beforeEach(() => {
  app.state = {} as PlanState;
  fileCommands.closeSaveRuleSet();
  fileCommands.opener = undefined;
});

describe("fileCommands.openSaveRuleSet", () => {
  it("opens the dialog with its opener, and its close closes it", () => {
    fileCommands.openSaveRuleSet(file);
    expect(fileCommands.saveRuleSetOpen).toBe(true);
    expect(fileCommands.opener).toBe(file);
    fileCommands.closeSaveRuleSet();
    expect(fileCommands.saveRuleSetOpen).toBe(false);
  });

  it("takes the opener of the last opening", () => {
    fileCommands.openSaveRuleSet(file);
    fileCommands.closeSaveRuleSet();
    fileCommands.openSaveRuleSet(more);
    expect(fileCommands.opener).toBe(more);
  });

  it("does nothing without a plan", () => {
    app.state = undefined;
    fileCommands.openSaveRuleSet(file);
    expect(fileCommands.saveRuleSetOpen).toBe(false);
    expect(fileCommands.opener).toBeUndefined();
  });
});

describe("the prompt over unsaved changes", () => {
  const t = (lang: "de" | "en", key: string, args: Record<string, string>): string => String(new IntlMessageFormat(catalogs[lang][key] ?? key, lang).format(args));

  it.each([
    ["plan", "plan"],
    ["ruleSet", "ruleSet"],
  ] as const)("says what the %s on screen is", (kind, expected) => {
    app.state = { meta: { kind }, changed: true } as unknown as PlanState;
    fileCommands.close(file);
    expect(fileCommands.prompt).toMatchObject({ next: "close", kind: expected, restored: false });
    fileCommands.cancelPrompt();
    expect(fileCommands.prompt).toBeUndefined();
  });

  it("names a rule set in its text, before Close, Open and New", () => {
    for (const next of ["close", "open", "new"]) {
      expect(t("de", "prompt.unsaved.text", { next, kind: "ruleSet" })).toMatch(/^Dieses Regelwerk hat ungespeicherte Änderungen\. /u);
      expect(t("en", "prompt.unsaved.text", { next, kind: "ruleSet" })).toMatch(/^This rule set has unsaved changes\. /u);
      expect(t("de", "prompt.unsaved.text", { next, kind: "plan" })).toMatch(/^Dein Plan hat Änderungen/u);
    }
    expect(t("de", "new.unsaved.text", { restored: "no", kind: "ruleSet" })).toMatch(/^Dieses Regelwerk hat ungespeicherte Änderungen\. /u);
    expect(t("en", "new.unsaved.text", { restored: "no", kind: "ruleSet" })).toMatch(/^This rule set has unsaved changes\. /u);
    expect(t("de", "new.unsaved.text", { restored: "no", kind: "plan" })).toMatch(/^Dieser Plan hat ungespeicherte Änderungen\. /u);
  });
});
