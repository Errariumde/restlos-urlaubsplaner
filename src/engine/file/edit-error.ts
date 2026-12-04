// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/**
 * Why an edit is refused, for the dialog to name. The settings: `range`, `allowance`, `minUnit`, `week`, `state`,
 * `options` and `name` (also a source's name). The limits: `sources`, `entries` (of one source), `except` (of one
 * entry) and `sourceDays` (in the period's computation window). `source` for an added, replaced or recoloured
 * source the reader would drop or report on. `unknownSource` for an id that isn't in the plan. The templates:
 * `templates` for a template over the limit of templates, `template` for an added or edited template the reader
 * would drop or report on, one of its images included, `unknownTemplate` for an id that isn't in the plan, and
 * `fileBytes` for a template edit after which the file, even written without indentation, would be larger than the
 * reader takes and larger than before (for an update from a rule set too). An update from a rule set: `noChoice`
 * when no row is chosen and the difference isn't `recordable` (the rule set has the plan's `ruleSet` id and the
 * same or an older revision), `rules` and `references` over their limits, besides `sources`, `templates`,
 * `sourceDays` and `fileBytes`.
 */
export type EditFailure =
  | "range"
  | "allowance"
  | "minUnit"
  | "week"
  | "state"
  | "options"
  | "name"
  | "sources"
  | "entries"
  | "except"
  | "sourceDays"
  | "source"
  | "unknownSource"
  | "templates"
  | "template"
  | "unknownTemplate"
  | "fileBytes"
  | "rules"
  | "references"
  | "noChoice";

/** The RangeError of a refused edit, with the reason the dialog names. */
export class EditError extends RangeError {
  readonly reason: EditFailure;

  constructor(reason: EditFailure, message: string) {
    super(message);
    this.name = "EditError";
    this.reason = reason;
  }
}
