// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "../../../src/ui/i18n/i18n.svelte.ts";
import { fileCommands } from "../../../src/ui/files/commands.svelte.ts";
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
  planCommands.closeUpdateRules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fileCommands.input = undefined;
  planCommands.ruleSetDialogInput = undefined;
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

describe("planCommands.openByHand", () => {
  it("opens the list on a plan, with the menu's button as the opener, until it closes", () => {
    app.state = { meta: { kind: "plan" } } as PlanState;
    planCommands.openByHand(plan);
    expect(planCommands.byHandOpen).toBe(true);
    expect(planCommands.opener).toBe(plan);
    planCommands.closeByHand();
    expect(planCommands.byHandOpen).toBe(false);
  });

  it("nothing opens without a plan or for a rule set", () => {
    app.state = undefined;
    planCommands.openByHand(plan);
    expect(planCommands.byHandOpen).toBe(false);
    app.state = { meta: { kind: "ruleSet" } } as PlanState;
    planCommands.openByHand(plan);
    expect(planCommands.byHandOpen).toBe(false);
  });
});

describe("planCommands.pickRuleSet", () => {
  /** A file input whose clicks are counted. */
  const input = (): HTMLInputElement & { clicks: number } => {
    const element = { clicks: 0, click: () => void element.clicks++ };
    return element as unknown as HTMLInputElement & { clicks: number };
  };

  it("opens the browser's picker inside the call, for rule sets, and keeps the opener", () => {
    const show = vi.fn(() => new Promise<never>(() => undefined));
    vi.stubGlobal("window", { showOpenFilePicker: show });
    planCommands.pickRuleSet(plan);
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0]).toEqual([{ multiple: false, types: [{ description: i18n.t("ruleSet.pickerTypes"), accept: { "application/json": [".json"] } }] }]);
    expect(planCommands.opener).toBe(plan);
    expect(planCommands.updateRulesOpen).toBe(false);
  });

  it("clicks the page's file input inside the call without File System Access, and the dialog's while it is open", () => {
    vi.stubGlobal("window", {});
    const page = input();
    const inDialog = input();
    fileCommands.input = page;
    planCommands.ruleSetDialogInput = inDialog;
    planCommands.pickRuleSet(plan);
    expect([page.clicks, inDialog.clicks]).toEqual([1, 0]);
    planCommands.updateRulesOpen = true;
    planCommands.pickRuleSetAgain();
    expect([page.clicks, inDialog.clicks]).toEqual([1, 1]);
    expect(planCommands.opener).toBe(plan);
  });

  it("the page's file input gives its file to the update, and the next Open opens again", () => {
    vi.stubGlobal("window", {});
    const page = input();
    fileCommands.input = page;
    const picked = vi.spyOn(planCommands, "ruleSetPicked").mockImplementation(() => undefined);
    const opened = vi.spyOn(app, "openFile").mockResolvedValue(undefined);
    const rules = { name: "firma.regeln.json", size: 2, text: () => Promise.resolve("{}") };
    planCommands.pickRuleSet(plan);
    fileCommands.inputPicked(rules);
    expect(picked).toHaveBeenCalledWith(rules);
    expect(opened).not.toHaveBeenCalled();
    fileCommands.inputPicked(rules);
    expect(opened).toHaveBeenCalledTimes(1);
    expect(picked).toHaveBeenCalledTimes(1);
  });

  it("nothing opens without a plan", () => {
    const show = vi.fn(() => new Promise<never>(() => undefined));
    vi.stubGlobal("window", { showOpenFilePicker: show });
    app.state = undefined;
    planCommands.pickRuleSet(plan);
    expect(show).not.toHaveBeenCalled();
  });
});

describe("planCommands.ruleSetPicked", () => {
  const rules = { name: "firma.regeln.json", size: 2, text: () => Promise.resolve("{}") };

  it("while the app is occupied, a pick from the menu opens nothing and the hint line says why", async () => {
    vi.spyOn(app, "occupied", "get").mockReturnValue(true);
    const read = vi.spyOn(app, "ruleSetRead");
    const report = vi.spyOn(app, "report");
    planCommands.ruleSetPicked(rules);
    await vi.waitFor(() => expect(report).toHaveBeenCalledWith({ kind: "ruleSetBusy" }));
    expect(planCommands.updateRulesOpen).toBe(false);
    expect(read).not.toHaveBeenCalled();
  });

  it("while the app is occupied, a pick from inside the dialog keeps it open with the refusal", async () => {
    app.state = { meta: { terms: { country: "DE" } } } as unknown as PlanState;
    vi.spyOn(app, "ruleSetRead").mockResolvedValue({ ok: false, refusal: { code: "notRuleSet" } });
    vi.spyOn(app, "planSetup").mockResolvedValue(undefined);
    planCommands.ruleSetPicked(rules);
    await vi.waitFor(() => expect(planCommands.updateRulesOpen).toBe(true));
    vi.spyOn(app, "occupied", "get").mockReturnValue(true);
    const report = vi.spyOn(app, "report");
    planCommands.ruleSetPicked(rules);
    await vi.waitFor(() => expect(planCommands.updateRules.refusal?.sentence).toBe(i18n.t("updateRules.busy")));
    expect(planCommands.updateRulesOpen).toBe(true);
    expect(report).not.toHaveBeenCalled();
  });
});
