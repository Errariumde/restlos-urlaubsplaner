// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { DEFAULTS, type Settings } from "../../../src/ui/state/settings.svelte.ts";
import { SettingsDialogState } from "../../../src/ui/settings/dialog.svelte.ts";
import { SETTINGS_FILE_BYTES, writeSettings } from "../../../src/ui/settings/file.ts";
import type { MoreCopies } from "../../../src/ui/recovery/copies.ts";

type Storage = "loading" | "ready" | "none";

/** An open dialog; `sent` lists what it changed. */
function setup(start: Storage = "ready", copies: { readonly keys?: readonly string[]; readonly possible?: boolean } = {}) {
  let values: Settings = DEFAULTS;
  let storage = start;
  const sent: unknown[] = [];
  const downloads: string[] = [];
  let refusalFocused = false;
  const frames: (() => void)[] = [];
  let copiesState: "possible" | "newer" | "none" = (copies.possible ?? start === "ready") ? "possible" : "none";
  let time = 0;
  let turnOn = (): Promise<"on" | "newer"> => Promise.resolve("on");
  const ons: object[] = [];
  let keys = new Set(copies.keys);
  let readKeys = (): Promise<ReadonlySet<string>> => Promise.resolve(new Set(keys));
  /** What was asked to be turned off: the copies shown, and the values that go with it. */
  const offs: [readonly string[], object][] = [];
  let turnOff = (): Promise<"off" | "newer" | MoreCopies> => Promise.resolve("off");
  const dialog = new SettingsDialogState({
    values: () => values,
    storage: () => storage,
    set: (name, value) => {
      values = { ...values, [name]: value };
      sent.push([name, value]);
    },
    choose: (language) => sent.push(["choose", language]),
    language: () => values.language ?? "en",
    setAll: (changed) => {
      values = { ...values, ...changed };
      sent.push(["all", changed]);
    },
    download: (text) => downloads.push(text),
    frame: (run) => frames.push(run),
    refusalFocused: () => refusalFocused,
    copies: () => copiesState,
    now: () => time,
    on: (changed) => {
      ons.push(changed);
      return turnOn();
    },
    copyKeys: () => readKeys(),
    off: (shown, changed) => {
      offs.push([[...shown], changed]);
      return turnOff();
    },
    adopt: (changed) => {
      values = { ...values, ...changed };
      sent.push(["adopt", changed]);
    },
  });
  dialog.opened();
  const storageIs = (now: Storage): void => {
    storage = now;
    dialog.storageChanged();
  };
  return {
    dialog,
    sent,
    offs,
    storageIs,
    downloads,
    focusRefusal: (focused: boolean) => (refusalFocused = focused),
    nextFrame: () => frames.splice(0).forEach((run) => run()),
    copiesAre: (now: typeof copiesState) => {
      copiesState = now;
      dialog.storageChanged();
    },
    /** The storage is lost, for the settings and the copies. */
    lose: () => {
      storage = "none";
      copiesState = "none";
      dialog.storageChanged();
    },
    ons,
    onAnswers: (answer: typeof turnOn) => (turnOn = answer),
    onElsewhere: () => (values = { ...values, recovery: true }),
    offSilently: () => (values = { ...values, recovery: false }),
    pass: (milliseconds: number) => (time += milliseconds),
    keysAre: (...now: string[]) => (keys = new Set(now)),
    keysRead: (read: typeof readKeys) => (readKeys = read),
    offAnswers: (answer: typeof turnOff) => (turnOff = answer),
    /** Another tab set the half-day times. */
    halvesElsewhere: (halves: Settings["halves"]) => {
      values = { ...values, halves };
      dialog.halvesChanged();
    },
    /** Another tab turned the copies off. */
    offElsewhere: () => {
      values = { ...values, recovery: false };
      dialog.recoveryWentOff();
    },
  };
}

/** A live line with the settings' `halvesKept` message. */
function filled() {
  const made = setup();
  made.dialog.setTime("morningTo", "13:00");
  made.dialog.leaveTimes();
  expect(made.dialog.live?.kind).toBe("halvesKept");
  return made;
}

describe("a change", () => {
  it("sets the field and empties the live line", () => {
    const { dialog, sent } = filled();
    dialog.change("mode", "dark");
    expect(sent).toEqual([["mode", "dark"]]);
    expect(dialog.live).toBeUndefined();
  });

  it("chooses the language", () => {
    const { dialog, sent } = filled();
    dialog.change("language", "de");
    expect(sent).toEqual([["choose", "de"]]);
    expect(dialog.live).toBeUndefined();
  });

  it("of a time empties the live line too, also an invalid one", () => {
    const { dialog, sent } = filled();
    dialog.setTime("morningTo", "13:30");
    expect(dialog.live).toBeUndefined();
    expect(sent).toEqual([]);
    dialog.setTime("morningTo", "11:00");
    expect(sent).toEqual([["halves", { morning: { from: 480, to: 660 }, afternoon: { from: 750, to: 990 } }]]);
  });

  it("to the default times empties the live line", () => {
    const { dialog, sent } = filled();
    dialog.defaultTimes();
    expect(dialog.live).toBeUndefined();
    expect(dialog.times.errors).toEqual({});
    expect(sent).toEqual([["halves", DEFAULTS.halves]]);
  });
});

describe("half-day times set elsewhere", () => {
  const LATER = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1050 } };

  it("show in the fields", () => {
    const { dialog, halvesElsewhere, sent } = setup();
    halvesElsewhere(LATER);
    expect(dialog.times.fields).toEqual({ morningFrom: "08:00", morningTo: "12:00", afternoonFrom: "12:30", afternoonTo: "17:30" });
    expect(dialog.times.errors).toEqual({});
    expect(sent).toEqual([]);
  });

  it("leave an invalid entry as it is", () => {
    const { dialog, halvesElsewhere } = setup();
    dialog.setTime("morningTo", "");
    halvesElsewhere(LATER);
    expect(dialog.times.fields).toEqual({ morningFrom: "08:00", morningTo: "", afternoonFrom: "12:30", afternoonTo: "16:30" });
  });
});

describe("leaving the half-day times", () => {
  it("says which times apply each time while one is invalid", () => {
    const { dialog } = filled();
    const first = dialog.liveCount;
    dialog.leaveTimes();
    expect(dialog.live).toEqual({ kind: "halvesKept" });
    expect(dialog.liveCount).toBe(first + 1);
  });

  it("says nothing without an error", () => {
    const { dialog } = setup();
    dialog.leaveTimes();
    dialog.setTime("morningTo", "11:00");
    dialog.leaveTimes();
    expect(dialog.live).toBeUndefined();
  });

  it("says nothing while the export's message names the same times", () => {
    const { dialog } = filled();
    dialog.export();
    const count = dialog.liveCount;
    dialog.leaveTimes();
    expect(dialog.live).toEqual({ kind: "exported", kept: true });
    expect(dialog.liveCount).toBe(count);
    dialog.setTime("morningTo", "13:30");
    dialog.leaveTimes();
    expect(dialog.live).toEqual({ kind: "halvesKept" });
  });

  it("says which times apply after an export that named none", () => {
    const { dialog } = setup();
    dialog.export();
    dialog.times.set("morningTo", "13:00");
    dialog.leaveTimes();
    expect(dialog.live).toEqual({ kind: "halvesKept" });
  });
});

describe("the storage", () => {
  it("lost while open is said once", () => {
    const { dialog, storageIs } = setup();
    storageIs("ready");
    expect(dialog.live).toBeUndefined();
    storageIs("none");
    expect(dialog.live).toEqual({ kind: "noStorage" });
    dialog.change("weeks", false);
    storageIs("none");
    expect(dialog.live).toBeUndefined();
  });

  it("of the settings alone is said, and then that of the copies too, each once", () => {
    const { dialog, storageIs, copiesAre } = setup();
    storageIs("none");
    expect(dialog.live).toEqual({ kind: "noStorage" });
    dialog.change("weeks", false);
    copiesAre("none");
    expect(dialog.live).toEqual({ kind: "noStorage" });
    dialog.change("weeks", true);
    copiesAre("possible");
    expect(dialog.live).toBeUndefined();
  });

  it("with a switch of a newer app found while open is said once", () => {
    const { dialog, copiesAre } = setup();
    copiesAre("newer");
    expect(dialog.live).toEqual({ kind: "recoveryNewer" });
    dialog.change("weeks", false);
    copiesAre("newer");
    expect(dialog.live).toBeUndefined();
    dialog.opened();
    copiesAre("newer");
    expect(dialog.live).toBeUndefined();
  });

  it("missing at the opening isn't said", () => {
    const { dialog, storageIs } = setup("none");
    storageIs("none");
    expect(dialog.live).toBeUndefined();
  });
});

it("an opening starts afresh", () => {
  const { dialog, storageIs } = filled();
  storageIs("none");
  dialog.opened();
  expect(dialog.live).toBeUndefined();
  expect(dialog.times.errors).toEqual({});
  expect(dialog.times.fields.morningTo).toBe("12:00");
  storageIs("none");
  expect(dialog.live).toBeUndefined();
});

const picked = (text: string, name = "my.json", size = text.length) => ({ name, size, text: () => Promise.resolve(text) });
const settingsFile = (settings: unknown): string => JSON.stringify({ schema: "restlos/1", kind: "settings", settings });

/** A file whose read answers when `answer` is called. */
function slow(name: string) {
  let answer!: (text: string) => void;
  const text = new Promise<string>((resolve) => (answer = resolve));
  return { file: { name, size: 10, text: () => text }, answer };
}

describe("the export", () => {
  it("downloads the values that apply, the language as the one that shows", () => {
    const { dialog, downloads } = setup();
    dialog.change("mode", "dark");
    dialog.export();
    expect(downloads).toEqual([writeSettings({ ...DEFAULTS, mode: "dark" }, "en", true)]);
    expect(dialog.live).toEqual({ kind: "exported", kept: false });
  });

  it.each(["loading", "ready", "none"] as const)("has the recovery copies' switch only while copies are possible, with the storage %s", (storage) => {
    for (const possible of [false, true]) {
      const { dialog, downloads } = setup(storage, { possible });
      dialog.export();
      expect(downloads).toEqual([writeSettings(DEFAULTS, "en", possible)]);
    }
  });

  it("with an invalid time says that the times that apply are kept, each time", () => {
    const { dialog, downloads } = setup();
    dialog.setTime("morningTo", "13:00");
    dialog.export();
    dialog.export();
    expect(downloads).toEqual([writeSettings(DEFAULTS, "en", true), writeSettings(DEFAULTS, "en", true)]);
    expect(dialog.live).toEqual({ kind: "exported", kept: true });
    expect(dialog.liveCount).toBe(2);
    expect(dialog.times.fields.morningTo).toBe("13:00");
  });
});

describe("a refused file", () => {
  it.each([
    ["plan", picked('{"schema":"restlos/2","kind":"plan"}')],
    ["newer", picked('{"schema":"restlos/2","kind":"settings"}')],
    ["other", picked("no JSON")],
    ["unreadable", { name: "gone.json", size: 10, text: () => Promise.reject(new Error("gone")) }],
    ["tooLarge", picked(" ".repeat(SETTINGS_FILE_BYTES + 1))],
  ] as const)("%s: shows the reason, takes the focus and empties the live line", async (reason, file) => {
    const { dialog } = filled();
    await dialog.pick(file);
    expect(dialog.refusal).toBe(reason);
    expect(dialog.focus).toBe("refusal");
    expect(dialog.live).toBeUndefined();
    expect(dialog.page).toBe("settings");
    expect(dialog.picking).toBe(false);
  });

  it("too large by its size isn't read", async () => {
    const { dialog } = setup();
    let reads = 0;
    const file = (size: number) => ({
      name: "large.json",
      size,
      text: () => {
        reads += 1;
        return Promise.resolve(settingsFile({}));
      },
    });
    await dialog.pick(file(SETTINGS_FILE_BYTES + 4));
    expect(dialog.refusal).toBe("tooLarge");
    expect(reads).toBe(0);
    // The limit and a byte-order mark.
    await dialog.pick(file(SETTINGS_FILE_BYTES + 3));
    expect(dialog.refusal).toBeUndefined();
    expect(reads).toBe(1);
  });

  it("twice with the same reason counts again", async () => {
    const { dialog } = setup();
    await dialog.pick(picked("no JSON"));
    const first = dialog.refusalCount;
    await dialog.pick(picked("no JSON"));
    expect(dialog.refusalCount).toBe(first + 1);
  });

  it("goes at the press of Import and of Export, at a message of the live line and at an opening", async () => {
    const { dialog } = setup();
    const ends: (() => void)[] = [
      () => dialog.pressImport(),
      () => dialog.export(),
      () => {
        dialog.focus = undefined;
        dialog.setTime("morningTo", "13:00");
        dialog.leaveTimes();
      },
      () => dialog.opened(),
    ];
    for (const end of ends) {
      await dialog.pick(picked("no JSON"));
      expect(dialog.refusal).toBe("other");
      end();
      expect(dialog.refusal).toBeUndefined();
    }
  });

  it.each([true, false])("that goes asks for the focus on Import only while it has it: %s", async (focused) => {
    const { dialog, storageIs, focusRefusal } = setup();
    const ends: (() => void)[] = [
      () => dialog.pressImport(),
      () => dialog.export(),
      () => {
        dialog.setTime("morningTo", "13:00");
        dialog.leaveTimes();
      },
      () => storageIs("none"),
    ];
    for (const end of ends) {
      focusRefusal(false);
      await dialog.pick(picked("no JSON"));
      dialog.focus = undefined;
      focusRefusal(focused);
      end();
      expect(dialog.refusal).toBeUndefined();
      expect(dialog.focus).toBe(focused ? "import" : undefined);
    }
  });

  it("isn't emptied by the fields it takes the focus from", async () => {
    const { dialog } = setup();
    dialog.setTime("morningTo", "13:00");
    await dialog.pick(picked("no JSON"));
    dialog.leaveTimes();
    expect(dialog.refusal).toBe("other");
    expect(dialog.live).toBeUndefined();
  });
});

describe("a picked file", () => {
  it("shows the import page with its heading focused", async () => {
    const { dialog } = filled();
    const reading = dialog.pick(picked(settingsFile({ mode: "dark", view: 1, later: 1 }), "a.json"));
    expect(dialog.picking).toBe(true);
    expect(dialog.live).toBeUndefined();
    await reading;
    expect(dialog.picking).toBe(false);
    expect(dialog.page).toBe("import");
    expect(dialog.focus).toBe("heading");
    expect(dialog.imported).toEqual({ file: "a.json", content: { values: { mode: "dark" }, unknown: ["later"], invalid: ["view"] }, canApply: true });
    // The fields that leave with their page say nothing.
    dialog.leaveTimes();
    expect(dialog.live).toBeUndefined();
  });

  it("that changes nothing can't be applied, also after another change", async () => {
    const { dialog } = setup();
    await dialog.pick(picked(settingsFile({ language: "en", mode: "auto" })));
    expect(dialog.imported?.canApply).toBe(false);
    dialog.change("mode", "dark");
    expect(dialog.imported?.canApply).toBe(false);
  });

  it("that can be applied stays so when the values become the file's", async () => {
    const { dialog } = setup();
    await dialog.pick(picked(settingsFile({ mode: "dark" })));
    dialog.change("mode", "dark");
    expect(dialog.imported?.canApply).toBe(true);
  });

  it.each(["closed", "opened"] as const)("that answers once the dialog was %s changes nothing", async (end) => {
    for (const text of [settingsFile({ mode: "dark" }), "no JSON"]) {
      const { dialog } = setup();
      const { file, answer } = slow("late.json");
      const reading = dialog.pick(file);
      dialog[end]();
      expect(dialog.picking).toBe(false);
      answer(text);
      await reading;
      expect(dialog.page).toBe("settings");
      expect(dialog.imported).toBeUndefined();
      expect(dialog.refusal).toBeUndefined();
      expect(dialog.focus).toBeUndefined();
    }
  });

  it("that answers after a second pick changes nothing", async () => {
    const { dialog } = setup();
    const first = slow("first.json");
    const second = slow("second.json");
    const readings = [dialog.pick(first.file), dialog.pick(second.file)];
    first.answer("no JSON");
    await readings[0];
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.picking).toBe(true);
    second.answer(settingsFile({ mode: "dark" }));
    await readings[1];
    expect(dialog.imported?.file).toBe("second.json");
    expect(dialog.picking).toBe(false);
  });
});

describe("back", () => {
  it("shows the settings, focuses Import and keeps the typed times", async () => {
    const { dialog, sent } = setup();
    dialog.setTime("morningTo", "13:00");
    await dialog.pick(picked(settingsFile({ mode: "dark" })));
    dialog.back();
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("import");
    expect(dialog.imported).toBeUndefined();
    expect(dialog.times.fields.morningTo).toBe("13:00");
    expect(sent).toEqual([]);
  });
});

describe("apply", () => {
  const HALVES = { morning: { from: "07:00", to: "11:00" }, afternoon: { from: "11:30", to: "15:30" } };

  it("sets every valid field at once, also those without a row", async () => {
    const { dialog, sent, nextFrame } = setup();
    dialog.setTime("morningTo", "13:00");
    // "x-1" stands for a colour scheme of a later version: invalid here, so the device keeps its own.
    await dialog.pick(picked(settingsFile({ language: "de", mode: "dark", scheme: "x-1", view: "tiles", weeks: "no", later: 1, halves: HALVES })));
    expect(dialog.imported?.content.invalid).toEqual(["scheme", "weeks"]);
    void dialog.apply();
    const halves = { morning: { from: 420, to: 660 }, afternoon: { from: 690, to: 930 } };
    expect(sent).toEqual([["all", { language: "de", mode: "dark", view: "tiles", halves }]]);
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("title");
    expect(dialog.imported).toBeUndefined();
    expect(dialog.times.fields).toEqual({ morningFrom: "07:00", morningTo: "11:00", afternoonFrom: "11:30", afternoonTo: "15:30" });
    expect(dialog.times.errors).toEqual({});
    expect(dialog.live).toBeUndefined();
    nextFrame();
    expect(dialog.live).toEqual({ kind: "imported", deleted: false });
    // A second click on the button that has gone.
    void dialog.apply();
    expect(sent).toHaveLength(1);
  });

  it("of a file without half-day times shows those that apply", async () => {
    const { dialog } = setup();
    dialog.setTime("morningTo", "13:00");
    await dialog.pick(picked(settingsFile({ mode: "dark" })));
    void dialog.apply();
    expect(dialog.times.fields.morningTo).toBe("12:00");
  });

  it.each(["closed", "opened"] as const)("says nothing once the dialog was %s", async (end) => {
    const { dialog, nextFrame } = setup();
    await dialog.pick(picked(settingsFile({ mode: "dark" })));
    void dialog.apply();
    dialog[end]();
    nextFrame();
    expect(dialog.live).toBeUndefined();
  });

  it("leaves a loss of the storage in the live line", async () => {
    const { dialog, nextFrame, storageIs } = setup();
    await dialog.pick(picked(settingsFile({ mode: "dark" })));
    void dialog.apply();
    storageIs("none");
    nextFrame();
    expect(dialog.live).toEqual({ kind: "noStorage" });
  });
});

it("an opening shows the settings, also after an import page", async () => {
  const { dialog } = setup();
  await dialog.pick(picked(settingsFile({ mode: "dark" })));
  dialog.opened();
  expect(dialog.page).toBe("settings");
  expect(dialog.imported).toBeUndefined();
  expect(dialog.focus).toBeUndefined();
});

/** A promise and the functions that end it. */
function later<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const more = (added: readonly string[], keys: readonly string[]): MoreCopies => ({ more: new Set(added), keys: new Set(keys) });

describe("the recovery copies' switch", () => {
  it("goes on: the transaction first, then the value", async () => {
    const { dialog, sent, ons, offs, onAnswers } = filled();
    const on = later<"on">();
    onAnswers(() => on.promise);
    const done = Promise.all([dialog.setRecovery(true), dialog.setRecovery(true)]);
    expect(ons).toEqual([{}]);
    expect(sent).toEqual([]);
    on.resolve("on");
    await done;
    expect(sent).toEqual([["adopt", { recovery: true }]]);
    expect(offs).toEqual([]);
    expect(dialog.live).toBeUndefined();
    expect(dialog.focus).toBeUndefined();
  });

  it("that can't go on says so and stays off", async () => {
    const { dialog, sent, onAnswers, offSilently, focusRefusal } = setup();
    offSilently();
    onAnswers(() => Promise.reject(new Error("full")));
    await dialog.setRecovery(true);
    expect(dialog.refusal).toBe("recoveryOn");
    expect(dialog.focus).toBe("refusal");
    expect(sent).toEqual([]);
    focusRefusal(true);
    onAnswers(() => Promise.resolve("on"));
    const again = dialog.setRecovery(true);
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.focus).toBe("recovery");
    await again;
    expect(sent).toEqual([["adopt", { recovery: true }]]);
  });

  it("that can't go on says nothing once another tab turned it on, or the dialog was closed", async () => {
    for (const end of ["on", "closed"] as const) {
      const { dialog, onAnswers, offSilently, onElsewhere } = setup();
      offSilently();
      const on = later<"on">();
      onAnswers(() => on.promise);
      const done = dialog.setRecovery(true);
      if (end === "on") onElsewhere();
      else dialog.closed();
      on.reject(new Error("full"));
      await done;
      expect(dialog.refusal).toBeUndefined();
    }
  });

  it("of a newer app is neither turned on nor off", async () => {
    const { dialog, sent, onAnswers, offAnswers } = setup();
    onAnswers(() => Promise.resolve("newer"));
    await dialog.setRecovery(true);
    offAnswers(() => Promise.resolve("newer"));
    await dialog.setRecovery(false);
    expect(sent).toEqual([["adopt", {}]]);
    expect(dialog.refusal).toBeUndefined();
  });

  it.each(["the count", "the transaction"])("that fails at %s says nothing once another tab turned it off", async (what) => {
    const { dialog, keysRead, offAnswers, offElsewhere } = setup();
    const answer = later<never>();
    if (what === "the count") keysRead(() => answer.promise);
    else offAnswers(() => answer.promise);
    const done = dialog.setRecovery(false);
    await Promise.resolve();
    offElsewhere();
    answer.reject(new Error("gone"));
    await done;
    expect(dialog.refusal).toBeUndefined();
  });

  it("goes off at once without copies: the transaction first, then the value", async () => {
    const { dialog, sent, offs, offAnswers, nextFrame } = filled();
    const off = later<"off">();
    offAnswers(() => off.promise);
    const done = dialog.setRecovery(false);
    expect(dialog.live).toBeUndefined();
    await Promise.resolve();
    await Promise.resolve();
    expect(offs).toEqual([[[], {}]]);
    expect(sent).toEqual([]);
    off.resolve("off");
    await done;
    nextFrame();
    expect(sent).toEqual([["adopt", { recovery: false }]]);
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBeUndefined();
    expect(dialog.live).toBeUndefined();
  });

  it("pressed twice goes off once", async () => {
    const { dialog, offs } = setup();
    await Promise.all([dialog.setRecovery(false), dialog.setRecovery(false)]);
    expect(offs).toHaveLength(1);
  });

  it("asks first with copies, the focus on Cancel", async () => {
    const { dialog, sent, offs } = setup("ready", { keys: ["a", "b"] });
    await dialog.setRecovery(false);
    expect(dialog.page).toBe("recoveryOff");
    expect(dialog.shown).toEqual(new Set(["a", "b"]));
    expect(dialog.focus).toBe("cancel");
    expect(dialog.live).toBeUndefined();
    expect(offs).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("asks first when a copy came after the count", async () => {
    const { dialog, sent, offAnswers } = setup();
    offAnswers(() => Promise.resolve(more(["a"], ["a"])));
    await dialog.setRecovery(false);
    expect(dialog.page).toBe("recoveryOff");
    expect(dialog.shown).toEqual(new Set(["a"]));
    expect(dialog.focus).toBe("cancel");
    expect(dialog.live).toBeUndefined();
    expect(sent).toEqual([]);
  });

  it.each(["the count", "the transaction"])("that fails at %s says so and stays on", async (what) => {
    const { dialog, sent, keysRead, offAnswers, focusRefusal } = filled();
    if (what === "the count") keysRead(() => Promise.reject(new Error("gone")));
    else offAnswers(() => Promise.reject(new Error("full")));
    await dialog.setRecovery(false);
    expect(dialog.refusal).toBe("recoveryOff");
    expect(dialog.focus).toBe("refusal");
    expect(dialog.page).toBe("settings");
    expect(dialog.live).toBeUndefined();
    expect(sent).toEqual([]);
    // The next press has a new try; the alert gives the focus back to the box.
    dialog.focus = undefined;
    focusRefusal(true);
    keysRead(() => Promise.resolve(new Set()));
    offAnswers(() => Promise.resolve("off"));
    const again = dialog.setRecovery(false);
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.focus).toBe("recovery");
    await again;
    expect(sent).toEqual([["adopt", { recovery: false }]]);
  });

  it.each(["closed", "opened"] as const)("whose count answers once the dialog was %s changes nothing", async (end) => {
    for (const answer of [[], ["a"], undefined]) {
      const { dialog, sent, offs, keysRead } = setup();
      const keys = later<ReadonlySet<string>>();
      keysRead(() => keys.promise);
      const done = dialog.setRecovery(false);
      dialog[end]();
      if (answer === undefined) keys.reject(new Error("gone"));
      else keys.resolve(new Set(answer));
      await done;
      expect(dialog.page).toBe("settings");
      expect(dialog.refusal).toBeUndefined();
      expect(dialog.focus).toBeUndefined();
      expect(offs).toEqual([]);
      expect(sent).toEqual([]);
    }
  });

  it("works after a count that answered too late", async () => {
    const { dialog, keysRead } = setup();
    keysRead(() => new Promise(() => undefined));
    void dialog.setRecovery(false);
    dialog.opened();
    keysRead(() => Promise.resolve(new Set(["a"])));
    await dialog.setRecovery(false);
    expect(dialog.page).toBe("recoveryOff");
  });
});

describe("the confirmation page", () => {
  async function asking(...keys: string[]) {
    const made = setup("ready", { keys });
    await made.dialog.setRecovery(false);
    made.dialog.focus = undefined;
    return made;
  }

  it("goes back with Cancel: the focus on the box, nothing changed", async () => {
    const { dialog, sent, offs } = await asking("a");
    dialog.back();
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("recovery");
    expect(dialog.shown.size).toBe(0);
    expect(dialog.live).toBeUndefined();
    expect(offs).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("keeps the typed times", async () => {
    const { dialog } = setup("ready", { keys: ["a"] });
    dialog.setTime("morningTo", "13:00");
    await dialog.setRecovery(false);
    dialog.leaveTimes();
    expect(dialog.live).toBeUndefined();
    dialog.back();
    expect(dialog.times.fields.morningTo).toBe("13:00");
  });

  it("confirmed deletes what was shown: the focus on the box, a frame later the live line", async () => {
    const { dialog, sent, offs, nextFrame } = await asking("a", "b");
    const done = dialog.confirm();
    expect(dialog.busy).toBe(true);
    await done;
    expect(dialog.busy).toBe(false);
    expect(offs).toEqual([[["a", "b"], {}]]);
    expect(sent).toEqual([["adopt", { recovery: false }]]);
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("recovery");
    expect(dialog.live).toBeUndefined();
    nextFrame();
    expect(dialog.live).toEqual({ kind: "recoveryOff" });
  });

  it("is confirmed once, and can't be left while the transaction runs", async () => {
    const { dialog, offs, offAnswers } = await asking("a");
    const off = later<"off">();
    offAnswers(() => off.promise);
    const both = [dialog.confirm(), dialog.confirm()];
    dialog.back();
    expect(dialog.page).toBe("recoveryOff");
    off.resolve("off");
    await Promise.all(both);
    expect(offs).toHaveLength(1);
    expect(dialog.page).toBe("settings");
  });

  it("with more copies by then shows them, says so and leaves the focus", async () => {
    const { dialog, sent, offs, offAnswers, pass } = await asking("a");
    offAnswers(() => Promise.resolve(more(["b", "c"], ["a", "b", "c"])));
    await dialog.confirm();
    expect(dialog.page).toBe("recoveryOff");
    expect(dialog.shown).toEqual(new Set(["a", "b", "c"]));
    expect(dialog.live).toEqual({ kind: "moreCopies", count: 2 });
    expect(dialog.focus).toBeUndefined();
    expect(sent).toEqual([]);
    offAnswers(() => Promise.resolve("off"));
    pass(999);
    await dialog.confirm();
    expect(offs).toHaveLength(1);
    pass(1);
    await dialog.confirm();
    expect(offs.at(-1)).toEqual([["a", "b", "c"], {}]);
    expect(dialog.page).toBe("settings");
  });

  it.each(["before", "after"])("after more copies, a key held since %s it confirms nothing until it is released", async (since) => {
    const { dialog, offs, offAnswers, pass } = await asking("a");
    offAnswers(() => Promise.resolve(more(["b"], ["a", "b"])));
    if (since === "before") dialog.keyDown(false);
    await dialog.confirm();
    pass(500);
    if (since === "after") dialog.keyDown(false);
    for (let turn = 0; turn < 4; turn++) {
      pass(500);
      dialog.keyDown(true);
      await dialog.confirm();
    }
    expect(offs).toHaveLength(1);
    dialog.keyUp();
    offAnswers(() => Promise.resolve("off"));
    dialog.keyDown(false);
    await dialog.confirm();
    expect(offs).toHaveLength(2);
  });

  it("of a newer app's switch by then shows the controls, which say so", async () => {
    const { dialog, sent, offAnswers, nextFrame } = await asking("a");
    offAnswers(() => Promise.resolve("newer"));
    await dialog.confirm();
    expect(sent).toEqual([["adopt", {}]]);
    expect(dialog.page).toBe("settings");
    nextFrame();
    expect(dialog.live).toEqual({ kind: "recoveryNewer" });
  });

  it("that fails says so and takes the focus, and can be tried again", async () => {
    const { dialog, sent, offAnswers, focusRefusal } = await asking("a");
    offAnswers(() => Promise.reject(new Error("full")));
    await dialog.confirm();
    expect(dialog.page).toBe("recoveryOff");
    expect(dialog.refusal).toBe("recoveryOff");
    expect(dialog.focus).toBe("refusal");
    expect(dialog.busy).toBe(false);
    expect(sent).toEqual([]);
    dialog.focus = undefined;
    focusRefusal(true);
    offAnswers(() => Promise.resolve("off"));
    const again = dialog.confirm();
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.focus).toBe("confirm");
    await again;
    expect(dialog.focus).toBe("recovery");
  });

  it.each(["closed", "opened"] as const)("whose transaction ends once the dialog was %s only follows it", async (end) => {
    for (const answer of ["off", "more", "failed"] as const) {
      const { dialog, sent, offAnswers, nextFrame } = await asking("a");
      const off = later<"off" | MoreCopies>();
      offAnswers(() => off.promise);
      const done = dialog.confirm();
      dialog[end]();
      expect(dialog.busy).toBe(false);
      if (answer === "failed") off.reject(new Error("full"));
      else off.resolve(answer === "off" ? "off" : more(["b"], ["a", "b"]));
      await done;
      nextFrame();
      expect(sent).toEqual(answer === "off" ? [["adopt", { recovery: false }]] : []);
      expect(dialog.live).toBeUndefined();
      expect(dialog.refusal).toBeUndefined();
      expect(dialog.focus).toBeUndefined();
    }
  });

  it("goes back when another tab turns the copies off", async () => {
    const { dialog, offElsewhere, nextFrame } = await asking("a");
    offElsewhere();
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("recovery");
    nextFrame();
    expect(dialog.live).toBeUndefined();
  });

  it.each(["none", "newer"] as const)("goes back when copies stop being possible: %s; a frame later the live line", async (now) => {
    const { dialog, storageIs, copiesAre, nextFrame, offs } = await asking("a");
    copiesAre(now);
    if (now === "none") storageIs("none");
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("recovery");
    expect(dialog.shown.size).toBe(0);
    nextFrame();
    expect(dialog.live).toEqual({ kind: now === "none" ? "noStorage" : "recoveryNewer" });
    await dialog.confirm();
    expect(offs).toEqual([]);
    expect(dialog.refusal).toBeUndefined();
  });

  it("goes back when the storage was lost while the transaction ran, with no alert about the copies", async () => {
    for (const told of ["during", "after"]) {
      const { dialog, offAnswers, lose, nextFrame } = await asking("a");
      const off = later<MoreCopies>();
      offAnswers(() => off.promise);
      const done = dialog.confirm();
      if (told === "during") {
        lose();
        expect(dialog.page).toBe("recoveryOff");
      }
      off.reject(new Error("closed"));
      await done;
      if (told === "after") lose();
      expect(dialog.page).toBe("settings");
      expect(dialog.refusal).toBeUndefined();
      expect(dialog.focus).toBe("recovery");
      nextFrame();
      expect(dialog.live).toEqual({ kind: "noStorage" });
    }
  });

  it.each(["read", "failed"])("isn't asked when the storage was lost while the copies were counted: %s", async (how) => {
    const { dialog, keysRead, lose } = setup("ready", { keys: ["a"] });
    const keys = later<ReadonlySet<string>>();
    keysRead(() => keys.promise);
    const done = dialog.setRecovery(false);
    lose();
    if (how === "read") keys.resolve(new Set(["a"]));
    else keys.reject(new Error("closed"));
    await done;
    expect(dialog.page).toBe("settings");
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.live).toEqual({ kind: "noStorage" });
  });

  it.each(["more", "failed"] as const)("goes back when another tab turned them off while the transaction ran: %s", async (answer) => {
    const { dialog, offAnswers, offElsewhere } = await asking("a");
    const off = later<MoreCopies>();
    offAnswers(() => off.promise);
    const done = dialog.confirm();
    offElsewhere();
    expect(dialog.page).toBe("recoveryOff");
    if (answer === "failed") off.reject(new Error("full"));
    else off.resolve(more(["b"], ["b"]));
    await done;
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("recovery");
  });

  it("leaves the settings page alone when another tab turns them off there", () => {
    const { dialog, offElsewhere } = filled();
    offElsewhere();
    expect(dialog.focus).toBeUndefined();
    expect(dialog.live).toEqual({ kind: "halvesKept" });
  });
});

describe("an import that turns the copies off", () => {
  const OFF = { recovery: false, mode: "dark" };

  async function importing(settings: object, copies: { keys?: readonly string[]; possible?: boolean }) {
    const made = setup("ready", copies);
    await made.dialog.pick(picked(settingsFile(settings)));
    return made;
  }

  it("shows how many copies go, and deletes them with all its values", async () => {
    const { dialog, sent, offs, nextFrame } = await importing(OFF, { keys: ["a", "b"] });
    expect(dialog.page).toBe("import");
    expect(dialog.focus).toBe("heading");
    expect(dialog.shown).toEqual(new Set(["a", "b"]));
    const done = dialog.apply();
    expect(dialog.busy).toBe(true);
    expect(sent).toEqual([]);
    await done;
    expect(offs).toEqual([[["a", "b"], OFF]]);
    expect(sent).toEqual([["adopt", OFF]]);
    expect(dialog.page).toBe("settings");
    expect(dialog.focus).toBe("title");
    nextFrame();
    expect(dialog.live).toEqual({ kind: "imported", deleted: true });
  });

  it("without copies is a plain import, through the same transaction", async () => {
    const { dialog, sent, offs, nextFrame } = await importing(OFF, {});
    expect(dialog.shown.size).toBe(0);
    await dialog.apply();
    expect(offs).toEqual([[[], OFF]]);
    expect(sent).toEqual([["adopt", OFF]]);
    nextFrame();
    expect(dialog.live).toEqual({ kind: "imported", deleted: false });
  });

  it.each([
    ["says nothing of them", { mode: "dark" }, true],
    ["turns them off where none are possible", OFF, false],
    ["turns them on where none are possible", { recovery: true, mode: "dark" }, false],
  ])("but %s changes only the other settings", async (_, settings, possible) => {
    const { dialog, sent, offs } = await importing(settings, { keys: ["a"], possible });
    expect(dialog.shown.size).toBe(0);
    await dialog.apply();
    expect(offs).toEqual([]);
    expect(sent).toEqual([["all", { mode: "dark" }]]);
    expect(dialog.importValues).toEqual({});
  });

  it("that could turn them off only where none are possible changes nothing", async () => {
    const { dialog } = await importing({ recovery: false }, { possible: false });
    expect(dialog.imported?.canApply).toBe(false);
    expect(dialog.importValues).toEqual({});
  });

  it.each(["none", "newer"] as const)("that warned changes nothing once copies are no longer possible: %s", async (state) => {
    const { dialog, sent, offs, copiesAre, nextFrame } = await importing(OFF, { keys: ["a"] });
    copiesAre(state);
    await dialog.apply();
    nextFrame();
    expect(dialog.page).toBe("import");
    expect(dialog.refusal).toBe("import");
    expect(dialog.focus).toBe("refusal");
    expect(dialog.importValues).toEqual(OFF);
    expect(offs).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("that didn't warn goes on with the other values then", async () => {
    const { dialog, sent, offs, copiesAre } = await importing(OFF, {});
    copiesAre("none");
    expect(dialog.importValues).toEqual({ mode: "dark" });
    await dialog.apply();
    expect(offs).toEqual([]);
    expect(sent).toEqual([["all", { mode: "dark" }]]);
  });

  it("that turns them on is stored in one transaction, then applies", async () => {
    const ON = { mode: "dark", recovery: true };
    const { dialog, sent, ons, nextFrame } = await importing(ON, {});
    await dialog.apply();
    expect(ons).toEqual([ON]);
    expect(sent).toEqual([["adopt", ON]]);
    nextFrame();
    expect(dialog.live).toEqual({ kind: "imported", deleted: false });
  });

  it("that turns them on and fails changes nothing and says so", async () => {
    const { dialog, sent, onAnswers } = await importing({ mode: "dark", recovery: true }, {});
    onAnswers(() => Promise.reject(new Error("full")));
    await dialog.apply();
    expect(dialog.page).toBe("import");
    expect(dialog.refusal).toBe("import");
    expect(sent).toEqual([]);
  });

  it.each([true, false])("leaves a newer app's switch, recovery %s", async (recovery) => {
    const { dialog, sent, onAnswers, offAnswers, nextFrame } = await importing({ mode: "dark", recovery }, {});
    onAnswers(() => Promise.resolve("newer"));
    offAnswers(() => Promise.resolve("newer"));
    await dialog.apply();
    expect(sent).toEqual([["adopt", { mode: "dark" }]]);
    nextFrame();
    expect(dialog.live).toEqual({ kind: "recoveryNewer" });
  });

  it("warns of no copies where it can't be applied", async () => {
    const { dialog } = await importing({ recovery: false }, { keys: ["a"] });
    expect(dialog.imported?.canApply).toBe(true);
    const { dialog: off, offElsewhere } = setup("ready", { keys: ["a"] });
    offElsewhere();
    await off.pick(picked(settingsFile({ recovery: false })));
    expect(off.imported?.canApply).toBe(false);
    expect(off.shown.size).toBe(0);
  });

  it("with more copies by then changes nothing, shows them and leaves the focus", async () => {
    const { dialog, sent, offs, offAnswers, pass } = await importing(OFF, {});
    dialog.focus = undefined;
    offAnswers(() => Promise.resolve(more(["a"], ["a"])));
    await dialog.apply();
    expect(dialog.page).toBe("import");
    expect(dialog.shown).toEqual(new Set(["a"]));
    expect(dialog.live).toEqual({ kind: "moreCopies", count: 1 });
    expect(dialog.focus).toBeUndefined();
    expect(dialog.busy).toBe(false);
    expect(sent).toEqual([]);
    offAnswers(() => Promise.resolve("off"));
    pass(999);
    await dialog.apply();
    expect(offs).toHaveLength(1);
    pass(1);
    await dialog.apply();
    expect(offs.at(-1)).toEqual([["a"], OFF]);
    expect(dialog.page).toBe("settings");
  });

  it("that fails changes nothing, says so and takes the focus", async () => {
    const { dialog, sent, offAnswers, focusRefusal } = await importing(OFF, { keys: ["a"] });
    offAnswers(() => Promise.reject(new Error("full")));
    await dialog.apply();
    expect(dialog.page).toBe("import");
    expect(dialog.refusal).toBe("import");
    expect(dialog.focus).toBe("refusal");
    expect(sent).toEqual([]);
    dialog.focus = undefined;
    focusRefusal(true);
    void dialog.apply();
    expect(dialog.refusal).toBeUndefined();
    expect(dialog.focus).toBe("apply");
  });

  it("whose count fails shows the page all the same", async () => {
    const { dialog, keysRead } = setup();
    keysRead(() => Promise.reject(new Error("gone")));
    await dialog.pick(picked(settingsFile(OFF)));
    expect(dialog.page).toBe("import");
    expect(dialog.shown.size).toBe(0);
  });

  it("reads the count before the page shows, and only while nothing came after it", async () => {
    const { dialog, keysRead } = setup();
    const keys = later<ReadonlySet<string>>();
    keysRead(() => keys.promise);
    const reading = dialog.pick(picked(settingsFile(OFF)));
    for (let turn = 0; turn < 5; turn++) await Promise.resolve();
    expect(dialog.page).toBe("settings");
    expect(dialog.picking).toBe(true);
    dialog.closed();
    keys.resolve(new Set(["a"]));
    await reading;
    expect(dialog.page).toBe("settings");
    expect(dialog.shown.size).toBe(0);
  });

  it("is applied once, and can't be left while the transaction runs", async () => {
    const { dialog, offs, offAnswers } = await importing(OFF, { keys: ["a"] });
    const off = later<"off">();
    offAnswers(() => off.promise);
    const both = [dialog.apply(), dialog.apply()];
    dialog.back();
    expect(dialog.page).toBe("import");
    off.resolve("off");
    await Promise.all(both);
    expect(offs).toHaveLength(1);
  });

  it.each(["closed", "opened"] as const)("whose transaction ends once the dialog was %s only follows it", async (end) => {
    const { dialog, sent, offAnswers, nextFrame } = await importing(OFF, { keys: ["a"] });
    const off = later<"off">();
    offAnswers(() => off.promise);
    const done = dialog.apply();
    dialog[end]();
    dialog.focus = undefined;
    off.resolve("off");
    await done;
    nextFrame();
    expect(sent).toEqual([["adopt", OFF]]);
    expect(dialog.focus).toBeUndefined();
    expect(dialog.live).toBeUndefined();
  });

  it("no longer warns once another tab turned them off", async () => {
    const { dialog, offElsewhere } = await importing(OFF, { keys: ["a"] });
    offElsewhere();
    expect(dialog.page).toBe("import");
    expect(dialog.shown.size).toBe(0);
  });
});
