// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { PlanState } from "../../src/ui/worker/protocol.ts";
import type { Session } from "../../src/ui/worker/session.ts";

/**
 * Opens a plan file in the session and returns its state; throws when the file doesn't open as a plan. With
 * `unsaved`, the plan counts as changed until its first save.
 */
export function openPlan(session: Session, text: string, example: boolean, unsaved = false): PlanState {
  const outcome = session.open(text, example, unsaved);
  if (outcome.kind !== "plan") throw new Error(`Not opened as a plan: ${outcome.kind}`);
  return outcome.state;
}
