// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The engine worker's message loop (docs/dev/en/reference/architecture.md, "Worker"). An open reads the file,
// then checks it in slices that yield to the worker's event loop, so a skip arrives between rules. Pure: the
// clock and the posting come from engine-worker.ts, and the tests pass fakes.
import type { OpenedAs, Request, Response } from "./protocol.ts";
import { respond, type Session } from "./session.ts";

/** How long one slice of the check runs before it yields. */
export const SLICE_MS = 20;

export interface Clock {
  /** Milliseconds, only compared with each other. */
  now(): number;
  /** Runs `run` after the messages that arrived meanwhile. */
  later(run: () => void): void;
}

interface Running {
  readonly id: number;
  readonly total: number;
  skipped: boolean;
  /** The last percent posted as progress. */
  percent: number;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * The handler of the worker's requests: opens with progress, skip and the list; the other requests through
 * `respond`. A `create` or a `plan` makes a pending open stale, as a newer open does.
 */
export function serve(session: Session, post: (response: Response) => void, clock: Clock): (request: Request) => void {
  let running: Running | undefined;

  const fail = (id: number, error: unknown): void => {
    post({ id, type: "failed", message: messageOf(error) });
  };

  /** One slice of the check of `run`; a newer open makes it stale. */
  const slice = (run: Running): void => {
    if (running !== run) return;
    try {
      if (!run.skipped) {
        const start = clock.now();
        const done = session.checkSome(() => run.skipped || clock.now() - start >= SLICE_MS);
        if (done < run.total && !run.skipped) {
          const percent = Math.floor((done * 100) / run.total);
          if (percent > run.percent) {
            run.percent = percent;
            post({ id: run.id, type: "progress", done, total: run.total });
          }
          clock.later(() => slice(run));
          return;
        }
      }
      running = undefined;
      post({ id: run.id, type: "opened", opened: session.finish(run.skipped) });
    } catch (error) {
      running = undefined;
      fail(run.id, error);
    }
  };

  const open = (id: number, text: string, example: boolean, as: OpenedAs): void => {
    running = undefined;
    try {
      const read = session.read(text, example, as);
      if ("refused" in read) {
        post({ id, type: "refused", refusal: read.refused });
        return;
      }
      const run: Running = { id, total: read.total, skipped: false, percent: 0 };
      running = run;
      if (read.total > 0) post({ id, type: "progress", done: 0, total: read.total });
      slice(run);
    } catch (error) {
      fail(id, error);
    }
  };

  return (request) => {
    switch (request.type) {
      case "open":
        open(request.id, request.text, request.example, request.as);
        return;
      case "skip":
        if (running?.id === request.id) running.skipped = true;
        return;
      case "create":
      case "plan":
      case "editRuleSet":
        // The pending open goes stale: its next slice ends without an answer, so it is never answered. The
        // client's one-open guard sends no `create`, `plan` or `editRuleSet` while an open is pending, which makes
        // that unreachable from the page.
        running = undefined;
        post(respond(session, request));
        return;
      default:
        post(respond(session, request));
    }
  };
}
