// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/**
 * Focuses a field that shows an error and scrolls its whole field into view, with the label, the hint and the
 * error below it: the wrapper of a text field or a select (`.field`), or the fieldset of a radio group. Focusing
 * alone scrolls only the control into view, which can leave the error below the edge of a scrolling box.
 */
export function reveal(field: HTMLElement): void {
  field.focus();
  (field.closest(".field, fieldset") ?? field).scrollIntoView({ block: "nearest" });
}
