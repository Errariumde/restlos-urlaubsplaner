// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the hint line shows (docs/dev/en/reference/calendar-interaction.md, "First steps"), decided apart from
// `HintLine.svelte`, which turns it into words.
import { announces, type Status } from "./status.ts";

/**
 * What the hint line shows: the preview of a gesture; a status its live region announces; a new plan's resting
 * text; a status shown beside the live region, unannounced, such as a calendar source's result; or its idle text.
 */
export type LineContent = "preview" | "status" | "resting" | "quiet" | "idle";

/**
 * The line's content. A new plan's resting text holds until the plan's first leave change, made, undone or redone:
 * only a preview or an announced status shows in its place, and a quiet status doesn't replace it.
 */
export function lineContent(line: {
  /** A gesture's preview is on (`app.hint`). */
  readonly preview: boolean;
  readonly status: Status | undefined;
  readonly isNew: boolean;
  readonly leaveChanged: boolean;
  /** The line has a resting text (`HintLine`'s `resting`). */
  readonly resting: boolean;
}): LineContent {
  if (line.preview) return "preview";
  if (line.status !== undefined && announces(line.status)) return "status";
  if (line.resting && line.isNew && !line.leaveChanged) return "resting";
  return line.status === undefined ? "idle" : "quiet";
}

/**
 * Whether the line may say now that a recovery copy failed (docs/dev/en/reference/screen-sizes.md, "Hint line"). A
 * preview clears the status, also the one a selection still waits for, and behind a modal dialog, which a bottom sheet
 * is too, the line isn't announced.
 */
export function tellsCopyFailed(now: {
  readonly due: boolean;
  /** A gesture's or a selection's preview is on (`app.hint`). */
  readonly preview: boolean;
  readonly selection: boolean;
  /** A pointer is pressed on the calendar or the leave bar. */
  readonly pointer: boolean;
  readonly applying: boolean;
  /** `modals.count`. */
  readonly openModals: number;
}): boolean {
  return now.due && !now.preview && !now.selection && !now.pointer && !now.applying && now.openModals === 0;
}

/**
 * Whether the line may put the resting text into its live region now: only while it shows the resting text and no
 * modal dialog is open (`modals.count`). Behind a modal dialog the page is inert, and screen readers miss what its
 * live region says.
 */
export function announcesResting(content: LineContent, openModals: number): boolean {
  return content === "resting" && openModals === 0;
}
