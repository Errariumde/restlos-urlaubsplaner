<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help choices

The help is a second modal dialog over the app, and its pages are Markdown that markdown-it turns into a closed tree at build time. The facts are in [Help](../reference/help.md).

## Why

- **A second modal dialog:** `showModal()` makes everything outside the top dialog inert. So only another modal dialog in the top layer can sit over an open dialog such as Plan settings, and the help can explain that dialog without closing it. A modal dialog also works from phone to desktop width.
- **The name "Hilfe":** the help dialog's name is "Hilfe", and the topic's title is its heading. Named after its topic, the help over Plan settings would have the same name as the dialog below it, and two dialogs with the same name can't be told apart.
- **markdown-it into a closed tree:** raw HTML fails the build, and the page gets data, not markup. Svelte renders the tree with no `{@html}`, as the "Security" [hard rule](../../../../AGENTS.md#hard-rules) demands.
- **A link allowlist:** a page links only to topics or to a URL on the allowlist, so no change to a page can send the reader to another site unseen. The allowlist is the one place to review, and while it is empty, the pages name a source outside the repository in their text.
- **A parser package:** the maintainer chose a parser package over a hand-written parser on 2026-11-14. markdown-it 15.0.3 is approved for the help, build-only and not in the HTML ([Dependencies](../reference/dependencies.md)).
- **A local declaration for markdown-it:** `@types/markdown-it` would be a new package. The declaration holds only the part of the API that the converter uses.
- **The SPDX comment as the one HTML block:** every docs page carries its licence that way, so REUSE stays uniform. The converter drops the comment.
- **One page reader, from the disk:** the build, the dev server, the commands and the check read the same pages, so no tool can pass a page that another one fails. The app's build must not depend on git, so the reader lists the folder instead. Skipping dot files keeps an editor's lock file, often a symbolic link to nowhere, from failing the build while a page is open. A misplaced page fails, since a page that nothing reads would vanish from the help without a word.
- **Hashes of the English content:** `main` has only squash merges, so the commit in which a German page last matched its English page doesn't last. The hash of the English text does, and it doesn't change with a German-only fix.
- **Generated topic IDs:** code names a topic and an anchor through types, so the type check catches a link from code to a missing topic. The test of the module catches a module that lags behind the pages. Together they check both directions.
- **"Inhalt" after "Zurück":** "Zurück" to a page that "Inhalt" left focuses "Inhalt", not the page's title. The title may lie above the restored scroll position, out of view, while the bar with "Inhalt" stays in view. "Inhalt" is also the control that was followed from that page, as a link is on a page left by a link.
- **Android's back gesture closes the whole help:** going back one page with it would need a history entry per page, which changes the page's address, and the help leaves the address alone. "Zurück" goes back one page, and in version 1 the gesture is a close request like Escape.
- **Uncompressed data blocks:** the HTML stays under its size budget of 2.5 MB: with the 23 topics, the build reports the help's blocks at 393.7 KB in German and 363.9 KB in English, and the HTML at 1836.8 KB of 2560 KB. `DecompressionStream` would add an asynchronous step to the help's first opening.
- **The About page as a page of the help dialog:** the help is reachable from the start screen, both toolbars and the key `?`, so one link there reaches the page from everywhere, and no menu changes. It sits in the dialog's history beside the Contents page and the topics, so "Zurück" and "Inhalt" work on it as on any page.
- **The About page as a component, not a topic:** the version, the data status and the licence texts are build data, not prose. A component reads them from the `about` data block ([About](../reference/about.md)).

## Rejected alternatives

- **A side panel that isn't modal:** behind any open dialog it would be inert, and at 20–32rem width there is no room for it.
- **A help screen in place of the app:** opening it would close the dialog it explains.
- **A hand-written Markdown parser:** the maintainer chose a parser package.
- **HTML at build time, shown with `{@html}`:** it breaks the "Security" hard rule.
- **Data blocks stored compressed:** smaller blocks, at the cost of the asynchronous step on the first opening, where the size budget doesn't need the saving.
- **A dialog of its own for About:** it would need entries in the File menu, the More menu for a plan and for a rule set, and the start screen. Four places would change, with their end-to-end tests, for a page that is opened rarely. It would also add a second way to information that belongs with the help.
- **About as a Markdown topic with placeholders:** the build's data would need new placeholder kinds in the converter, the twin check and the website, for one page. The English licence texts would also stand inside a German page's Markdown.
