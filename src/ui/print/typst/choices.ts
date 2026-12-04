// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The options of the print dialog's "Vorlage" select (docs/dev/en/reference/print.md, "The Typst part").
import { textFor } from "../../../engine/file/text.ts";
import type { Translate } from "../../calendar/label.ts";
import type { TemplateMeta } from "../../worker/protocol.ts";
import type { SheetKind } from "../sheet.ts";
import { sheetName } from "./download.ts";
import { BUILT_IN, templateUnusable } from "./own.ts";

/** An option of the "Vorlage" select. */
export interface TemplateChoice {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

/**
 * The options of the "Vorlage" select for the chosen `sheet`: "Eingebaut: {sheet}", then each own template by its
 * name in `lang`, in the plan's order; one the writers can't take is disabled, with its reason after the name
 * (`typ.unusable`). Undefined without own templates: then the select doesn't show.
 */
export function templateChoices(templates: readonly TemplateMeta[], sheet: SheetKind, t: Translate, lang: string): readonly TemplateChoice[] | undefined {
  if (templates.length === 0) return undefined;
  const builtIn: TemplateChoice = { value: BUILT_IN, label: t("typ.templateBuiltIn", { sheet: sheetName(sheet, t) }) };
  return [
    builtIn,
    ...templates.map((meta): TemplateChoice => {
      const name = textFor(meta.name, lang);
      const unusable = templateUnusable(meta);
      return unusable === undefined ? { value: meta.id, label: name } : { value: meta.id, label: t("typ.unusable", { name, reason: unusable === "header" ? "header" : "api" }), disabled: true };
    }),
  ];
}
