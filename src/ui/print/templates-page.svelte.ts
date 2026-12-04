// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the print dialog's Vorlagen page (docs/dev/en/reference/print.md, "The Vorlagen page"): the plan's own
// Typst templates, loaded from a file, given images, exported as a project and removed, each change one edit of the
// plan on screen; the live line with the last result, the refusal, the inline confirmations, and where the focus goes.
// The actions run one after another, each on the plan as the one before left it.
import type { EditFailure } from "../../engine/file/edit.ts";
import { decodedBytes, encodeBase64, imageProblem } from "../../engine/file/image-check.ts";
import { imageKey } from "../../engine/file/image-key.ts";
import { LIMITS } from "../../engine/file/limits.ts";
import { textFor } from "../../engine/file/text.ts";
import type { TemplateImage } from "../../engine/file/types.ts";
import type { Translate } from "../calendar/label.ts";
import type { TemplateResult } from "../calendar/status.ts";
import { formatList, formatNumber } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { TemplateEdit, TemplateMeta, TemplateText } from "../worker/protocol.ts";
import type { PrintSheet, SheetKind } from "./sheet.ts";
import { sheetName } from "./typst/download.ts";
import { loadTemplate, type LoadedTemplate } from "./typst/load.ts";
import { templateUnusable, usableTemplate, type Unusable } from "./typst/own.ts";

/** A control of a row that takes the focus: its name, the confirmation's "Abbrechen", or a button. */
export type TemplateRowControl = "name" | "cancel" | "remove" | "images" | "export";

/** Where the focus goes once the page has updated: the heading, the refusal, "Vorlage laden…", or a row's control. */
export type TemplatesFocus = "heading" | "refusal" | "load" | { readonly row: string; readonly control: TemplateRowControl };

/** A file picked on the page; a `File` has all of it. Only its first bytes up to a limit are read. */
export interface PickedFile {
  readonly name: string;
  readonly size: number;
  slice(start: number, end: number): { arrayBuffer(): Promise<ArrayBuffer> };
}

/** What the live line states: an edit's result, or a download with its file name. */
export type TemplatesResult = TemplateResult | { readonly kind: "exported"; readonly file: string };

/** The inline confirmation of a row: removing it, or replacing it by the loaded file of the same name. */
export type Confirmation = { readonly kind: "remove"; readonly id: string } | { readonly kind: "replace"; readonly id: string; readonly loaded: LoadedTemplate };

export interface TemplatesDeps {
  /** The plan's templates, as they are now. */
  readonly templates: () => readonly TemplateMeta[];
  /** `app.templateEdit`: true once the state updated, else the reason or false. */
  readonly edit: (edit: TemplateEdit, name: string) => Promise<boolean | EditFailure>;
  /** `app.template`: the stored text and images of the template `id`, undefined when it has none or can't answer. */
  readonly storedTemplate: (id: string) => Promise<TemplateText | undefined>;
  /**
   * The dialog's press for a template of `sheet`, with the click's `detail`: the sheet with the dialog's current
   * choices to write, `noRows` when no row of the leave overview is ticked, or undefined when the press does nothing.
   */
  readonly press: (sheet: SheetKind, detail: number) => PrintSheet | "noRows" | undefined;
  /** A click with its `detail` is a press, by the dialog's rules: not the second click of a double click, nor a held key's repeat. */
  readonly once: (detail: number) => boolean;
  /** The dialog's press for a template of `sheet` is unavailable for a moment, as "Drucken…" is. */
  readonly waiting: (sheet: SheetKind) => boolean;
  /** The worker died: true, and the dialog shows its alert again; nothing else happens. */
  readonly dead: () => boolean;
  /** Writes the project zip of `meta` with `stored` for `sheet` and downloads it, inside the press; gives its name. */
  readonly exportFile: (sheet: PrintSheet, meta: TemplateMeta, stored: TemplateText) => string;
  /** Downloads the starter in the page's language; gives its name. */
  readonly starter: () => string;
  /** Undoes (or with `redo`, redoes) the plan's last step; gives the hint line's text of it, undefined when none ran. */
  readonly undo: (redo: boolean) => Promise<string | undefined>;
  readonly lang: () => string;
  readonly t: Translate;
  readonly locale: () => Locale;
  /**
   * The templates are a rule set's, in the dialog "Vorlagen" (docs/dev/en/reference/print.md, "The Vorlagen dialog"):
   * the texts speak of the rule set, and the rows have no project export. Unset: a plan's.
   */
  readonly ruleSet?: () => boolean;
}

/** The type of an image file by its extension, in any case; undefined for another. */
function typeOf(name: string): TemplateImage["type"] | undefined {
  const extension = /\.([^.]*)$/.exec(name)?.[1]?.toLowerCase();
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  return extension === "svg" ? "image/svg+xml" : undefined;
}

/** A name compared as the page compares template names: in NFC. */
const nfc = (name: string): string => name.normalize("NFC");

/** The bytes of a megabyte and a kilobyte as the size texts count them. */
const MEBIBYTE = 1_048_576;
const KIBIBYTE = 1024;

/** A refused pick or action: the reason and the arguments of `typ.refused`. */
interface Refusal {
  readonly reason: string;
  readonly file?: string;
  readonly files?: readonly string[];
  readonly name?: string;
}

/** What an opening of the page keeps for the dialog's close. */
interface Opening {
  last: TemplateResult | undefined;
}

export class TemplatesPageState {
  readonly #deps: TemplatesDeps;

  /** The live line: the last result, empty when the page shows. */
  live = $state("");
  /** Counts the results, so the same words are announced again. */
  liveCount = $state(0);
  /** The refusal under the live line. */
  refusal = $state<string | undefined>();
  /** Counts the refusals, so the same one is inserted again. */
  refusalCount = $state(0);
  /** The row whose inline confirmation shows. */
  confirmation = $state.raw<Confirmation | undefined>();
  /** Where the focus goes next; the page moves it once it updated, then clears it. */
  focus = $state.raw<TemplatesFocus | undefined>();
  /** A picked file is being read: the add area and the image pickers are unavailable until the read answers. */
  picking = $state(false);
  /** A row's export waits for its template's text. */
  exporting = $state(false);
  /** Counts the openings and the picks: a pick's answer counts only while no opening and no pick came after it. */
  #ticket = 0;
  #opening: Opening = { last: undefined };
  #running: Opening | undefined;
  #queue: Promise<void> = Promise.resolve();

  constructor(deps: TemplatesDeps) {
    this.#deps = deps;
  }

  get templates(): readonly TemplateMeta[] {
    return this.#deps.templates();
  }

  /** A template's name in the UI language. */
  nameOf(template: Pick<TemplateMeta, "name">): string {
    return textFor(template.name, this.#deps.lang());
  }

  /** Whose templates the texts speak of: a rule set's or a plan's. */
  get doc(): "ruleSet" | "plan" {
    return this.#deps.ruleSet?.() === true ? "ruleSet" : "plan";
  }

  /** A row has "Als Projekt exportieren": a plan's templates, not a rule set's, which has no leave to export. */
  get exports(): boolean {
    return this.doc === "plan";
  }

  /** The help line under "Vorlage laden…". */
  get loadHelp(): string {
    return this.#deps.t("typ.loadHelp", { doc: this.doc });
  }

  /** The warning over the rows while the plan has templates: Typst runs them, and what they can read. */
  get warning(): string | undefined {
    const count = this.templates.length;
    return count === 0 ? undefined : this.#deps.t("typ.trust", { count, doc: this.doc });
  }

  /** Why the template can't be exported, or undefined when it can. */
  unusable(template: TemplateMeta): Unusable | undefined {
    return templateUnusable(template);
  }

  /**
   * Every opening of the dialog starts afresh: an empty live line, no refusal and no confirmation, the add area
   * enabled, and a new last result for the close. A pick or an export of an earlier opening no longer counts.
   */
  reset(): void {
    this.live = "";
    this.refusal = undefined;
    this.confirmation = undefined;
    this.picking = false;
    this.exporting = false;
    this.focus = undefined;
    this.#ticket++;
    this.#opening = { last: undefined };
  }

  /** The page shows: the heading takes the focus, and the live line, the refusal and a confirmation of before go. */
  show(): void {
    this.live = "";
    this.refusal = undefined;
    this.confirmation = undefined;
    this.focus = "heading";
  }

  /**
   * A button that opens a file picker: true when the picker may open, inside the click. With a dead worker the
   * dialog's alert shows again; while a picked file is read nothing happens.
   */
  canPick(): boolean {
    return !this.picking && !this.#stopped();
  }

  /** A row's "Als Projekt exportieren" is unavailable for a moment: its fetch waits, or the dialog's press would. */
  exportWaiting(template: TemplateMeta): boolean {
    return this.exporting || (template.sheet !== undefined && this.#deps.waiting(template.sheet));
  }

  /** Waits for the actions in flight, then gives this opening's last result, for the hint line. */
  finish(): Promise<TemplateResult | undefined> {
    const opening = this.#opening;
    return this.#queue.then(() => opening.last);
  }

  /**
   * "Vorlage laden…": the file is read and checked; a template of a name the plan has asks to replace it, also with
   * the most templates, and any other is refused there.
   */
  async pickTemplate(file: PickedFile): Promise<void> {
    await this.#picked(async (counts) => {
      const bytes = await this.#read(file, LIMITS.typBytes);
      if (!counts()) return;
      if (bytes === "large") return this.#refuse({ reason: "large", file: file.name });
      if (bytes === undefined) return this.#refuse({ reason: "unreadable", file: file.name });
      const loaded = loadTemplate(new TextDecoder().decode(bytes), file.name);
      if ("refused" in loaded) return this.#refuse({ reason: loaded.refused, file: file.name });
      const same = this.templates.find((template) => nfc(this.nameOf(template)) === nfc(loaded.name));
      if (same !== undefined) {
        this.confirmation = { kind: "replace", id: same.id, loaded };
        this.focus = { row: same.id, control: "cancel" };
        return;
      }
      if (this.templates.length >= LIMITS.templates) return this.#refuse({ reason: "count" });
      await this.run(async () => {
        const { name, api, typst, typ } = loaded;
        const outcome = await this.#deps.edit({ kind: "templateAdd", template: { id: crypto.randomUUID(), name, api, typst, typ } }, name);
        if (outcome !== true) return this.#refused(outcome, [file.name], name);
        this.#announce({ kind: "loaded", name });
      });
    });
  }

  /** The replacement's "Ersetzen": one edit, which keeps the template's id, images and place. */
  replace(): Promise<void> {
    const confirmation = this.confirmation;
    if (confirmation?.kind !== "replace" || this.#stopped()) return this.#queue;
    return this.run(async () => {
      const { id, loaded } = confirmation;
      const { name, api, typst, typ } = loaded;
      const outcome = await this.#deps.edit({ kind: "templateReplace", id, typ, api, typst, name }, name);
      if (this.confirmation === confirmation) this.confirmation = undefined;
      if (outcome !== true) {
        this.focus = "load";
        return this.#refused(outcome, [name], name);
      }
      this.focus = { row: id, control: "name" };
      this.#announce({ kind: "replaced", name });
    });
  }

  /** "Entfernen": the confirmation takes the place of the row's buttons, with the focus on "Abbrechen". */
  askRemove(id: string): void {
    if (this.#stopped()) return;
    this.confirmation = { kind: "remove", id };
    this.focus = { row: id, control: "cancel" };
  }

  /**
   * "Abbrechen" or Escape in a confirmation: a removal's gives back the row's buttons, with the focus on "Entfernen";
   * a replacement's leaves the plan as it was, with the focus on "Vorlage laden…".
   */
  cancel(): void {
    const confirmation = this.confirmation;
    if (confirmation === undefined) return;
    this.confirmation = undefined;
    this.focus = confirmation.kind === "remove" ? { row: confirmation.id, control: "remove" } : "load";
  }

  /**
   * The confirmation's "Entfernen": one edit. The focus goes to the next row's name, else the previous row's, else
   * "Vorlage laden…".
   */
  remove(id: string): Promise<void> {
    if (this.#stopped()) return this.#queue;
    return this.run(async () => {
      const index = this.templates.findIndex((template) => template.id === id);
      const template = this.templates[index];
      if (template === undefined) return;
      const name = this.nameOf(template);
      const outcome = await this.#deps.edit({ kind: "templateRemove", id }, name);
      if (this.confirmation?.id === id) this.confirmation = undefined;
      if (outcome !== true) return this.#refused(outcome, [], name);
      const after = this.templates;
      const next = after[index] ?? after[index - 1];
      this.focus = next === undefined ? "load" : { row: next.id, control: "name" };
      this.#announce({ kind: "removed", name });
    });
  }

  /**
   * "Bilder hinzufügen…": a pick whose files' sizes together would take the template's images over
   * `LIMITS.templateImageBytes` is refused before any is read, counting the stored images too unless a picked file's
   * key may replace one. Then each file is checked by its extension, its size before it is read and its first bytes,
   * then keyed by `imageKey`. Two picked files of one key, ignoring case, are refused, and so is a key that differs
   * from one of the template's only in case; a key the template has replaces its image. One edit then sets the
   * template's whole image list.
   */
  async pickImages(id: string, files: readonly PickedFile[]): Promise<void> {
    if (files.length === 0) return;
    const asked = this.templates.find((template) => template.id === id);
    const askedName = asked === undefined ? "" : this.nameOf(asked);
    await this.#picked(async (counts) => {
      if (this.#overTotal(asked, files)) return this.#refuse({ reason: "images" });
      const added: TemplateImage[] = [];
      for (const file of files) {
        const type = typeOf(file.name);
        if (type === undefined) return this.#refuse({ reason: "type", file: file.name });
        const bytes = await this.#read(file, LIMITS.imageBytes);
        if (!counts()) return;
        if (bytes === "large") return this.#refuse({ reason: "imageLarge", file: file.name });
        if (bytes === undefined) return this.#refuse({ reason: "unreadable", file: file.name });
        const image: TemplateImage = { name: imageKey(file.name), type, data: encodeBase64(bytes) };
        const problem = imageProblem(image, bytes);
        if (problem !== undefined) return this.#refuse({ reason: problem, file: file.name });
        added.push(image);
      }
      const clash = files.filter((file, index) => files.some((other, at) => at !== index && imageKey(other.name).toLowerCase() === imageKey(file.name).toLowerCase()));
      if (clash.length > 0) return this.#refuse({ reason: "clash", files: clash.map((file) => file.name) });
      await this.run(async () => {
        const meta = this.templates.find((template) => template.id === id);
        const stored = meta === undefined ? undefined : await this.#deps.storedTemplate(id);
        if (!this.#current) return;
        if (meta === undefined || stored === undefined) return this.#gone(askedName);
        // A stored image is compared by its key: a file from elsewhere may store a name that isn't its own key.
        const keys = added.map((image) => image.name);
        for (const image of added) {
          const near = stored.images.find((old) => imageKey(old.name) !== image.name && imageKey(old.name).toLowerCase() === image.name.toLowerCase());
          if (near !== undefined) return this.#refuse({ reason: "key", file: files[added.indexOf(image)]?.name ?? image.name, name: imageKey(near.name) });
        }
        const images = [...stored.images.filter((old) => !keys.includes(imageKey(old.name))), ...added];
        const total = images.reduce((sum, image) => sum + decodedBytes(image.data), 0);
        if (total > LIMITS.templateImageBytes) return this.#refuse({ reason: "images" });
        const name = this.nameOf(meta);
        const outcome = await this.#deps.edit({ kind: "templateImages", id, images }, name);
        if (outcome !== true) return this.#refused(outcome, files.map((file) => file.name), name);
        this.#announce({ kind: "images", name, files: added.map((image) => image.name) });
      });
    });
  }

  /**
   * "Als Projekt exportieren": by the dialog's press rules for the template's sheet; then its stored text and images
   * are fetched and its project zip downloaded. A press while a fetch waits does nothing. A template that left the plan
   * is `gone`, one the writers no longer take or of another sheet `changed`, and a writer that throws gives the
   * engine's sentence; each downloads nothing, and the button is available again.
   */
  exportRow(id: string, detail: number): Promise<void> {
    const meta = this.templates.find((template) => template.id === id);
    if (!this.exports || meta?.sheet === undefined || this.unusable(meta) !== undefined || this.exporting) return this.#queue;
    const sheet = this.#deps.press(meta.sheet, detail);
    if (sheet === undefined) return this.#queue;
    if (sheet === "noRows") {
      this.#refuse({ reason: "noRows" });
      return this.#queue;
    }
    this.exporting = true;
    return this.run(async () => {
      try {
        const stored = await this.#deps.storedTemplate(id);
        if (!this.#current) return;
        const name = this.nameOf(meta);
        if (stored === undefined || !this.templates.some((template) => template.id === id)) return this.#gone(name);
        const now = usableTemplate(this.templates, id);
        if (now?.sheet !== sheet.sheet) return this.#refuse({ reason: "changed", name });
        let file: string;
        try {
          file = this.#deps.exportFile(sheet, now, stored);
        } catch (error) {
          console.error(error);
          return this.#alert(this.#deps.t("main.engineFailed"));
        }
        this.#say({ kind: "exported", file });
      } finally {
        this.exporting = false;
      }
    });
  }

  /**
   * "Startvorlage herunterladen": the starter's project zip, inside the press, by the dialog's press rules: the second
   * click of a double click and a held key's repeats download nothing.
   */
  starter(detail: number): void {
    if (!this.#deps.once(detail) || this.#stopped()) return;
    this.#say({ kind: "exported", file: this.#deps.starter() });
  }

  /** Ctrl+Z (or with `redo`, Ctrl+Y and Ctrl+Shift+Z) while the page shows: the plan's step, which the live line names. */
  undo(redo: boolean): Promise<void> {
    return this.run(async () => {
      const text = await this.#deps.undo(redo);
      if (text === undefined) return;
      // The hint line names the step from here on; the close shows no older result over it.
      (this.#running ?? this.#opening).last = undefined;
      this.confirmation = undefined;
      if (this.#current) this.#state(text);
    });
  }

  /** The texts of a row: the facts line, the reason it can't be exported, and the portability notice. */
  facts(template: TemplateMeta): string {
    const { t, locale } = this.#deps;
    const count = template.imageKeys.length;
    return t("typ.rowFacts", {
      hasSheet: template.sheet === undefined ? "no" : "yes",
      sheet: template.sheet === undefined ? "" : sheetName(template.sheet, t),
      version: template.typst.replace(/^>=/, ""),
      api: formatNumber(template.api, locale()),
      count,
      number: formatNumber(count, locale()),
    });
  }

  /** The image keys and their size together, or undefined without images. */
  images(template: TemplateMeta): string | undefined {
    if (template.imageKeys.length === 0) return undefined;
    const { t, locale } = this.#deps;
    return t("typ.rowImages", { keys: formatList(template.imageKeys, locale()), size: formatNumber(Math.max(1, Math.ceil(template.imageBytes / KIBIBYTE)), locale()) });
  }

  portability(template: TemplateMeta): string | undefined {
    return template.calls.length === 0 ? undefined : this.#deps.t("typ.portability", { calls: formatList(template.calls, this.#deps.locale()) });
  }

  /**
   * Runs `action` after the actions before it, so the close waits for it. Its result goes to the opening it was
   * started in.
   */
  run(action: () => Promise<void>): Promise<void> {
    const opening = this.#opening;
    const next = this.#queue
      .then(async () => {
        this.#running = opening;
        try {
          await action();
        } finally {
          this.#running = undefined;
        }
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    this.#queue = next;
    return next;
  }

  /** The running action, or the code outside one, belongs to this opening. */
  get #current(): boolean {
    return (this.#running ?? this.#opening) === this.#opening;
  }

  /** A pick: does nothing with a dead worker or while another pick reads; `counts` says whether its answer still counts. */
  async #picked(pick: (counts: () => boolean) => Promise<void>): Promise<void> {
    if (this.#stopped() || this.picking) return;
    this.picking = true;
    const ticket = ++this.#ticket;
    const counts = (): boolean => ticket === this.#ticket;
    try {
      await pick(counts);
    } finally {
      if (counts()) this.picking = false;
    }
  }

  /**
   * The picked `files` would take the images of the template `asked` over `LIMITS.templateImageBytes` by their sizes:
   * with its stored images, unless a file's key equals a stored one's ignoring case, as it may replace that image.
   */
  #overTotal(asked: TemplateMeta | undefined, files: readonly PickedFile[]): boolean {
    const keys = asked?.imageKeys.map((key) => key.toLowerCase()) ?? [];
    const replaces = files.some((file) => keys.includes(imageKey(file.name).toLowerCase()));
    const stored = asked === undefined || replaces ? 0 : asked.imageBytes;
    return files.reduce((sum, file) => sum + file.size, stored) > LIMITS.templateImageBytes;
  }

  /** The worker died: the dialog's alert shows again, and the press does nothing else. */
  #stopped(): boolean {
    return this.#deps.dead();
  }

  /** The first `limit` + 1 bytes of `file`: `large` when it has more than `limit`, also by its size before reading; undefined when it can't be read. */
  async #read(file: PickedFile, limit: number): Promise<Uint8Array | "large" | undefined> {
    if (file.size > limit) return "large";
    try {
      const bytes = new Uint8Array(await file.slice(0, limit + 1).arrayBuffer());
      return bytes.length > limit ? "large" : bytes;
    } catch {
      return undefined;
    }
  }

  /**
   * The worker refused the edit of the template `name` for the files `files`, or couldn't make it (false): each says
   * why. A worker that died shows the dialog's alert again; one that failed, or a plan that is busy, the engine's
   * sentence.
   */
  #refused(outcome: false | EditFailure, files: readonly string[], name: string): void {
    if (outcome === "template") this.#refuse({ reason: "template", files });
    else if (outcome === "templates") this.#refuse({ reason: "count" });
    else if (outcome === "fileBytes") this.#refuse({ reason: "fileBytes" });
    else if (outcome === "unknownTemplate") this.#gone(name);
    else if (!this.#stopped() && this.#current) this.#alert(this.#deps.t("main.engineFailed"));
  }

  /** The template `name` is no longer in the plan, or its text didn't come: a worker that died shows its alert again. */
  #gone(name: string): void {
    if (!this.#stopped()) this.#refuse({ reason: "gone", name });
  }

  /** Shows the refusal under the live line, with the focus on it; an action of an earlier opening shows none. */
  #refuse(refusal: Refusal): void {
    if (!this.#current) return;
    const { t, locale } = this.#deps;
    const files = refusal.files ?? [];
    this.#alert(
      t("typ.refused", {
        reason: refusal.reason,
        file: refusal.file ?? "",
        files: formatList(files, locale()),
        count: files.length,
        name: refusal.name ?? "",
        max: formatNumber(this.#max(refusal.reason), locale()),
        doc: this.doc,
      }),
    );
  }

  /** Shows `text` as the refusal under the live line, with the focus on it. */
  #alert(text: string): void {
    this.refusal = text;
    this.refusalCount++;
    this.focus = "refusal";
  }

  /** The limit a refusal names: KB, MB, code points or templates. */
  #max(reason: string): number {
    switch (reason) {
      case "large":
        return LIMITS.typBytes / KIBIBYTE;
      case "imageLarge":
        return LIMITS.imageBytes / MEBIBYTE;
      case "images":
        return LIMITS.templateImageBytes / MEBIBYTE;
      case "name":
        return LIMITS.shortText;
      default:
        return LIMITS.templates;
    }
  }

  /** States an edit's result in the live line and keeps it for the close. */
  #announce(result: TemplateResult & { readonly files?: readonly string[] }): void {
    (this.#running ?? this.#opening).last = { kind: result.kind, name: result.name };
    this.#say(result);
  }

  /** States `result` in the live line; the refusal goes. */
  #say(result: TemplatesResult & { readonly files?: readonly string[] }): void {
    if (!this.#current) return;
    const { t, locale } = this.#deps;
    this.#state(
      t("typ.result", {
        kind: result.kind,
        name: "name" in result ? result.name : "",
        file: "file" in result ? result.file : "",
        files: formatList(result.files ?? [], locale()),
        doc: this.doc,
      }),
    );
  }

  #state(text: string): void {
    this.refusal = undefined;
    this.live = text;
    this.liveCount++;
  }
}
