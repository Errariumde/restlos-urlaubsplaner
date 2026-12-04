// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the Kalenderquellen dialog's page for another plan's leave (docs/dev/en/reference/calendar-sources.md,
// "Leave from another plan"): the read of a picked plan file, the new source's name and colour, or "Ersetzen" for
// the source that already shows that plan, the notices of the read, and the add or the replacement.
import type { PlanPeriod } from "../../../engine/counting/types.ts";
import type { EditFailure } from "../../../engine/file/edit.ts";
import { LIMITS } from "../../../engine/file/limits.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { Text } from "../../../engine/file/types.ts";
import type { Translate } from "../../calendar/label.ts";
import { refusalSentence } from "../../files/entries.ts";
import { tooLargeToRead } from "../../files/opening.ts";
import { formatNumber } from "../../i18n/format.ts";
import type { Locale } from "../../i18n/locale.ts";
import type { OtherPlanReadOutcome, OtherPlanSetup, SourceMeta } from "../../worker/protocol.ts";
import { MEBIBYTE } from "./ics-page.svelte.ts";
import type { SourceResult } from "./results.ts";
import { freeSlot, type NameError, type PickedFile, type SourcesPage } from "./sources.svelte.ts";

export interface OtherPlanDeps {
  /** The plan's sources, as they are now. */
  readonly sources: () => readonly SourceMeta[];
  /**
   * `app.otherPlanRead`: the read or the refusal; undefined when the worker didn't answer for the plan on screen.
   * `unnamed` names the plan of a calendar file without a name.
   */
  readonly read: (text: string, unnamed: string) => Promise<OtherPlanReadOutcome | undefined>;
  /** `app.otherPlanAdd`: true once the state updated, else the reason or false. */
  readonly add: (setup: OtherPlanSetup, names: { readonly de: string; readonly en: string }) => Promise<boolean | EditFailure>;
  /** `app.otherPlanReplace`: true once the state updated, else the reason or false. */
  readonly replace: (source: string, names: { readonly de: string; readonly en: string }) => Promise<boolean | EditFailure>;
  /** The iCal import of `file`, for the refusal of a calendar that isn't a leave export; the file isn't picked again. */
  readonly toIcs: (file: PickedFile) => void;
  /** A plan period as the app writes it, such as "2028". */
  readonly periodText: (period: PlanPeriod) => string;
  readonly t: Translate;
  readonly locale: () => Locale;
}

/** A control of the page that takes the focus. */
export type OtherPlanFocus = "heading" | "name";

type Read = Extract<OtherPlanReadOutcome, { ok: true }>;

export class OtherPlanPageState {
  readonly #deps: OtherPlanDeps;
  readonly #list: SourcesPage;

  /** The name of the file the page shows. */
  file = $state("");
  /** The read the page shows. */
  #read = $state.raw<Read | undefined>();
  name = $state("");
  nameError = $state<NameError | undefined>();
  /** The colour radio's value, `accent-N`. */
  color = $state("accent-1");
  /** Where the focus goes next; the page moves it once it updated, then clears it. */
  focus = $state<OtherPlanFocus | undefined>();
  /** An add or a replacement in flight: a second press sends nothing. */
  #adding = false;

  constructor(deps: OtherPlanDeps, list: SourcesPage) {
    this.#deps = deps;
    this.#list = list;
  }

  /** Every opening of the dialog starts afresh. */
  reset(): void {
    this.#read = undefined;
    this.focus = undefined;
  }

  /** The heading, "Urlaub aus „{file}“". */
  get heading(): string {
    return this.#deps.t("sources.other.heading", { file: this.file });
  }

  /** What the page is for, above the name: one's own leave, not another person's; not on the Ersetzen page. */
  get intro(): string | undefined {
    return this.replacing ? undefined : this.#deps.t("sources.other.intro");
  }

  /** A source already shows the plan read: the page replaces its leave and has no name or colour. */
  get replacing(): boolean {
    return this.#read?.existing !== undefined;
  }

  /** The name of the source that already shows the plan, in the UI language. */
  get #existingName(): string {
    const existing = this.#read?.existing;
    return existing === undefined ? "" : this.#list.nameOf(existing);
  }

  /** The line above "Ersetzen": which source shows the plan and what the replacement keeps. */
  get replaceLine(): string | undefined {
    return this.replacing ? this.#deps.t("sources.other.replaceLine", { name: this.#existingName }) : undefined;
  }

  /** How many days of the plan read lie in the plan on screen's period. */
  get daysLine(): string {
    const days = this.#read?.days ?? 0;
    return this.#deps.t("sources.other.days", { count: days, number: formatNumber(days, this.#deps.locale()) });
  }

  /** The read's notices in words, above the actions; for a calendar file, then the events a calendar changed. */
  get notices(): readonly string[] {
    const { t, locale } = this.#deps;
    const name = this.#existingName;
    const lines = (this.#read?.notices ?? []).flatMap((notice) =>
      // `differentPlan` gets no text: the worker finds the existing source by the read plan's id, so the plan imported
      // before always has that id.
      notice.code === "differentPlan" ? [] : [t("sources.other.notice", { code: notice.code, name })],
    );
    const changed = this.#read?.changed ?? 0;
    return changed > 0 ? [...lines, t("sources.other.changedIcs", { count: changed, number: formatNumber(changed, locale()) })] : lines;
  }

  /** The primary action's text. */
  get submitText(): string {
    return this.replacing ? this.#deps.t("sources.other.replace") : this.#deps.t("sources.ics.submit");
  }

  /**
   * The picked file of "Urlaub aus anderem Plan…", a plan file or a calendar file of restlos: one over the reader's
   * limit is refused before it is read. A refusal stays on the list with the reason at the top, another calendar's
   * with "Als iCal-Datei hinzufügen…" after it, and a calendar over the iCal import's limits with that import's
   * texts; otherwise the page shows the read. While the file is
   * read, the add area is disabled and another pick does nothing; an answer after a new opening of the dialog
   * changes nothing.
   */
  async pick(file: PickedFile): Promise<void> {
    const ticket = this.#list.startPick();
    if (ticket === undefined) return;
    try {
      await this.#pick(file, ticket);
    } finally {
      this.#list.endPick(ticket);
    }
  }

  async #pick(file: PickedFile, ticket: number): Promise<void> {
    const { t, locale } = this.#deps;
    if (tooLargeToRead(file.size)) {
      this.#list.refuse(refusalSentence({ code: "tooLarge" }, t));
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      if (this.#list.counts(ticket)) this.#list.refuse(refusalSentence({ code: "unreadable" }, t));
      return;
    }
    if (!this.#list.counts(ticket)) return;
    const outcome = await this.#deps.read(text, t("sources.other.unnamedIcs"));
    if (outcome === undefined || !this.#list.counts(ticket)) return;
    if (!outcome.ok) {
      const { refusal } = outcome;
      const limit = refusal.code === "limitExceeded" ? refusal.data?.limit : undefined;
      if (refusal.code === "notOwnIcs") {
        // The iCal import takes the text read here.
        const read: PickedFile = { name: file.name, size: file.size, text: () => Promise.resolve(text) };
        this.#list.refuse(t("sources.other.notOwnIcs", { file: file.name }), [], { label: t("sources.other.addAsIcs"), run: () => this.#deps.toIcs(read) });
        return;
      }
      if (limit === "icsBytes" || limit === "icsEvents") {
        // As the iCal import says of the same file.
        const reason = limit === "icsBytes" ? "tooLarge" : "tooManyEvents";
        this.#list.refuse(t("sources.ics.refused", { reason, file: file.name, max: formatNumber(LIMITS.icsBytes / MEBIBYTE, locale()) }));
        return;
      }
      if (refusal.code === "unreadableIcs") {
        this.#list.refuse(t("sources.other.unreadableIcs", { file: file.name }));
        return;
      }
      const spans = limit === "entriesPerSource";
      this.#list.refuse(
        refusal.code === "selfImport" || refusal.code === "notAPlan" || spans
          ? t("sources.other.refused", { reason: spans ? "entriesPerSource" : refusal.code, max: formatNumber(LIMITS.entriesPerSource, locale()) })
          : refusal.code === "brokenOwnIcs"
            ? t("sources.other.brokenOwnIcs", { file: file.name })
            : refusalSentence(refusal, t),
      );
      return;
    }
    this.#read = outcome;
    this.file = file.name;
    this.name = this.#namePreset(outcome.period);
    this.nameError = undefined;
    this.color = freeSlot(this.#deps.sources());
    this.#list.show("other");
    this.focus = "heading";
  }

  /** "Urlaub {period}", as New names the source of the previous period's leave. */
  #namePreset(period: PlanPeriod): string {
    return this.#deps.t("new.nextPeriod.sourceName", { period: this.#deps.periodText(period) });
  }

  /** "Abbrechen" and Escape: back to the list, with the focus on "Urlaub aus anderem Plan…". */
  cancel(): void {
    this.#list.show("list");
    this.#list.focus = { adder: "other" };
  }

  inputName(text: string): void {
    this.name = text;
    this.nameError = undefined;
  }

  chooseColor(value: string): void {
    this.color = value;
  }

  /**
   * "Hinzufügen": without a valid name it shows the name's error with the focus on it and sends nothing; otherwise the
   * read becomes a new source, one edit. "Ersetzen": the read goes into the source that shows the plan, one edit. The
   * list then shows the source with the focus on its checkbox and states the result. A refusal shows at the top of
   * the page. An add or a replacement of an earlier opening of the dialog only keeps its result for that opening's
   * close.
   */
  async submit(): Promise<void> {
    const read = this.#read;
    if (read === undefined || this.#adding) return;
    const existing = read.existing;
    const name = existing === undefined ? this.name.trim() : this.#existingName;
    if (existing === undefined && (name === "" || [...name].length > LIMITS.shortText)) {
      this.nameError = name === "" ? "empty" : "long";
      this.focus = "name";
      return;
    }
    this.#adding = true;
    await this.#list.run(async () => {
      try {
        const before = this.#deps.sources().map((source) => source.id);
        const outcome =
          existing === undefined
            ? await this.#deps.add({ name, color: { slot: this.color } }, { de: name, en: name })
            : await this.#deps.replace(existing.id, names(existing.name));
        if (outcome === false) return;
        // A refusal of an earlier opening's add has no page left to show on.
        if (outcome !== true && !this.#list.current) return;
        if (outcome === "name") {
          this.nameError = "long";
          this.focus = "name";
          return;
        }
        if (outcome !== true) {
          const reason = outcome === "sources" || outcome === "sourceDays" ? outcome : existing === undefined ? "add" : "replace";
          this.#list.refuse(this.#deps.t("sources.other.editRefused", { reason, max: formatNumber(LIMITS.sources, this.#deps.locale()) }));
          return;
        }
        const id = existing?.id ?? this.#deps.sources().find((source) => !before.includes(source.id))?.id;
        const result: SourceResult = { kind: existing === undefined ? "added" : "replaced", name };
        if (!this.#list.current) {
          this.#list.keep(result);
          return;
        }
        this.#list.show("list");
        this.#list.announce(result);
        this.#list.focus = id === undefined ? "add" : { row: id, control: "visible" };
      } finally {
        this.#adding = false;
      }
    });
  }
}

/** A name in German and English, for the step's label. */
function names(name: Text): { de: string; en: string } {
  return { de: textFor(name, "de"), en: textFor(name, "en") };
}
