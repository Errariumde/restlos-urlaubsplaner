// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, describe, expect, it } from "vitest";
import { i18n } from "../../../src/ui/i18n/i18n.svelte.ts";
import { localeForLanguage } from "../../../src/ui/i18n/locale.ts";
import { settings } from "../../../src/ui/state/settings.svelte.ts";

const browser = localeForLanguage(navigator.language);

afterEach(() => {
  settings.set("language", undefined);
  i18n.override = undefined;
});

describe("the language", () => {
  it("is the browser's without a choice, and the chosen one after it", () => {
    expect(i18n.locale).toBe(browser);
    for (const language of ["de", "en"] as const) {
      i18n.choose(language);
      expect(i18n.locale).toBe(language);
      expect(settings.values.language).toBe(language);
    }
    settings.set("language", undefined);
    expect(i18n.locale).toBe(browser);
  });

  it("doesn't store an override, which lasts until a choice", () => {
    i18n.override = "en-XA";
    expect(i18n.locale).toBe("en-XA");
    expect(settings.values.language).toBeUndefined();
    i18n.choose("de");
    expect(i18n.locale).toBe("de");
  });
});
