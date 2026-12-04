// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Where the help's sources are: the folder and the path pattern of a page (docs/dev/en/reference/help.md, "Sources").
// The reader, the converter, the set checks, the sync file and the commands all take them from here.

/** The folder of the help's sources, relative to the repository root. */
export const USER_DOCS = "docs/user";

/** The quadrants, the folders of a language. */
export const QUADRANTS = ["tutorials", "howto", "reference", "explanation"] as const;

/** A language folder: two lower-case letters. */
const LANGUAGE = "[a-z]{2}";

/** A topic ID: lower-case letters and digits, with single hyphens between them. */
const TOPIC_ID = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** A language folder's name. */
export const LANGUAGE_FOLDER = new RegExp(`^${LANGUAGE}$`);

/** A help page's path from the root; the groups are the language, the quadrant and the topic ID. */
export const PAGE = new RegExp(`^${USER_DOCS}/(${LANGUAGE})/(${QUADRANTS.join("|")})/(${TOPIC_ID})\\.md$`);

/** The error of a `.md` file under docs/user/ that isn't at a page's path. */
export function outsidePattern(path: string): string {
  return `${path}:1: a help page outside ${USER_DOCS}/<language>/<quadrant>/<topic>.md; put it in a language folder of two lower-case letters, in ${QUADRANTS.slice(0, -1).join(", ")} or ${QUADRANTS.at(-1)!}, named in lower case with hyphens.`;
}
