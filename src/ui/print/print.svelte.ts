// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The print root's mount rules (docs/dev/en/reference/print.md, "Printing"): one sheet at a time, mounted by the
// print dialog while it is open, or by the browser's print (Ctrl+P) for the sheet of the view.
import { pageRule, type PrintSheet } from "./sheet.ts";

/** Who mounted the sheet: the print dialog, which keeps it while it is open, or a print without it. */
export type PrintOwner = "dialog" | "view";

/** What a mounted sheet changes outside the print root. */
export interface PrintPage {
  /** Marks the page as printing a sheet and sets the `@page` rule of `sheet`. */
  show(sheet: PrintSheet): void;
  /** Takes both away. */
  hide(): void;
}

/** The class on `<html>` while a sheet is mounted; only then the print styles hide the rest of the page. */
export const PRINTING_CLASS = "printing";
/** The id of the injected style element with the `@page` rule. */
export const PAGE_STYLE_ID = "print-page";

/** The class on `<html>` and an injected `<style>` with the `@page` rule, while a sheet is mounted. */
export const documentPage: PrintPage = {
  show(sheet) {
    document.documentElement.classList.add(PRINTING_CLASS);
    let style = document.getElementById(PAGE_STYLE_ID);
    if (style === null) {
      style = document.createElement("style");
      style.id = PAGE_STYLE_ID;
      document.head.append(style);
    }
    style.textContent = pageRule(sheet.sheet);
  },
  hide() {
    document.documentElement.classList.remove(PRINTING_CLASS);
    document.getElementById(PAGE_STYLE_ID)?.remove();
  },
};

export class PrintController {
  readonly #page: PrintPage;
  #sheet = $state<PrintSheet>();
  #owner = $state<PrintOwner>();

  constructor(page: PrintPage) {
    this.#page = page;
  }

  /** The mounted sheet's options, `undefined` while none is mounted. */
  get mounted(): PrintSheet | undefined {
    return this.#sheet;
  }

  /** Who mounted the sheet. */
  get owner(): PrintOwner | undefined {
    return this.#owner;
  }

  /**
   * Mounts `sheet`, or puts its options in place of the mounted one's. The print dialog mounts its sheet while it
   * is open, as soon as it opens and on every change of its controls, so a print from it never waits; `afterprint`
   * and input leave its sheet. A sheet of the view that is still mounted becomes the dialog's.
   */
  mount(sheet: PrintSheet, owner: PrintOwner = "dialog"): void {
    this.#sheet = sheet;
    this.#owner = owner;
    this.#page.show(sheet);
  }

  /** Removes the sheet, whoever mounted it: the print dialog calls it when it closes. */
  unmount(): void {
    if (this.#sheet === undefined) return;
    this.#sheet = undefined;
    this.#owner = undefined;
    this.#page.hide();
  }

  /**
   * `beforeprint`: without the print dialog's sheet, mounts the sheet of the view anew, or removes an old one when
   * there is no plan on screen (`undefined`). The caller renders it at once, before the browser lays out the page.
   */
  beforePrint(viewSheet: PrintSheet | undefined): void {
    if (this.#owner === "dialog") return;
    if (viewSheet === undefined) this.unmount();
    else this.mount(viewSheet, "view");
  }

  /** `afterprint`, or the next pointer or key input: removes the sheet of the view, never the dialog's. */
  printed(): void {
    if (this.#owner === "view") this.unmount();
  }
}

/** The print root's controller for the page. */
export const print = new PrintController(documentPage);
