<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Real files: save Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The open plan can be saved, saved under a new name and closed. The unsaved state shows all the time, in every browser the app supports.

**Architecture:**
- **The worker writes the text.** It answers a save request with the text of the file, the revision and a token. It keeps the saved state as the baseline of `changed` only after the page reports, with that token, that the write succeeded.
- **The page decides where the text goes.** In Chromium it writes through a File System Access handle, or the handle the save picker returns. Everywhere else, and whenever the handle fails, it downloads through a Blob URL. The page also builds the file names.
- **The commands:** Save and the File menu (Save as, Close) on the toolbar, Ctrl+S, and the prompt over unsaved changes with Save.
- **The unsaved state:** the window title, a status line beside the plan's title, `beforeunload`, and the note about where a download went.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-21-real-files-design.md`. It covers:
- calls 21 to 32, the rest of 33 and 34, and call 37;
- the scope "Plan 3, `real-files-save`";
- the issues paragraph on plan 3;
- "Plan 2 result", "For plan 3".

Executors read the calls they build.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `real-files-save` (made from `wp-real-files`). Don't switch branches, and don't create branches or worktrees.
- **Subagents:**
  - Implementers and reviewers run on Opus at medium effort. Task 2 (names, fully specified) may run on Sonnet.
  - Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`; one test: add `-t "<name>"`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Type check with `npm run typecheck`; lint with `npm run lint`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Only Task 8 runs the full `npm run test:e2e`.
  - Every wait for a browser event (download, file chooser, dialog, `beforeunload`) starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then commit as its own Bash call in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **Never touch:**
  - `docs/superpowers/`, except this plan's checkboxes;
  - `tests/perf/baseline.json`;
  - `.claude/`.

  Never run `npm run perf -- --update`.
- **Engine:** no file under `src/engine/` changes. `writeFile` and `prepareSave` (`src/engine/file/write.ts`) are used as they are. No `Date` in the engine (ESLint enforces it). The page may use `Date.now()` and `Intl`.
- **Performance:**
  - No wall-clock assertions in tests.
  - Saving runs `writeFile`, which `write:limitsPlan` already measures.
  - `readAndCompute:limitsPlan` has about 1.5 % headroom (issue 0066, perf baselines for the new scenarios), so nothing in this plan runs on the open path.
  - If an existing scenario rises over 5 %, make the code cheaper or stop and report it.
- **Security:**
  - No `{@html}` with data; no `eval` or `new Function`.
  - No `fetch()` and no network access (CSP `connect-src 'none'`).
  - A file's text travels to and from the worker as a string. A Blob exists only on the page, for the download.
  - File names pass through `safeBase` (Task 2) before the browser sees them.
- **i18n:**
  - Every user-visible text goes through `src/ui/i18n/de.json` and `en.json`, both in the same commit, in ICU MessageFormat. No sentence concatenation, and no `#`: pass formatted numbers and times as arguments.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary (Plandatei = Plan file). German uses informal "du".
  - Each key is spelled out in a `t("…")` call. Gallery-only texts go into `src/gallery/i18n/`.
- **Sizes:**
  - rem for font sizes, spacing, anything that holds text, and breakpoints. px only for borders, outlines, shadows and marks up to 16 px.
  - Component styles sit in `@layer components { … }`, with logical properties only.
- **Browsers:** every function works with what the current Firefox ESR has (`build.target` `firefox153`). File System Access (`showSaveFilePicker`, `createWritable`, `requestPermission`) is only an addition behind feature detection, with the download as the complete path (design call 37).
- **REUSE:**
  - Every new file starts with the SPDX header its kind uses: code is EUPL-1.2 as a `//` or `<!-- -->` comment; Markdown is CC-BY-4.0 as an HTML comment.
  - `save.svg` is a file under `src/ui/icons/` that the `REUSE.toml` glob covers. Feather 4.29 has `save`, so the comment's list of Feather-derived files names it.
- **Svelte:**
  - For every new or changed component, look up the Svelte 5 docs with the Svelte MCP server.
  - Run its `svelte-autofixer` on the whole file until it reports no issue.
  - Check the language server diagnostics, but `npm run typecheck` is the authority.
- **Docs rule:**
  - A feature commit updates the reference pages its task names.
  - **Moving built spec text** follows `docs/dev/en/howto/docs.md`:
    - Commit A moves the text unchanged to its destination. It updates the section's status line in `docs/SPEC.md`, in the form "Status: partly implemented; <what is missing>, planned for version 1.". It also updates the section's row in `issues/0055-move-the-spec-into-the-docs.md`.
    - Commit B rewrites the moved text in the reference style.
    - `npm run check` passes after each.
  - Nothing outside `issues/` cites `docs/SPEC.md`.
  - Normative statements go to `docs/dev/en/reference/`, reasons to `docs/dev/en/explanation/`.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews, `docs/superpowers/` or "Review Focus" items. An issue number always gets a short description next to it.
- **Issue bookkeeping:**
  - The commit that finishes a criterion ticks it.
  - A finished issue gets `status: done`, `closed: <date of the commit>` and `branch: wp-real-files` in that commit.
  - Issue 0024 (UX proposals for the UI branch) stays `open`, and issue 0030 (open real files in the UI) stays `in-progress`.

## Decisions this plan makes

Each one is undoable and keeps to the reference and the spec.

- **Save without a handle in Chromium** asks where to save. Call 23 lists the cases: the example, a file from the input, and a file after "Open without these parts". The suggested name is the Save name `Base.revN.urlaub.json`, and the `id` and the raised revision are kept. Only Save as, and the example's "Save as own file", give a new `id`.
  - Reason: the `id` names the plan across its revisions, and the revision warning (a later package) follows it.
- **"Save" in the prompt before Open** shows the Open dialog of Ctrl+O after the save, not the picker. A save can take longer than the browser's user activation lasts, and a picker opened without one fails without a word. The dialog's "Choose file…" gets a fresh click.
  - Before Close and before a dropped file, the prompt's Save goes on directly.
- **`PlanMeta.example`** stays in the worker. After the example is saved as its own file, the worker's commit sets it to `false`. The doc comment of `PlanMeta` says that this is the one change while a file is open.
- **The wide toolbar** keeps its controls in groups, and it wraps only between groups. Each group is one flex item that never wraps inside:
  - file: Open, Save, File;
  - view: the view switch, Calendar weeks, Align by weekday;
  - edit: Select, Undo, Redo;
  - settings: mode, language.

  On narrower wide screens the bar takes a second row, as it already does at 768 and 1100 px.
- **A saved file gets a status in the hint line.** After a save, the hint line reports "Saved as Name" or "Downloaded as Name". The hint line is the main screen's live region, and the toolbar's status line is plain text that screen readers don't announce.
- **The handle of a drop:** when its promise resolves, the resolved handle replaces the promise in `app.file`. Save must call `requestPermission` synchronously inside its click. A promise still pending counts as no handle.

## Review Focus

1. **Save pressed twice quickly** (a double click, or Ctrl+S held down): one save runs. Every Save, Save as, Close, Open and Ctrl+O that comes while it runs does nothing (Task 4, Task 6).
2. **The worker dies, or the write fails, during a save:** nothing commits, so the plan stays changed. A death shows the dead-worker alert. A failed write falls back to the download (Task 4).
3. **"Open without these parts" in Chromium never writes over the opened file.** Its first Save opens the save picker, even though the file came with a handle (Task 4).
4. **A Blob URL download under the app's CSP** arrives in Firefox and WebKit with the suggested name. Its content reads back as the same plan (Task 5).
5. **Undo back to the saved leave** clears the marker. Redo past it brings the marker back (Task 1, Task 7).

---

### Task 1: Saving in the worker

**Files:**
- Modify:
  - `src/ui/worker/protocol.ts`
  - `src/ui/worker/session.ts`
  - `src/ui/worker/client.ts`
  - `src/ui/worker/serve.ts` (only if `respond` doesn't already carry the new requests)
  - `docs/dev/en/reference/architecture.md`: "Engine", the worker's imports (`prepareSave`, `writeFile`); "Worker", the save and saved messages.
- Test:
  - `tests/ui/worker/session.test.ts`
  - `tests/ui/worker/client.test.ts`

**Interfaces:**
- Produces, in `protocol.ts`:
  - `type SaveMode = "same" | "copy"`
  - `interface Written { readonly text: string; readonly fileId: string; readonly revision: number; readonly token: number }`
  - `PlanState` gains `readonly revision: number`: the revision of the file as opened or last saved.
  - `ChangeRequest` gains `{ id; type: "save"; mode: SaveMode }` and `{ id; type: "saved"; token: number }`.
  - `Response` gains `{ id; type: "written"; written: Written }`; a `saved` request is answered with `state`.
  - The `PlanMeta` doc comment: it doesn't change while the file is open, except `example`, which turns `false` once the example is saved as its own file.
- Produces, in `session.ts`:
  - `Session.save(mode: SaveMode): Written`
  - `Session.saved(token: number): PlanState`
- Produces, in `client.ts`:
  - `Engine.save(mode: SaveMode): Promise<Written>`
  - `Engine.saved(token: number): Promise<PlanState>`

  Both use the queue that `apply` uses.

- [x] **Step 1: Write the failing tests** in `tests/ui/worker/session.test.ts`, in a new `describe("saving")`:
  - **"save gives the text with the revision raised by 1 and commits nothing":**
    1. Open a `planFile` at revision 4, then `apply` one day.
    2. `save("same")`: `JSON.parse(text).revision === 5`, `written.revision === 5`, `fileId` is the file's id, and `JSON.parse(text).plan.days` holds the applied day.
    3. The session's state still has `changed: true` and `revision: 4`.
  - **"saved with the token makes the written leave the baseline":** after `saved(written.token)`, `changed === false` and `revision === 5`. Then `undo()` → `changed === true`, and `redo()` → `changed === false`.
  - **"undo back to the saved leave is unchanged":**
    1. Apply day A, save, `saved`. Apply day B → `changed === true`.
    2. `undo()` → `changed === false`.
  - **"a save that isn't confirmed commits nothing":** save without `saved` → `changed === true`; the next `save("same")` gives revision 5 again.
  - **"only the newest token commits":**
    1. `save` (t1), then `save` (t2), then `saved(t1)` → `changed === true` and `revision === 4`.
    2. `saved(t2)` → `changed === false`.
  - **"the revision stays at Number.MAX_SAFE_INTEGER":** a file at that revision saves with that revision.
  - **"copy gives a new id and revision 1":**
    1. `save("copy")`: `fileId` matches `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/` and differs from the file's id; `revision === 1`.
    2. After `saved`, a `save("same")` gives the new id and revision 2.
  - **"the example saved as a copy is no longer the example":** open the example with `example: true`, then `save("copy")` and `saved` → `state.meta.example === false`.
  - **"a file opened with an Error counts as changed until its first save":**
    1. Use a plan file with an unknown top-level key `"extra": 1`, and assert that its report entry's `SEVERITY` is `"error"`.
    2. After `finish`, `changed === true` with no change made.
    3. `undo` is not possible, and `changed` stays `true`. After `save` and `saved`, `changed === false`.
  - **"a file opened with only Warnings is unchanged":** `changed === false`.
  - **"respond answers save with written and saved with state":** check through `respond(session, request)`.

  In `tests/ui/worker/client.test.ts`: **"save and saved are queued like apply"**. A `save` sent while an `apply` is unanswered is posted after it, and resolves with the `written` answer.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/worker/session.test.ts tests/ui/worker/client.test.ts`. Expected: FAIL (`save` is not a function).

- [x] **Step 3: Implement.**
  - `Opened` gains:
    - `dropped: boolean`, true when the read report has an entry whose `SEVERITY` is `"error"`;
    - `saving: { token: number; file: PlanFile; copy: boolean } | undefined`.
  - `save(mode)` builds the file with the current leave, then calls `prepareSave(file, mode === "copy" ? crypto.randomUUID() : undefined)` and `writeFile`. It raises a token counter and keeps the result as `saving`.
  - `saved(token)` commits only when the token matches. Then `open.file` becomes the saved file, `dropped` becomes false, and for a copy of the example `meta.example` becomes false.
  - `changed` is `dropped || !sameLeave(…)`.
  - `revision` comes from `open.file.revision`.

- [x] **Step 4: Run the tests to verify they pass:** `npm test -- tests/ui/worker/session.test.ts tests/ui/worker/client.test.ts`. Expected: PASS. Then run `npm run typecheck`, which reports the fakes of `PlanState` that need `revision`.

- [x] **Step 5: Docs.** In `architecture.md`, the worker imports `prepareSave` and `writeFile`, and the save handshake gets one bullet: `save` → `written` → the page writes → `saved` with the token.

- [x] **Step 6: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Write the open plan's file in the worker and commit it when the page saved it".

### Task 2: File names

**Files:**
- Create:
  - `src/ui/files/names.ts`
  - `tests/ui/files/names.test.ts`
- Modify:
  - `docs/dev/en/reference/file-operations.md`: a new section "Names".
  - `docs/dev/en/reference/security.md`: the file names row, moved from the spec's "Threats and countermeasures".
  - `docs/dev/en/explanation/security-choices.md`: why names are made safe.
  - `docs/SPEC.md`
  - `issues/0055-move-the-spec-into-the-docs.md`

**Interfaces:**
- Produces:
  - `safeBase(raw: string): string`
  - `baseName(fileName: string): string`, which returns a safe base
  - `saveName(fileName: string, revision: number): string`
  - `saveAsName(contractName: string | undefined, year: number): string`

- [x] **Step 1: Write the failing tests.**
  - **`safeBase`:**
    - `"Müller"` → `"Müller"` (NFC, one code point `ü`)
    - `'a/b\\c:d*e?f"g<h>i|j'` → `"a-b-c-d-e-f-g-h-i-j"`
    - `"Plan\t2027"` → `"Plan-2027"` (only U+0020 counts as a space)
    - `"Plan   2027"` → `"Plan 2027"`
    - `"a//b"` → `"a-b"`
    - `"Plan - 2027"` stays: a run of spaces becomes one space, a run of `-` one `-`
    - `"..Plan.. "` → `"Plan"`
    - `"-Plan-"` → `"Plan"`
    - `"Urlaub (Team) 2027_v2"` stays
    - `"ä".repeat(150)` → 100 code points
    - `"a".repeat(99) + " b"` → `"a".repeat(99)`: cut to 100, then trimmed again
    - `""` and `"///"` → `"restlos"`
    - `"CON"` → `"CON_"`, `"com1"` → `"com1_"`, `"LPT9"` → `"LPT9_"`, `"nul.x"` → `"nul_.x"`: the part before the first dot is compared
    - `"COM10"`, `"CONSOLE"` and `"conx"` stay
  - **`baseName`:**
    - `"Urlaub_2027.rev3.urlaub.json"` → `"Urlaub_2027"`
    - `"Urlaub_2027.rev3.urlaub(1).json"` → `"Urlaub_2027"` (Firefox's copy suffix)
    - `"Urlaub_2027.rev3.urlaub (2).json"` → `"Urlaub_2027"` (Chromium's)
    - `"Plan.URLAUB.JSON"` → `"Plan"`
    - `"Team.regeln.json"` → `"Team"`
    - `"notes.json"` → `"notes"`
    - `"plan.txt"` → `"plan.txt"`
    - `"Plan.rev12"` → `"Plan"`
    - `"Plan.REV2.urlaub.json"` → `"Plan"`
    - `"Plan.revision.urlaub.json"` → `"Plan.revision"`
    - `"a:b.urlaub.json"` → `"a-b"`
  - **`saveName`:** `saveName("Urlaub_2027.rev3.urlaub (2).json", 4)` → `"Urlaub_2027.rev4.urlaub.json"`.
  - **`saveAsName`:**
    - `("Beispiel GmbH", 2027)` → `"Beispiel GmbH_2027.urlaub.json"`
    - `(undefined, 2027)` → `"restlos_2027.urlaub.json"`
    - `("///", 2027)` → `"restlos_2027.urlaub.json"`
    - `("CON", 2027)` → `"CON__2027.urlaub.json"`

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/files/names.test.ts`. Expected: FAIL (module not found).

- [x] **Step 3: Implement** in `names.ts`.
  - **`safeBase`:** NFC first. Keep `\p{L}`, `\p{M}`, `\p{Nd}`, U+0020, `-`, `_`, `.`, `(` and `)`; every other code point becomes `-`. Collapse the runs, then trim. Cut to 100 code points and trim again. An empty result becomes `restlos`. Last comes the device name check on the part before the first dot: `CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, in any case.
  - **`baseName`:** strip, in this order:
    1. a final `.json` (any case);
    2. a copy suffix `\s*\(\d+\)` at the end;
    3. a final `.urlaub` or `.regeln` (any case);
    4. a final `.rev\d+` (any case).

    Then apply `safeBase`.

- [x] **Step 4: Run the tests to verify they pass:** `npm test -- tests/ui/files/names.test.ts`. Expected: PASS.

- [x] **Step 5: Commit A, the move.** Move the file names row of "Threats and countermeasures" in `docs/SPEC.md` unchanged into `security.md`, then update the status line and the row in issue 0055 (move the spec into the docs). Run `nice -n 19 npm run check`. Subject: "Move the file name rules from the spec".

- [x] **Step 6: Commit B, the code and the rewrite.**
  - Rewrite the moved row in the reference style.
  - Add "Names" to `file-operations.md`, with the four functions' rules.
  - Add the reason to `security-choices.md`: names reach the file system of every platform, and a device name or a path character would fail there.

  Run `nice -n 19 npm run check`. Subject: "Make the names of saved files safe on every platform".

### Task 3: Writing through a handle, the save picker and the download

**Files:**
- Create:
  - `src/ui/files/writing.ts`
  - `tests/ui/files/writing.test.ts`
- Modify:
  - `src/ui/files/opening.ts` (`FileHandle`)
  - `src/ui/files/picker.ts` (`showPicker`)
  - `tests/ui/files/picker.test.ts`

**Interfaces:**
- Produces, in `opening.ts`: `FileHandle` gains these optional members:
  - `requestPermission?(descriptor: { readonly mode: "readwrite" }): Promise<"granted" | "denied" | "prompt">`
  - `createWritable?(): Promise<Writable>`

  `Writable` is `{ write(data: string): Promise<void>; close(): Promise<void>; abort?(): Promise<void> }`.
- Produces, in `writing.ts`:
  - `askToWrite(handle: FileHandle): Promise<boolean>`. It calls `requestPermission` before its first `await`, so it must be called inside the click.
  - `writeText(handle: FileHandle, text: string): Promise<void>`
  - `hasSavePicker(scope: object): boolean`
  - `SavePickerScope`
  - `showSavePicker(scope: SavePickerScope, suggestedName: string, description: string): Promise<FileHandle | undefined>`
  - `DownloadScope`, declared by hand without DOM names like `PickerScope`: `{ document: { createElement(tag: "a"): AnchorLike; body: { append(node: AnchorLike): void } }; URL: { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void }; setTimeout(run: () => void, ms: number): unknown }`, with `AnchorLike` `{ href: string; download: string; click(): void; remove(): void }`
  - `download(scope: DownloadScope, text: string, name: string): void`

- [x] **Step 1: Write the failing tests** in `tests/ui/files/writing.test.ts`, with hand-made fakes as `picker.test.ts` uses:
  - **"askToWrite is true only when granted":** `"granted"` → true. `"denied"`, `"prompt"`, a rejecting `requestPermission` and a missing one → false. The call happens synchronously, so a flag the fake sets is set before the returned promise is awaited.
  - **"writeText writes and closes":** the fake writable records `["write", text]` and then `["close"]`.
  - **"writeText aborts and rejects when the write fails":** `abort` is called, and the promise rejects.
  - **"writeText rejects without createWritable".**
  - **`showSavePicker`:**
    - It passes `{ suggestedName, types: [{ description, accept: { "application/json": [".json"] } }] }`.
    - An `AbortError` resolves `undefined`.
    - A `SecurityError` rejects.
    - It returns the handle.
  - **`hasSavePicker`:** true with a function, false without.

  In `tests/ui/files/picker.test.ts`:
  - **"Open asks for write permission right after the picker":** `requestPermission` is called with `{ mode: "readwrite" }` before `getFile`.
  - **"a refused or failing write permission still opens the file".**

  Also in `writing.test.ts`: **"download clicks a link with the name and a Blob URL, and revokes the URL later"**. The unit tests run in Node without a DOM, so the test passes a fake `DownloadScope`.
  - The anchor has `download === name` and `href` is the fake URL, and it is clicked once.
  - The blob given to `createObjectURL` has the type `application/json` and the text as its content (`await blob.text()`).
  - The URL is revoked only when the function given to the fake `setTimeout` with `60_000` runs.
  - The anchor is removed after the click.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/files/writing.test.ts tests/ui/files/picker.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement.**
  - `download` builds `new Blob([text], { type: "application/json" })` and an `<a download>` that is appended, clicked and removed. It revokes the URL after 60 s.
  - In `showPicker`, call `handle.requestPermission?.({ mode: "readwrite" })` right after the picker resolves. Don't await it, and catch its failure.

- [x] **Step 4: Run the tests to verify they pass.** Same command. Expected: PASS.

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Write files through a handle or a download, and ask for write access when opening".

### Task 4: Save and Save as in the app

**Files:**
- Modify:
  - `src/ui/state/app.svelte.ts`. The file state may move into `src/ui/state/file.svelte.ts` if `app.svelte.ts` grows past about 500 lines.
  - `src/ui/calendar/status.ts`: the status `saved`.
  - `src/ui/i18n/de.json` and `en.json`
  - `docs/dev/en/reference/file-operations.md`: new sections "Save" and "Save as".
  - `docs/dev/en/reference/browsers-and-file-urls.md`: the saving bullet of "Delivery format".
  - `docs/SPEC.md`
  - `issues/0055-…`
- Test: `tests/ui-dom/state/app.test.ts`

**Interfaces:**
- Consumes:
  - Task 1: `Engine.save`, `Engine.saved`, `PlanState.revision`;
  - Task 2: `saveName`, `saveAsName`;
  - Task 3: `askToWrite`, `writeText`, `hasSavePicker`, `showSavePicker`, `download`.
- Produces:
  - `app.file`, typed `{ readonly name: string; readonly handle?: Promise<FileHandle | undefined> | FileHandle; readonly saved?: { readonly at: number; readonly downloaded: boolean } } | undefined`. It stays `undefined` for the example until it is saved.
  - `app.saving: boolean`, read only.
  - `app.save(mode: "save" | "saveAs"): Promise<boolean>`: true when a write or a download happened and the worker committed.
  - `app.downloads: number`: the downloads in this page session, for Task 7's note.
  - The status `{ kind: "saved"; name: string; downloaded: boolean }`.

- [x] **Step 1: Write the failing tests** in `tests/ui-dom/state/app.test.ts`. Use the `FakeWorker` there. The tests run in Node without a DOM: stub `showSaveFilePicker` on `globalThis` per test (`vi.stubGlobal`), and spy on `download` with `vi.mock` of `src/ui/files/writing.ts` and `importOriginal`, so no anchor is needed.
  - **"Save without a save picker downloads Base.revN and commits":**
    1. Open `Plan.rev1.urlaub.json` with `revision: 1` in its state.
    2. Call `app.save("save")` and answer `written` with revision 2 and token 7. The download gets the name `"Plan.rev2.urlaub.json"`, and the worker then receives `{ type: "saved", token: 7 }`.
    3. After the `state` answer, the call resolves `true`; `app.file.name === "Plan.rev2.urlaub.json"` and `app.file.saved.downloaded === true`; `app.downloads === 1`; the hint line status is `{ kind: "saved", downloaded: true }`.
  - **"Save with a granted handle writes through it and keeps the name":** the handle's writable receives the text, nothing downloads, `app.file.name` stays the handle's name, and `saved.downloaded === false`.
  - **"Save asks for write permission inside the call":** `requestPermission` was called before `app.save` returned its promise.
  - **"a refused permission or a failing write falls back to the download":** in both cases the handle stays and the download has the Save name.
  - **"Save without a handle opens the save picker with the Save name":** `showSaveFilePicker` was called synchronously with `suggestedName: "Plan.rev2.urlaub.json"`. The worker got `mode: "same"`. The returned handle is written, and `app.file` now holds it.
  - **"a cancelled save picker commits nothing":** an `AbortError` resolves `false`, no `saved` is sent, and `app.state.changed` stays `true`.
  - **"Save as gives the copy name and a copy":**
    - `suggestedName` (or the download name) is `"Beispiel GmbH_2027.urlaub.json"` for a plan whose `meta.name` is that contract name and whose period starts in 2027.
    - The worker got `mode: "copy"`.
  - **"Save in the example is Save as":** with `meta.example: true`, `app.save("save")` sends `mode: "copy"` and uses the copy name.
  - **"after Open without these parts the file has no handle":** accept a list with `counts.error === 1` from a picked file with a handle. `app.file.handle === undefined`, and Save opens the save picker.
  - **"a drop's handle replaces its promise when it resolves".**
  - **"input waits and a second save does nothing while a save runs":** while the `written` answer is outstanding, `app.applying === true` and `app.saving === true`. A second `app.save` resolves `false` and posts nothing.
  - **"Open does nothing while a save runs":** `app.openFile(picked)` during an outstanding `written` answer starts no worker, and `app.opening` stays `undefined`. `openFile` and `openExample` also return while `app.saving` is true.
  - **"a worker death during a save commits nothing":** the call resolves `false`, `engineError === "dead"`, and `app.file` is unchanged.
  - **"a stopped engine's late written answer does nothing":** accept another file while a save runs. Nothing is written or downloaded.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui-dom/state/app.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement `app.save`.** The order matters for the browser's user activation:
  1. Synchronously, before any `await`, start the call that needs the click:
     - `askToWrite(handle)` for Save with a resolved handle;
     - `showSavePicker(…)` for Save without a handle, for Save as, and for the example, when `hasSavePicker(globalThis)`. The app passes `globalThis` as the scope everywhere, never `window`, because the unit tests run in Node.

     The Save name uses `Math.min(state.revision + 1, Number.MAX_SAFE_INTEGER)`. The copy name uses `textFor(meta.name, i18n.lang)` and `meta.period.from.year`.
  2. Request `engine.save(mode)` in parallel. It counts as in flight, so `applying` is set.
  3. Then write, or download, and finally send `saved`.

  Every failure other than the picker's cancel falls back to the download. A download's name is `written`'s Save name or copy name.

  `#accept` clears `saved`. It keeps no handle when the accepted list has an Error, and it replaces a drop's handle promise once that resolves.

- [x] **Step 4: Run the tests to verify they pass:** `npm test -- tests/ui-dom/state/app.test.ts`. Expected: PASS.

- [x] **Step 5: Commit A, the move.** Move these parts of `docs/SPEC.md` unchanged:
  - the Save and Save as rows of "File operations", into `file-operations.md`;
  - the saving bullet of "Delivery format", into `browsers-and-file-urls.md`.

  Update both status lines and their rows in issue 0055. Run `nice -n 19 npm run check`. Subject: "Move the saving rules from the spec".

- [x] **Step 6: Commit B.** Commit the code and rewrite the moved text. `file-operations.md` "Save" and "Save as" state:
  - the handle, the permission, the save picker and the download fallback;
  - the token handshake;
  - that input waits;
  - "Open without these parts";
  - the hint line's status.

  Run `nice -n 19 npm run check`. Subject: "Save and save as through a handle, the save picker or a download".

### Task 5: Save, the File menu and Ctrl+S on the toolbar

**Files:**
- Create:
  - `src/ui/icons/save.svg`, from the lucide-static 1.60.0 tarball in the npm cache (see "For plan 3" in the design). Check its integrity hash and copy it unchanged.
  - `e2e/save.spec.ts`
- Modify:
  - `src/ui/icons/names.ts`, `index.ts`
  - `REUSE.toml`: the Feather list
  - `src/ui/screens/Toolbar.svelte`
  - `src/ui/files/commands.svelte.ts`
  - `src/ui/files/FileLayer.svelte` (Ctrl+S)
  - `src/ui/state/keys.ts`
  - `src/ui/i18n/*.json`
  - `e2e/helpers.ts`: a stub for `showSaveFilePicker` and for handles that record writes.
  - `docs/dev/en/reference/controls.md`: "Save button", "File menu", "More menu", "Icons".
  - `docs/dev/en/reference/keyboard-shortcuts.md`
  - `docs/dev/en/reference/start-screen.md`
  - `docs/SPEC.md`
  - `issues/0055-…`
  - the gallery's toolbar section, if a state is missing
- Test:
  - `tests/ui/state/keys.test.ts`
  - `tests/ui/icons/parse.test.ts`
  - `e2e/save.spec.ts`
  - `e2e/toolbar.spec.ts`

**Interfaces:**
- Consumes: Task 4's `app.save`, `app.saving`.
- Produces:
  - `Shortcut` gains `"save"`.
  - `fileCommands.save(opener: HTMLElement): void`, `fileCommands.saveAs(opener: HTMLElement): void` and `fileCommands.saveKey(): void`. They do nothing while a file opens, a save runs or the prompt shows.
  - The icon name `save`.
  - The File menu's id `toolbar-file`.

- [x] **Step 1: Write the failing unit tests.** In `keys.test.ts`:
  - Ctrl+S, Cmd+S, and Ctrl+S with the physical `KeyS` and a Cyrillic `key` → `"save"`;
  - Ctrl+Shift+S and Ctrl+Alt+S → `undefined`.

  In the icon test, 15 icon files, including `save`.

- [x] **Step 2: Write the failing e2e tests** in `e2e/save.spec.ts`:
  - **Firefox and WebKit:**
    - "Save downloads Name.rev2 and reading it back gives the same plan":
      1. Open `Plan.rev1.urlaub.json` with revision 1 through the input, and book 14 June.
      2. Save gives the suggested file name `Plan.rev2.urlaub.json`. Its content has `revision: 2` and the booked day.
      3. Opening the downloaded content shows 14 June booked.
    - "a second Save gives rev3".
    - "Save as suggests ContractName_2027 with a new id and revision 1".
    - "the example's Save as own file downloads ContractName_2027, and the note is gone".
  - **Chromium,** with the stubs:
    - "Save writes into the opened file's handle and downloads nothing";
    - "a refused permission falls back to the download";
    - "a cancelled save picker changes nothing";
    - "Save as writes into the picked handle".
  - **Both:**
    - "Ctrl+S saves, also with the focus in a control";
    - "Ctrl+S on the start screen and with a dialog open does nothing and is prevented": check `defaultPrevented` through a listener the test adds.
  - **Compact toolbar at 375 px:** "Save stays on the bar; More holds Open, Save as and Close in that order before the settings". Close follows in Task 6, so this task asserts Open and Save as, and Task 6 extends the assertion.
  - **axe** on the open File menu.

- [x] **Step 3: Run them to verify they fail:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/save.spec.ts`. Expected: FAIL (no Save button).

- [x] **Step 4: Implement.**
  - **Wide bar:** the groups from "Decisions this plan makes".
    - Save is a `Button` with the icon `save` and the text "Speichern" ("Save"). In the example its text is "Als eigene Datei speichern" ("Save as own file").
    - File is a `Button` "Datei" ("File"). It opens a Popover with a fine pointer, or a Sheet with a coarse one, named like the More menu's pattern. It holds plain buttons, and `aria-pressed` shows while it is open.
  - **Compact bar:** Save is an `IconButton`. Open and Save as go at the top of More.
  - **Focus:** Save keeps the focus. Save as from a menu closes the menu first and gives the focus to its button, as `openFromMenu` does.
  - **Ctrl+S** behaves like Ctrl+O in `FileLayer`. It is always prevented, and it does nothing with a dialog open or on the start screen.

- [x] **Step 5: Run the tests to verify they pass.** Run the unit tests, then the e2e specs `e2e/save.spec.ts e2e/toolbar.spec.ts e2e/open-commands.spec.ts e2e/keyboard.spec.ts`, then the gallery with `--update-snapshots=missing`.
  - The toolbar screenshots change with the new buttons. Rewrite only the baselines of the toolbar, main and controls sections, and look at each changed PNG before you commit it.
  - Name every rewritten baseline in the report.

- [x] **Step 6: Commit A, the move.** Move these parts of `docs/SPEC.md` unchanged:
  - from "Built-in help": the Ctrl+S row, the menu-only sentence (New, Save as and Close) and "View example: Save as own file";
  - from "Controls, icons and fonts": the File menu bullet.

  Their destinations are `keyboard-shortcuts.md`, `controls.md` and `start-screen.md`. Update the status lines and the rows in issue 0055. Run `nice -n 19 npm run check`. Subject: "Move the save commands from the spec".

- [x] **Step 7: Commit B.** Commit the code and rewrite the moved text.
  - The wide bar's groups and their wrap go into `controls.md`.
  - In `start-screen.md`, "Changes to the example are lost" becomes "until it is saved as its own file".

  Run `nice -n 19 npm run check`. Subject: "Add Save, the File menu and Ctrl+S to the toolbar".

### Task 6: Close and the prompt's Save

**Files:**
- Modify:
  - `src/ui/state/app.svelte.ts` (`close`)
  - `src/ui/files/commands.svelte.ts`
  - `src/ui/files/UnsavedPrompt.svelte`
  - `src/ui/screens/Toolbar.svelte`: Close in the File menu and in More
  - `src/ui/screens/StartScreen.svelte`: the focus after Close
  - `src/ui/i18n/*.json`
  - `docs/dev/en/reference/file-operations.md` ("Unsaved changes", a new "Close")
  - `docs/SPEC.md`
  - `issues/0055-…`
- Test:
  - `tests/ui-dom/state/app.test.ts`
  - `e2e/save.spec.ts`
  - `e2e/open-commands.spec.ts`

**Interfaces:**
- Consumes: Task 4's `app.save`; Task 5's `fileCommands.save`.
- Produces:
  - `app.close(): void`. It stops the engine of the plan on screen and clears `state`, `file`, `hint`, `status`, `selection` and `engineError`. Then `screen` is `"start"`.
  - `fileCommands.close(opener: HTMLElement): void`.
  - The prompt's type is `{ readonly then: () => void; readonly afterSave: () => void }`.
  - `fileCommands.promptSave(): void`.

- [x] **Step 1: Write the failing tests.** In `app.test.ts`:
  - "close stops the worker and clears the plan": the worker is terminated, `app.screen === "start"`, `app.state === undefined` and `app.file === undefined`.
  - "close during a save does nothing".

  In `e2e/save.spec.ts`:
  - "Close without changes goes to the start screen, and its heading has the focus". The start screen's `h1` gets `tabindex="-1"` for that, and nothing else on the start screen changes;
  - "Close with changes asks; Cancel and Escape keep everything";
  - "Don't save closes";
  - "the prompt's Save downloads first and then closes" (Firefox);
  - "a cancelled save picker in the prompt's Save keeps the plan open" (Chromium);
  - "the prompt's Save before Open shows the Open dialog after the save" (Firefox);
  - "the compact More menu holds Open, Save as and Close in that order".

  In `open-commands.spec.ts`: the prompt now has three buttons: Cancel (focused), "Nicht speichern" ("Don't save") and "Speichern" ("Save", the primary look).

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui-dom/state/app.test.ts`, then `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/save.spec.ts e2e/open-commands.spec.ts`. Expected: FAIL.

- [x] **Step 3: Implement.**
  - **The prompt's Save** calls `closeNow`, then `app.save("save")`, which in the example is Save as own file. If that resolves true, it calls `afterSave`.
  - **`afterSave` per command:**
    - Open: `this.choosing = true` (the Open dialog).
    - Ctrl+O: the same.
    - A drop: open the dropped file.
    - Close: `app.close()`.
  - **`then`** stays what "Don't save" runs.
  - **The prompt text** names what follows: a select on `open` or `close`, through the UI texts how-to.

- [x] **Step 4: Run the tests to verify they pass.** Use the same commands, plus `e2e/toolbar.spec.ts`. Expected: PASS.

- [x] **Step 5: Commit A, the move.** Move these rows of "File operations" in `docs/SPEC.md` unchanged into `file-operations.md`:
  - the Close row;
  - the prompt part of the unsaved bullet ("Open and Close ask 'Save / Don't save / Cancel'"). New stays planned in the spec.

  Update the status line and the row in issue 0055. Run `nice -n 19 npm run check`. Subject: "Move the close and prompt rules from the spec".

- [x] **Step 6: Commit B.** Commit the code and rewrite the moved text. Run `nice -n 19 npm run check`. Subject: "Close a plan, and save from the prompt over unsaved changes".

### Task 7: The unsaved marker, the status line, `beforeunload` and the download note

**Files:**
- Create: `src/ui/files/DownloadNote.svelte`
- Modify:
  - `src/ui/App.svelte`: `document.title` and `beforeunload`
  - `src/ui/screens/Toolbar.svelte`: the status line
  - `src/ui/screens/MainScreen.svelte`: the note under the toolbar
  - `src/ui/i18n/format.ts`: `formatTime`
  - `src/ui/i18n/*.json`
  - `docs/dev/en/reference/file-operations.md` ("Unsaved state", "Download note")
  - `docs/dev/en/explanation/delivery-format.md`: why the note exists
  - `docs/dev/en/reference/screen-sizes.md`: where the status line and the note sit at each width
  - `docs/SPEC.md`
  - `issues/0055-…`
- Test:
  - `tests/ui/i18n/format.test.ts`
  - `e2e/save.spec.ts`
  - `e2e/screen-reader.spec.ts`, if the count of live regions changes

**Interfaces:**
- Consumes: Task 4's `app.file.saved` and `app.downloads`; `app.state.changed`.
- Produces: `formatTime(ms: number, locale: Locale): string` (hour and minute).

- [x] **Step 1: Write the failing tests.**
  - **`format.test.ts`:** `formatTime(new Date(2027, 5, 1, 14, 32).getTime(), "de")` → `"14:32"`, and the en result contains `"32"`.
  - **`e2e/save.spec.ts`:**
    - "the title is 'Name – restlos' and gets '• ' after a change, which Save takes away, and so does undo back to the saved leave";
    - "the example's title is the contract name";
    - "the status line says unsaved changes, then 'downloaded at' with the time" (Firefox), "saved at" (Chromium stub);
    - "the example shows its note and no status line until it is saved as its own file";
    - "`beforeunload` fires only with unsaved changes": `page.close({ runBeforeUnload: true })` with a `dialog` listener of type `beforeunload`, once with a change and once without;
    - "the download note shows after the first download, closes with its button, and doesn't come back after the next download";
    - "the note doesn't show on the Chromium handle path".

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/i18n/format.test.ts`, then `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/save.spec.ts`. Expected: FAIL.

- [x] **Step 3: Implement.**
  - **`document.title`:** `restlos` on the start screen; on the main screen `• Name – restlos` or `Name – restlos`, where Name is `app.file.name`, or for the example the contract name.
  - **`beforeunload`:** registered in an `$effect` only while `app.state?.changed` is true. Its handler calls `preventDefault()`.
  - **The status line** is a `<p>` beside the title that is not a live region: the file name, then "unsaved changes", or "saved at {time}", or "downloaded at {time}".
  - **The download note** sits under the toolbar and has a close button. It shows when `app.downloads` first becomes 1 and doesn't show again in this page session after its close.

- [x] **Step 4: Run the tests to verify they pass.** Use the same commands, plus `e2e/screen-reader.spec.ts e2e/a11y.spec.ts`, and the gallery with `--update-snapshots=missing`. Look at each changed PNG.

- [x] **Step 5: Commit A, the move.** Move the title part of the unsaved bullet of "File operations" in `docs/SPEC.md` unchanged (the `• filename` and `beforeunload` sentences). The recovery copy stays planned. Run `nice -n 19 npm run check`. Subject: "Move the unsaved marker rules from the spec".

- [x] **Step 6: Commit B.** Commit the code and rewrite the moved text. Run `nice -n 19 npm run check`. Subject: "Show the unsaved state in the title and the toolbar, and where downloads go".

### Task 8: The ESR reading, the issues and the full e2e run

**Files:**
- Modify:
  - `docs/dev/en/reference/browsers-and-file-urls.md`
  - `AGENTS.md` ("Browsers")
  - `issues/0024-ux-proposals-for-the-ui-branch.md`
  - `issues/0067-manual-checks-of-opening-and-saving-files.md`
  - `docs/dev/en/reference/file-operations.md`, only if the run finds a gap

- [x] **Step 1: Write call 37's reading.** In `browsers-and-file-urls.md`: every function of the app works with what the current Firefox ESR has. A feature that only newer browsers have may add to it behind feature detection, with the ESR path complete. Name the two such features: File System Access and `position-area`.

  Then add the clause to the "Browsers" rule in `AGENTS.md`, linking that page.

- [x] **Step 2: Issue 0024.** In its notes, add a line for each proposal this package decided:
  - proposal 2, adopted with the status line as text;
  - proposal 3, adopted for `beforeunload`, while the recovery copy waits for the next package;
  - proposal 5, adopted;
  - proposal 6, adopted.

  Each line names the reference page that now states it. The issue stays `open`.

- [x] **Step 3: Issue 0067.** Checks (a) and (d) now have the saving they need. Replace "when saving is built" with what to do, step by step. Add a check (h): in Chromium, Save after "Open without these parts" opens the save picker, and the picker can overwrite the opened file.

- [x] **Step 4: Run the full e2e suite:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`. Expected: PASS in Chromium, Firefox and WebKit.
  - Repeat a timed-out test alone before you treat it as failed.
  - A real failure is fixed with a test, in the owning task's files, before you go on.

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Write the reading of the ESR rule, and update the issues of saving files".
