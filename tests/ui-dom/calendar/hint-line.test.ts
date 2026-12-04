// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { announcesResting, lineContent, tellsCopyFailed } from "../../../src/ui/calendar/hint-line.ts";
import type { Status } from "../../../src/ui/calendar/status.ts";

// What `HintLine` shows (docs/dev/en/reference/calendar-interaction.md, "First steps"), decided without a DOM.
describe("the hint line", () => {
  const added: Status = { kind: "source", result: { kind: "added", name: "KMK" } };
  const undone: Status = { kind: "undo", step: { kind: "sourceAdd", name: { de: "KMK", en: "KMK" } } };
  const newPlan = { preview: false, isNew: true, leaveChanged: false, resting: true } as const;

  it("the resting text waits until no modal dialog is open", () => {
    const content = lineContent({ ...newPlan, status: undefined });
    expect(content).toBe("resting");
    expect(announcesResting(content, 1)).toBe(false);
    expect(announcesResting(content, 2)).toBe(false);
    expect(announcesResting(content, 0)).toBe(true);
    expect(announcesResting(lineContent({ ...newPlan, status: undone }), 0)).toBe(false);
  });

  it("a quiet source result doesn't displace it", () => {
    expect(lineContent({ ...newPlan, status: added })).toBe("resting");
  });

  it("an announced status shows in its place", () => {
    expect(lineContent({ ...newPlan, status: undone })).toBe("status");
    expect(lineContent({ ...newPlan, status: { kind: "edited", step: { kind: "settings" } } })).toBe("status");
  });

  it("a preview comes before the status and the resting text", () => {
    expect(lineContent({ ...newPlan, preview: true, status: undone })).toBe("preview");
  });

  it("after the first leave change the quiet result shows", () => {
    expect(lineContent({ ...newPlan, leaveChanged: true, status: added })).toBe("quiet");
    expect(lineContent({ ...newPlan, leaveChanged: true, status: undefined })).toBe("idle");
  });

  it("a failed copy waits for a preview, a selection, a pressed pointer, a change and a modal dialog", () => {
    const quiet = { due: true, preview: false, selection: false, pointer: false, applying: false, openModals: 0 };
    expect(tellsCopyFailed(quiet)).toBe(true);
    for (const busy of [{ due: false }, { preview: true }, { selection: true }, { pointer: true }, { applying: true }, { openModals: 1 }]) {
      expect(tellsCopyFailed({ ...quiet, ...busy })).toBe(false);
    }
  });

  it("a failed copy is announced and shows in the resting text's place", () => {
    expect(lineContent({ ...newPlan, status: { kind: "copyFailed", before: added } })).toBe("status");
  });

  it("a plan that isn't new, or a line without a resting text, shows no resting text", () => {
    expect(lineContent({ ...newPlan, isNew: false, status: added })).toBe("quiet");
    expect(lineContent({ ...newPlan, resting: false, status: undefined })).toBe("idle");
  });
});
