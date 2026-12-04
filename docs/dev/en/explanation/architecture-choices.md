<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Architecture choices

restlos is written in Svelte 5 and TypeScript, built with Vite and vite-plugin-singlefile into one HTML file, and tested with Vitest. The calendar engine is a pure TypeScript module without DOM and without runtime dependencies. It runs in a classic Web Worker started from a `blob:` URL, keeps the model there and hands the page only what it shows. The facts are in [Architecture](../reference/architecture.md) and [Test strategy](../reference/test-strategy.md).

## Why

- **One HTML file:** vite-plugin-singlefile inlines JavaScript and CSS into the page, so the app is a single file that opens from disk.
- **A pure engine:** without DOM and without dependencies it can be verified in isolation, in Node, with Vitest.
- **Integer day numbers:** calendar days never pass through JavaScript `Date` and the local time zone. That prevents shifts by one day around daylight saving time changes.
- **A worker:** opening a file and computing the plan run off the page's thread, so the page stays responsive.
- **One worker per open file:** reading a file is one synchronous call, so only ending its worker stops it. A fresh worker for each file lets Cancel act at once and never touches the open plan with a file the user didn't accept, and the worker that read the file is the one that keeps it. The cost is one worker start per Open.
- **No restart of a dead worker:** the plan and its undo history live only in the worker ([Worker](../reference/architecture.md#worker), "State"). A new worker would start without them, so the page asks for a reload instead.
- **A classic worker from a `blob:` URL:** of the worker kinds tried, only this one starts from `file://` in Firefox and Chromium under the page's Content Security Policy ([Web Worker from `file://`](../../../feasibility.md#web-worker-from-file)).
- **A threshold of 100 ms:** the model's place was decided by a rule. If receiving the whole model blocks the page for more than 100 ms, the model stays in the worker and the page gets only what it shows. The rule applies to the Firefox ESR on the reference machine. 100 ms is the usual budget for responding to an input.
- **The model stays in the worker:** with the largest file within the limits, the model is about 13.2 MB as JSON. Measured on 2026-11-02 on the reference machine, handing all of it to the page blocked the page for 69–152 ms per handover. These are medians in all three tested browsers; single handovers reached 250 ms in the Firefox ESR. Handing over what one year of the calendar shows took 0.3–2 ms.
- **No Blobs in messages:** Safari can't pass a Blob between page and worker ([WebKit bug 258443](https://bugs.webkit.org/show_bug.cgi?id=258443)). Strings, plain objects and ArrayBuffers pass in every browser.
- **Instruction counts for performance:** they depend only on the code and its input, where wall-clock times depend on the machine. A run that collects garbage fails, because when a collection runs depends on where the repository is checked out.
- **One baseline for CI and local runs:** on GitHub's runners the counts agreed with the local ones within 0.5 %, on AMD and Intel CPUs alike (measured 2026-10-24).
- **Developer commands start in JavaScript:** the Node entry points of developer commands, such as `scripts/plan.js` and `scripts/ts-hooks.js`, are plain JavaScript. The project has no `@types/node`, and adding it would be a new package, which needs the maintainer's approval. Only pure formatters, such as `scripts/plan-summary.ts`, stay TypeScript.
- **`erasableSyntaxOnly`:** with it, Node's default type stripping runs the engine's TypeScript sources, without the experimental `--experimental-transform-types` flag.

## Rejected alternatives

- **A module worker from a `blob:` URL:** it doesn't start from `file://` in Chromium.
- **Vite's inline worker:** its wrapper falls back to a `data:` URL, which the Content Security Policy blocks. restlos builds its own small wrapper instead.
- **Handing the whole model to the page:** every handover would block the page for 69–152 ms, against 0.3–2 ms for what one year shows.
- **Blobs between page and worker:** they fail in Safari.
- **A reader worker that hands the model over:** it would read and check the file, then post the model to the page, which posts it to the session worker. The model would travel twice, and its `positions` is a `Map` that would have to be flattened.
- **Reading in the session worker:** Cancel would have to wait until the largest file is read.
- **Comparing with the merge base in CI:** CI would measure the pull request and its merge base in the same job. Per scenario it would allow the base's count times the ratio of the two commits' baselines, plus 5 %. It would be needed if a scenario on a sampled runner were more than ±1 % off the checked-in baseline. On 2026-10-24, ten runs on AMD EPYC 7763, AMD EPYC 9V45 and Intel Xeon Platinum 8573C stayed within 0.1 %, except `write:limitsPlan` at +0.2 to +0.5 %.
