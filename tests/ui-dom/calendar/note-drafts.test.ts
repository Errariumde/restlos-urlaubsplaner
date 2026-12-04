// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { NoteDrafts } from "../../../src/ui/calendar/note-drafts.svelte.ts";

// The note dialog's drafts (docs/dev/en/reference/day-detail.md): kept per date in page memory, never in the file.
describe("NoteDrafts", () => {
  it("keeps a draft per date until it is dropped", () => {
    const drafts = new NoteDrafts();
    expect(drafts.get(10)).toBeUndefined();
    drafts.set(10, "Arzt");
    drafts.set(11, "Zahnarzt");
    expect(drafts.get(10)).toBe("Arzt");
    drafts.set(10, "Arzt um 9");
    expect(drafts.get(10)).toBe("Arzt um 9");
    drafts.drop(10);
    expect(drafts.get(10)).toBeUndefined();
    expect(drafts.get(11)).toBe("Zahnarzt");
  });

  it("keeps an empty draft, which differs from no draft", () => {
    const drafts = new NoteDrafts();
    drafts.set(10, "");
    expect(drafts.get(10)).toBe("");
  });

  it("keeps the drafts for the same document and empties for another", () => {
    const drafts = new NoteDrafts();
    drafts.forDocument(1);
    drafts.set(10, "Arzt");
    drafts.forDocument(1);
    expect(drafts.get(10)).toBe("Arzt");
    drafts.forDocument(2);
    expect(drafts.get(10)).toBeUndefined();
    drafts.set(10, "neu");
    drafts.forDocument(1);
    expect(drafts.get(10)).toBeUndefined();
  });
});
