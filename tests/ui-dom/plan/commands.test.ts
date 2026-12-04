// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { beforeEach, describe, expect, it, vi } from "vitest";
import { planCommands } from "../../../src/ui/plan/commands.svelte.ts";
import { app } from "../../../src/ui/state/app.svelte.ts";
import type { PlanState } from "../../../src/ui/worker/protocol.ts";

// The app state module starts the engine's worker from this virtual module (src/ui/vite-env.d.ts).
vi.mock("virtual:restlos-worker", () => ({ default: "/* worker */" }));

const heading = {} as HTMLElement;
const plan = {} as HTMLElement;

beforeEach(() => {
  app.state = {} as PlanState;
  planCommands.closeSources();
});

describe("planCommands.openSources", () => {
  it("an opening from Create names its way until the dialog closes", () => {
    planCommands.openSources(heading, "ruleSet");
    expect(planCommands.sourcesOpen).toBe(true);
    expect(planCommands.opener).toBe(heading);
    expect(planCommands.sourcesCreated).toBe("ruleSet");
    planCommands.closeSources();
    expect(planCommands.sourcesOpen).toBe(false);
    expect(planCommands.sourcesCreated).toBeUndefined();
  });

  it("an opening without a way clears the way of the one before", () => {
    planCommands.openSources(heading, "empty");
    planCommands.openSources(plan);
    expect(planCommands.opener).toBe(plan);
    expect(planCommands.sourcesCreated).toBeUndefined();
  });

  it("nothing opens without a plan", () => {
    app.state = undefined;
    planCommands.openSources(heading, "next");
    expect(planCommands.sourcesOpen).toBe(false);
    expect(planCommands.sourcesCreated).toBeUndefined();
  });
});
