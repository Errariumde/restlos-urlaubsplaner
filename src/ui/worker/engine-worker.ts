// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The engine worker's entry. The build bundles it into one classic script (scripts/build/vite-restlos.ts,
// `virtual:restlos-worker`), and the page starts it from a `blob:` URL (client.ts).
import type { Request, Response } from "./protocol.ts";
import { serve } from "./serve.ts";
import { Session } from "./session.ts";

/** The part of the worker's global scope this file uses; the UI program has the DOM types, not the worker's. */
interface WorkerScope {
  onmessage: ((event: { readonly data: Request }) => void) | null;
  postMessage(message: Response): void;
}

const scope = self as unknown as WorkerScope;
// `performance.now` and `setTimeout` are looked up at each call, so a test can replace them after the start.
const handle = serve(new Session(), (response) => scope.postMessage(response), {
  now: () => performance.now(),
  later: (run) => setTimeout(run, 0),
});

scope.onmessage = ({ data }) => {
  handle(data);
};
