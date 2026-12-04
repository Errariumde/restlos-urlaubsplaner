// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { checkSync, englishHash, recordSync, SyncFileError } from "../../scripts/build/help/sync.ts";

const EN = { path: "docs/user/en/reference/privacy.md", text: "# Privacy\n\nText.\n" };
const DE = { path: "docs/user/de/reference/privacy.md", text: "# Datenschutz\n\nText.\n" };

/** The sync file with the given hash for the German page. */
function sync(hash: string, language = "de"): string {
  return written({ [language]: { "reference/privacy.md": hash } });
}

/** The value in the form \`npm run help:sync\` writes, for a value whose keys are sorted. */
function written(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

describe("englishHash", () => {
  it("hashes the English text with LF line endings", () => {
    const hash = englishHash("a\nb");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(englishHash("a\r\nb")).toBe(hash);
    expect(englishHash("\uFEFFa\nb")).toBe(hash);
    expect(englishHash("a\rb")).toBe(hash);
    expect(englishHash("a\nc")).not.toBe(hash);
  });
});

describe("checkSync", () => {
  it("fails a German page whose recorded hash is stale or missing", () => {
    for (const json of [sync(englishHash("# Privacy\n\nOld text.\n")), "{}\n", written({ de: {} })]) {
      const result = checkSync([EN, DE], json);
      expect(result.warnings).toEqual([]);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toMatch(/^docs\/user\/de\/reference\/privacy\.md:1: /);
      expect(result.errors[0]).toContain("npm run help:sync -- de reference/privacy.md");
    }
  });

  it("passes a German-only change", () => {
    const json = sync(englishHash(EN.text));
    const changed = { ...DE, text: "# Datenschutz\n\nGeänderter Text.\n" };
    expect(checkSync([EN, changed], json)).toEqual({ errors: [], warnings: [] });
    expect(checkSync([EN, DE], json)).toEqual({ errors: [], warnings: [] });
  });

  it("warns, not fails, for a further language", () => {
    const fr = { path: "docs/user/fr/reference/privacy.md", text: "# Confidentialité\n" };
    const result = checkSync([EN, DE, fr], sync(englishHash(EN.text)));
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([expect.stringMatching(/^docs\/user\/fr\/reference\/privacy\.md:1: .*npm run help:sync -- fr reference\/privacy\.md/)]);
  });

  it("fails a sync file in another form than the command writes, naming the command", () => {
    const hash = englishHash(EN.text);
    const unsorted = `${JSON.stringify({ fr: { "reference/privacy.md": hash }, de: { "reference/privacy.md": hash } }, null, 2)}\n`;
    const fr = { path: "docs/user/fr/reference/privacy.md", text: "# Confidentialité\n" };
    for (const json of [unsorted, sync(hash).trimEnd(), JSON.stringify({ de: { "reference/privacy.md": hash } })]) {
      const result = checkSync([EN, DE, fr], json);
      expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/sync\.json: .*npm run help:sync/)]);
    }
    // CRLF line ends, as a checkout may write them, keep the form.
    expect(checkSync([EN, DE], sync(hash).replaceAll("\n", "\r\n")).errors).toEqual([]);
  });

  it("fails a sync file that isn't valid", () => {
    for (const json of ["", "[]", '{"de": []}', '{"de": {"reference/privacy.md": 1}}']) {
      expect(checkSync([EN, DE], json).errors).toEqual([expect.stringMatching(/^docs\/user\/sync\.json: /)]);
    }
  });
});

describe("recordSync", () => {
  it("records a hash with sorted keys and a final newline", () => {
    const before = JSON.stringify({ fr: { "reference/x.md": "1" }, de: { "reference/x.md": "2" } });
    const after = recordSync(recordSync(before, "de", "reference/privacy.md", "a\r\nb"), "it", "howto/y.md", "c");
    expect(after).toBe(
      [
        "{",
        '  "de": {',
        `    "reference/privacy.md": "${englishHash("a\nb")}",`,
        '    "reference/x.md": "2"',
        "  },",
        '  "fr": {',
        '    "reference/x.md": "1"',
        "  },",
        '  "it": {',
        `    "howto/y.md": "${englishHash("c")}"`,
        "  }",
        "}",
        "",
      ].join("\n"),
    );
    expect(recordSync(after, "de", "reference/privacy.md", "a\nb")).toBe(after);
  });

  it("throws a SyncFileError for a sync file it can't record into", () => {
    for (const json of ["{", "[]", '{"de": []}', '{"de": {"reference/x.md": 1}}']) {
      expect(() => recordSync(json, "de", "reference/x.md", "a")).toThrow(SyncFileError);
    }
  });
});
