<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Architecture

How restlos is built: the technology, the engine, its day numbers, the worker it runs in and the single HTML file. The reasons are in [Architecture choices](../explanation/architecture-choices.md).

## Technology

- **UI:** Svelte 5 and TypeScript.
- **Build:** Vite with vite-plugin-singlefile (`vite.config.ts`).
- **Tests:** Vitest; the other test tools are in [Test strategy](test-strategy.md).

The approved packages are in [Dependencies](dependencies.md), their exact versions in [`package.json`](../../../../package.json).

## Engine

The engine (`src/engine/`) is a pure TypeScript module without DOM and without runtime dependencies:

- It imports only its own modules and the holiday data in `src/data/holidays/`, no package.
- It is type-checked without the DOM types: `tsconfig.json` has `lib: ["es2023"]` and leaves out `src/ui`.
- It must not import Node modules: ESLint's `no-restricted-imports` in `eslint.config.js` forbids them in `src/`.

Its input contract:

- **Typed input:** invalid typed input throws `RangeError` as a programming error. This covers units out of range, partial own leave without `part`, two leave entries for one day and a malformed range.
- **File text:** `readFile` in `src/engine/file/read.ts` checks a file's text. Only what it loads reaches `planInput` and `computePlan`.
- **Results:** problems and warnings are codes with data, never sentences (`Problem` in `src/engine/counting/plan.ts`, `RuleWarning` in `src/engine/counting/warnings.ts`).

What the two sides import from the engine:

- **Page:** everything under `src/ui/` except `src/ui/worker/session.ts`, `src/ui/worker/serve.ts` and `src/ui/worker/engine-worker.ts`, which run in the worker. The page imports values only from `src/engine/days.ts`, `src/engine/weight.ts`, `src/engine/file/text.ts`, `src/engine/counting/leave.ts` (`evaluateLeave`), `src/engine/counting/period.ts` (the period helpers, values without data) and `src/engine/file/limits.ts` (`LIMITS`, for the size guard `tooLargeToRead` in `src/ui/files/opening.ts` and the longest period, `LIMITS.periodMonths`, in `src/ui/files/new-setup.ts`), which imports nothing. It may import types from any engine module.
- **Worker:** `src/ui/worker/session.ts` imports `computePlan`, `planInput`, `readFile`, `checkCount`, `checkSteps`, `prepareSave`, `writeFile`, `newPlanFile`, `planFromRuleSet`, `nextPlanFile` and `BuildError` (`src/engine/file/new.ts`), `importOtherPlan` (`src/engine/file/other-plan.ts`), `LIMITS`, `utf8Length`, `SEVERITY`, `WEEKDAYS`, `UNITS_PER_DAY` and `parseWeight` from the engine and `countries` from `src/data/holidays/`.

Every output reads the state the engine computes, and no output has its own cost logic. The UI is the only output built. It shows the costs and totals the worker sends (`PlanState` and `Hint` in `src/ui/worker/protocol.ts`).

## Day numbers

The engine counts calendar days as integer day numbers, as the "Dates" [hard rule](../../../../AGENTS.md#hard-rules) requires. `DayNumber` in `src/engine/days.ts` is the number of days since 1970-01-01, which is day 0. Day numbers cover the years 1583 to 9999 (`MIN_YEAR` and `MAX_YEAR`). ESLint's `no-restricted-globals` forbids `Date` in `src/engine/`.

An invalid date throws `RangeError` and is never shifted to a neighbouring day. Invalid dates are:

- a day the month doesn't have, such as `2027-02-30`;
- a string that isn't `YYYY-MM-DD`;
- a value that isn't an integer;
- a year outside 1583 to 9999.

`weekdayOf` is the exception: it takes any integer day number.

## Worker

- **Start:** the engine runs in a classic Web Worker started from a `blob:` URL. The build bundles `src/ui/worker/engine-worker.ts` into one classic script and gives it to the page as a string (`virtual:restlos-worker` in `scripts/build/vite-restlos.ts`). `startEngine` in `src/ui/worker/client.ts` makes the `blob:` URL from it. Every Open starts its own worker, which gets that one open and no other (`openFile` in `src/ui/state/app.svelte.ts`). The worker that held the plan before keeps it until the user accepts the new file, then stops. Cancel stops the new worker at any step.
- **State:** the worker holds the open file, its leave with undo and redo, and the computed result (`Session` in `src/ui/worker/session.ts`). Opening a file and every change run there. A rule set opens no plan: the worker keeps the rule set for one `plan`.
- **Opening:** the worker reads the file, then checks it in slices of 20 ms that yield to its event loop, so a skip arrives between rules. It posts progress at most once per percent and ends with `opened`, the plan's state and the list of the report and the hints, or with `refused` (`serve` in `src/ui/worker/serve.ts`).
- **Previews:** the calendar's previews of a change, such as a drag, are computed in the worker without changing the plan (`preview` in `Session`). They are coalesced: at most one is in flight, and only the newest waiting request is sent after it (`src/ui/worker/client.ts`). The leave bar's drag preview is the exception: the page computes it with `evaluateLeave` (`withOwnLeave` in `src/ui/calendar/leave-switch.ts`).
- **New:** `setupData` is answered with `setupData`: for each country of the holiday data its name key, its states, its standard work week in units and its local rules, each with its states, its name and explanation keys and every source's title and URL (`SetupData`). The page imports no holiday data. `create` builds an Empty plan from the setup (`NewSetup` in `src/engine/file/new.ts`) and opens it: it is answered with `opened` and an empty list, or with `failed` for a setup the reader would refuse. A built file whose text is larger than `LIMITS.fileBytes` is answered with `failed` too (`writtenWithinLimit` in `src/ui/worker/session.ts`). A `create` is the worker's one open, as an Open is. A `create` that fails leaves nothing open in the worker, so the client takes another `create` or Open after it (`create` in `src/ui/worker/client.ts`).
- **From a rule set:** a rule set's `opened` carries `RuleSetMeta`: the contract's name, its `country`, its `state` and `options` when it has them, all of its week entries, at most 100, because the preset depends on the period the user chooses, and its `minUnit`. `plan` goes to the worker that opened the rule set and builds a plan from it with the personal setup (`PersonalSetup` in `src/engine/file/new.ts`): it is answered with `opened` and an empty list, or with `failed`. A `plan` that succeeds uses the rule set up, so a second `plan` is answered with `failed`, as is a `plan` with no rule set opened before. A `plan` that fails changes nothing: the worker keeps the rule set for another try, and a plan open in it stays open. The client sends `plan` only after the open resolved with a rule set, one at a time, and no more once one succeeded (`planFromRuleSet` in `src/ui/worker/client.ts`). Like `create`, a `plan` makes a pending open stale.
- **Next year's file:** `next` goes to the worker of the plan on screen and leaves its session as it is: the same leave, the same `changed` and the same undo history. It is answered with `nextFile`, the text of next year's file built from the file as opened or last saved (`NextSetup` and `nextPlanFile` in `src/engine/file/new.ts`). With `include`, the file gets the plan as it is on screen, with the current leave, as a source of leave from another plan (`importOtherPlan` on its written text). When that source is left out, `left` says why: the file already has the most sources (`sources`), the source would take the source days of the new period's computation window over the limit (`sourceDays`), the source would take the text over `LIMITS.fileBytes` while the file without it stays within it (`tooLarge`), or the import refused the plan (`refused`). A setup the reader would refuse, kept sources that alone have too many source days for the new period, and a text larger than `LIMITS.fileBytes` without the source are answered with `failed`.
- **Saving:** `save` is answered with `written`: the file's text with the current leave, its `id`, its revision and a token, without committing anything. The page writes the text, then sends `saved` with the token; only then the written file becomes the baseline of `changed`. Only the newest save's token commits. A plan counts as changed until its first save when its file was opened with an Error in its report, when `create` or `plan` built it, or when it was opened with `unsaved` (`save` and `saved` in `Session`).
- **Handover:** the page receives only what it shows: `PlanState` and `Hint`, the written file for a save (`Written`), the holiday data for the setup (`SetupData`), while a file opens the progress of its check, the opened file with its list of the report and the hints (`OpenedFile` and `OpenList`) or the refusal (`OpenRefusal`), for `create` and `plan` the opened plan with an empty list, and for `next` the text of next year's file (`NextFile`). A `failed` answer carries the error's message and, when the worker refused to build a file for `create`, `plan` or `next`, a `reason` the New dialog names (`BuildFailure` and `BuildError` in `src/engine/file/new.ts`): `sourceDays` when the sources have too many days for the period, `tooLarge` when the file's text would be larger than `LIMITS.fileBytes`, and `setup` for an answer of the setup the reader would refuse. Any other failure, such as no rule set or no plan open, has no reason. The client rejects a `failed` answer with an `EngineError` that carries the `reason` (`src/ui/worker/client.ts`). Messages in both directions are plain objects (`Request` and `Response` in `src/ui/worker/protocol.ts`); a file's text travels as a string. The page sends `open` with the file's text and whether it is the example or `unsaved`, `create` with the setup, `plan` with the personal setup, `next` with next year's setup and `include`, and `setupData`. Messages must not carry Blobs.
- **Failure:** a change or a preview that fails in the engine is answered with `failed`, and the plan in the worker stays as it was. A worker that dies is not restarted. The main screen then says to reload the page and that unsaved changes are lost (`engineError` in `src/ui/state/app.svelte.ts`, [Live regions](accessibility.md#live-regions)). A worker stopped on purpose, because the user accepted another file or closed the plan, rejects the requests it still had, and the page shows nothing for them.
- **Policy:** the worker inherits the page's Content Security Policy (`standardPolicy` in `scripts/build/html.ts`, `worker-src blob:`). What it forbids is in the "Security" [hard rule](../../../../AGENTS.md#hard-rules).

## Single-file build

- **One file:** `npm run build` writes one HTML file, `dist/restlos-urlaubsplaner.html` (`OUTPUT_FILE` in `scripts/build/vite-restlos.ts`).
- **Inlined:** vite-plugin-singlefile puts the scripts and styles into the page. The worker's code with the holiday data (`src/data/holidays/`), the SVG icons (`src/ui/icons/`) and the built-in example plan are in it too. The build fails when the page still loads a script or style file.
- **Size budget:** the build fails when the HTML file is larger than 600 KB, 614,400 bytes (`MAX_BYTES`). The limit covers the whole file, the DE/EN catalogs included.
