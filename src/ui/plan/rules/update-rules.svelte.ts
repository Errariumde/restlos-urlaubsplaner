// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the dialog "Regeln aktualisieren" (docs/dev/en/reference/rule-sets.md, "The dialog of the update"):
// the read of a picked rule set or its refusal, the checked rows, the warning the worker counts for them, and the
// update. The page computes nothing about the plan: the rows, their defaults, the warning and the update come from
// the plan's worker.
import type { EditFailure } from "../../../engine/file/edit.ts";
import { LIMITS } from "../../../engine/file/limits.ts";
import type { RowKey } from "../../../engine/file/rule-set-diff.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { Translate } from "../../calendar/label.ts";
import { refusalSentence } from "../../files/entries.ts";
import { tooLargeToRead, type FileLike } from "../../files/opening.ts";
import type { UnreadablePick } from "../../files/picker.ts";
import { formatDays, formatNumber, pluralCount } from "../../i18n/format.ts";
import { textLanguage, type Locale } from "../../i18n/locale.ts";
import type { CountryMeta, ListedEntry, RuleSetCheck, RuleSetGroup, RuleSetReadOutcome, RuleSetRef, RuleSetRowView, RuleSetView } from "../../worker/protocol.ts";
import { MEBIBYTE } from "../sources/ics-page.svelte.ts";
import { freeDaysWarning, offUnitWarning } from "../settings.ts";

export interface UpdateRulesDeps {
  /** `app.ruleSetRead`: the view, or the refusal; undefined when the worker didn't answer for the plan on screen. */
  readonly read: (text: string) => Promise<RuleSetReadOutcome | undefined>;
  /** `app.ruleSetCheck`: what the update with the chosen rows would do, or why it is refused. */
  readonly check: (chosen: readonly RowKey[]) => Promise<RuleSetCheck | EditFailure | undefined>;
  /** `app.ruleSetUpdate`: true once the state updated, else the reason or false. */
  readonly update: (chosen: readonly RowKey[], count: number) => Promise<boolean | EditFailure>;
  /** The plan's country in the setup data, for the names of states and local rules; undefined when it doesn't come. */
  readonly country: () => Promise<CountryMeta | undefined>;
  /** `app.occupied`: a file opens or a save runs, so the app reads no rule set. */
  readonly occupied: () => boolean;
  readonly t: Translate;
  readonly locale: () => Locale;
}

/**
 * What became of a pick: the dialog shows its read or its refusal, the worker didn't answer, a pick from the menu
 * came while the app is occupied ("busy", the hint line says so), or a newer pick or a reset came first.
 */
export type PickOutcome = "shown" | "failed" | "busy" | "stale";

/** Where the focus goes next; the dialog moves it once it updated, then clears it. */
export type UpdateRulesFocus = "title" | "first" | "failure";

/** A group of rows as the dialog shows it; `bulk`: it has "Alle" and "Keine". */
export interface RowGroup {
  readonly group: RuleSetGroup;
  readonly rows: readonly RuleSetRowView[];
  readonly bulk: boolean;
}

/** A file refused: the sentence, and for a rule set with Errors those entries. */
export interface UpdateRefusal {
  readonly sentence: string;
  readonly entries: readonly ListedEntry[];
}

const GROUPS: readonly RuleSetGroup[] = ["contract", "rules", "sources", "templates"];
/** The refusals of an update that name a limit, with the limit they name. */
const LIMIT_OF: Partial<Record<EditFailure, number>> = {
  rules: LIMITS.rules,
  sources: LIMITS.sources,
  templates: LIMITS.templates,
  references: LIMITS.references,
  fileBytes: LIMITS.fileBytes / MEBIBYTE,
};

export class UpdateRulesState {
  readonly #deps: UpdateRulesDeps;

  /** "empty" before the first pick of an opening, then the read rule set or the refusal. */
  stage = $state<"empty" | "ready" | "refused">("empty");
  view = $state.raw<RuleSetView | undefined>();
  country = $state.raw<CountryMeta | undefined>();
  refusal = $state.raw<UpdateRefusal | undefined>();
  /** The keys of the checked rows, in the view's order. */
  chosen = $state.raw<readonly RowKey[]>([]);
  /** The worker's last answer for the checked rows; kept until the next answer. */
  check = $state.raw<RuleSetCheck | undefined>();
  /** The reason the worker refuses the update with the checked rows, shown in the warning. */
  checkRefused = $state<EditFailure | undefined>();
  /** "Wähle mindestens eine Änderung." after "Aktualisieren" without a row; until a box changes. */
  noRow = $state<string | undefined>();
  /** The refusal of the last "Aktualisieren". */
  failure = $state<string | undefined>();
  focus = $state<UpdateRulesFocus | undefined>();
  /** A picked file is read: another pick of an earlier one changes nothing, and "Andere Datei wählen…" waits. */
  picking = $state(false);
  /** "Aktualisieren" waits for the worker. */
  updating = $state(false);
  /** Raised by each shown pick, so the dialog scrolls the new content to its top. */
  shown = $state(0);
  /** Raised by every pick and reset, so the answers of an earlier one change nothing. */
  #run = 0;
  /** Raised by every check request, so only the newest answer shows. */
  #checkRun = 0;

  constructor(deps: UpdateRulesDeps) {
    this.#deps = deps;
  }

  /** The dialog closed: everything of this opening goes, and its answers that come later change nothing. */
  reset(): void {
    this.#run += 1;
    this.#checkRun += 1;
    this.stage = "empty";
    this.view = undefined;
    this.country = undefined;
    this.refusal = undefined;
    this.chosen = [];
    this.check = undefined;
    this.checkRefused = undefined;
    this.noRow = undefined;
    this.failure = undefined;
    this.focus = undefined;
    this.picking = false;
    this.updating = false;
  }

  /**
   * A picked file, or one whose handle didn't give it: the page refuses a file over the reader's limit or one it can't
   * read, else the worker reads it as a rule set for the plan on screen. "shown" once the dialog has the read or the
   * refusal to show, with the focus for its title. While a file opens or a save runs, the app reads no rule set: a
   * pick from inside the dialog shows that as its refusal, one from the menu (nothing shows yet) gives "busy".
   */
  async pick(file: FileLike | UnreadablePick): Promise<PickOutcome> {
    this.#run += 1;
    const mine = this.#run;
    this.picking = true;
    try {
      if ("unreadable" in file) return this.#refuse(refusalSentence({ code: "unreadable" }, this.#deps.t));
      if (tooLargeToRead(file.size)) return this.#refuse(refusalSentence({ code: "tooLarge" }, this.#deps.t));
      let text: string;
      try {
        text = await file.text();
      } catch {
        return mine === this.#run ? this.#refuse(refusalSentence({ code: "unreadable" }, this.#deps.t)) : "stale";
      }
      if (mine !== this.#run) return "stale";
      if (this.#deps.occupied()) return this.stage === "empty" ? "busy" : this.#refuse(this.#deps.t("updateRules.busy"));
      const [outcome, country] = await Promise.all([this.#deps.read(text), this.#deps.country()]);
      if (mine !== this.#run) return "stale";
      if (outcome === undefined) return "failed";
      if (!outcome.ok) {
        const { refusal } = outcome;
        if (refusal.code === "notRuleSet") return this.#refuse(this.#deps.t("updateRules.notRuleSet"));
        if (refusal.code === "errors") {
          const entries = refusal.report.map((entry): ListedEntry => ({ ...entry, severity: "error" }));
          return this.#refuse(this.#deps.t("updateRules.errors"), entries);
        }
        return this.#refuse(refusalSentence(refusal, this.#deps.t));
      }
      this.#checkRun += 1;
      this.view = outcome.view;
      this.country = country;
      this.refusal = undefined;
      this.chosen = outcome.view.rows.filter((row) => row.checked).map((row) => row.key);
      this.check = "check" in outcome ? outcome.check : undefined;
      this.checkRefused = "refused" in outcome ? outcome.refused : undefined;
      this.noRow = undefined;
      this.failure = undefined;
      this.stage = "ready";
      return this.#shown();
    } finally {
      if (mine === this.#run) this.picking = false;
    }
  }

  #refuse(sentence: string, entries: readonly ListedEntry[] = []): PickOutcome {
    this.#checkRun += 1;
    this.view = undefined;
    this.refusal = { sentence, entries };
    this.chosen = [];
    this.check = undefined;
    this.checkRefused = undefined;
    this.noRow = undefined;
    this.failure = undefined;
    this.stage = "refused";
    return this.#shown();
  }

  #shown(): PickOutcome {
    this.shown += 1;
    this.focus = "title";
    return "shown";
  }

  /** The groups with rows, in their order; within each, the rows that start checked first, each in the view's order. */
  get groups(): readonly RowGroup[] {
    const rows = this.view?.rows ?? [];
    return GROUPS.flatMap((group) => {
      const own = rows.filter((row) => row.group === group);
      if (own.length === 0) return [];
      const ordered = [...own.filter((row) => row.checked), ...own.filter((row) => !row.checked)];
      return [{ group, rows: ordered, bulk: group !== "contract" }];
    });
  }

  isChosen(key: RowKey): boolean {
    return this.chosen.includes(key);
  }

  /** A checkbox's change: the warning is counted again. */
  toggle(key: RowKey, on: boolean): void {
    this.#choose((row) => (row.key === key ? on : this.isChosen(row.key)));
  }

  /** "Alle" and "Keine" of a group. */
  setGroup(group: RuleSetGroup, on: boolean): void {
    this.#choose((row) => (row.group === group ? on : this.isChosen(row.key)));
  }

  #choose(chosen: (row: RuleSetRowView) => boolean): void {
    const view = this.view;
    if (view === undefined) return;
    this.chosen = view.rows.filter(chosen).map((row) => row.key);
    this.noRow = undefined;
    this.#recount();
  }

  /** Asks the worker for the warning of the checked rows; an older answer that comes later is dropped. */
  #recount(): void {
    this.#checkRun += 1;
    const mine = this.#checkRun;
    void this.#deps.check(this.chosen).then((answer) => {
      if (mine !== this.#checkRun) return;
      this.check = typeof answer === "object" ? answer : undefined;
      this.checkRefused = typeof answer === "string" ? answer : undefined;
    });
  }

  /** The rule set's name in the UI language, else its id. */
  #name(ref: RuleSetRef): string {
    return ref.name === undefined ? ref.id : textFor(ref.name, textLanguage(this.#deps.locale()));
  }

  /** The file line, the dialog's description: the rule set's name and revision, and for a newer one the plan's. */
  get fileLine(): string {
    const view = this.view;
    if (view === undefined) return "";
    const locale = this.#deps.locale();
    return this.#deps.t("updateRules.file", {
      relation: view.relation === "newer" ? "newer" : "other",
      name: this.#name(view.ruleSet),
      revision: formatNumber(view.ruleSet.revision, locale),
      planRevision: formatNumber(view.planRuleSet?.revision ?? 0, locale),
    });
  }

  /** The notice of another rule set, a plan without one, or an older or the same revision; undefined for a newer one. */
  get notice(): string | undefined {
    const view = this.view;
    if (view === undefined || view.relation === "newer") return undefined;
    return this.#deps.t("updateRules.notice", {
      relation: view.relation,
      name: this.#name(view.ruleSet),
      planName: view.planRuleSet === undefined ? "" : this.#name(view.planRuleSet),
      planRevision: formatNumber(view.planRuleSet?.revision ?? 0, this.#deps.locale()),
    });
  }

  /** "Unverändert: {count}" when parts or fields match. */
  get unchangedLine(): string | undefined {
    const count = this.view?.unchanged ?? 0;
    return count > 0 ? this.#deps.t("updateRules.unchanged", { count: formatNumber(count, this.#deps.locale()) }) : undefined;
  }

  /** Nothing differs: the dialog says that the plan matches. */
  get matches(): boolean {
    return this.view !== undefined && this.view.rows.length === 0;
  }

  /** "Aktualisieren" is offered: there are rows, or nothing differs and the update records the rule set. */
  get canUpdate(): boolean {
    return this.view !== undefined && (!this.matches || this.view.recordable);
  }

  /** The warning's lines: the days left when they change, the leave off the new unit, the leave on days off; or the refusal. */
  get warningLines(): readonly string[] {
    const { t } = this.#deps;
    const locale = this.#deps.locale();
    if (this.checkRefused !== undefined) return [this.refusedText(this.checkRefused)];
    const check = this.check;
    if (check === undefined) return [];
    return [this.#leftText(check), offUnitWarning(check, t, locale), freeDaysWarning(check.freeDays, t, locale)].filter((line) => line !== undefined);
  }

  /**
   * The days left before and after the update when they differ. An amount below zero is written as the allowance
   * panel writes it, as days over the allowance.
   */
  #leftText({ before, after }: RuleSetCheck): string | undefined {
    if (after === before) return undefined;
    const locale = this.#deps.locale();
    const kind = before < 0 ? (after < 0 ? "over" : "overLeft") : after < 0 ? "leftOver" : "left";
    return this.#deps.t("updateRules.left", {
      kind,
      after: formatDays(Math.abs(after), locale),
      afterCount: pluralCount(after),
      before: formatDays(Math.abs(before), locale),
      beforeCount: pluralCount(before),
    });
  }

  /** A refused update in words, with the limit it names. */
  refusedText(reason: EditFailure | "other"): string {
    const limit = reason === "other" ? undefined : LIMIT_OF[reason];
    const known = reason === "noChoice" || reason === "sourceDays" || limit !== undefined;
    return this.#deps.t("updateRules.refused", { reason: known ? reason : "other", max: formatNumber(limit ?? 0, this.#deps.locale()) });
  }

  /**
   * "Aktualisieren": the checked rows as one update, true once it is made and the dialog closes. Without a checked row
   * it records a recordable rule set, else it says to choose one, with the focus on the first checkbox. A refusal
   * shows in the dialog with the focus on it. An answer after a reset changes nothing.
   */
  async submit(): Promise<boolean> {
    const view = this.view;
    if (this.stage !== "ready" || view === undefined || this.updating || !this.canUpdate) return false;
    const chosen = this.chosen;
    if (chosen.length === 0 && !view.recordable) {
      this.noRow = this.#deps.t("updateRules.noRow");
      this.focus = "first";
      return false;
    }
    const mine = this.#run;
    this.failure = undefined;
    this.updating = true;
    const outcome = await this.#deps.update(chosen, chosen.length);
    if (mine !== this.#run) return false;
    this.updating = false;
    if (outcome === true) return true;
    this.failure = this.refusedText(outcome === false ? "other" : outcome);
    this.focus = "failure";
    return false;
  }
}
