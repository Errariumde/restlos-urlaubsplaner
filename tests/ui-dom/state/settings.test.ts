// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { DEFAULTS, SettingsState, validField, type Settings, type SettingsChannel } from "../../../src/ui/state/settings.svelte.ts";
import { unwrap, wrap } from "../../../src/ui/storage/records.ts";
import type { Store } from "../../../src/ui/storage/store.ts";
import { FakeStore } from "../../ui/storage/fake-store.ts";

const halves = { morning: { from: 420, to: 660 }, afternoon: { from: 660, to: 900 } };
/** A value other than the default for each field. */
const CHOSEN: Settings = { language: "de", mode: "dark", scheme: "contrast", view: "columns", weeks: false, align: true, shortcuts: false, recovery: false, halves };
const NAMES = Object.keys(CHOSEN) as (keyof Settings)[];

/** Lets everything that waits on nothing but promises and zero timers run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};
const never = new Promise<void>(() => undefined);

/** A store that holds these settings. */
function storeOf(values: Partial<Record<keyof Settings, unknown>> = {}): FakeStore {
  const store = new FakeStore();
  for (const [name, value] of Object.entries(values)) store.records.settings.set(name, wrap(value));
  return store;
}

/** A channel that delivers to the other end only, and keeps what was posted on it. */
class FakeChannel implements SettingsChannel {
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  other: FakeChannel | undefined;
  readonly posted: unknown[] = [];
  postMessage(message: unknown): void {
    this.posted.push(message);
    this.other?.onmessage?.({ data: structuredClone(message) });
  }
}

function connect(a: SettingsState, b: SettingsState): { a: FakeChannel; b: FakeChannel } {
  const ends = { a: new FakeChannel(), b: new FakeChannel() };
  ends.a.other = ends.b;
  ends.b.other = ends.a;
  a.channel = ends.a;
  b.channel = ends.b;
  return ends;
}

async function loaded(store: Store): Promise<SettingsState> {
  const state = new SettingsState();
  await state.load(Promise.resolve(store), never);
  return state;
}

/** A state whose limit has passed while `store` still reads; `answer` lets the read end. */
async function waiting(store: FakeStore): Promise<{ state: SettingsState; answer: () => Promise<void> }> {
  let open = (): void => undefined;
  store.gate = new Promise((resolve) => {
    open = resolve;
  });
  const state = new SettingsState();
  await state.load(Promise.resolve(store), Promise.resolve());
  return {
    state,
    answer: async () => {
      await settle();
      open();
      await settle();
    },
  };
}

describe("validField", () => {
  it("takes the values each field can have", () => {
    for (const language of ["de", "en", undefined]) expect(validField("language", language)).toBe(true);
    for (const mode of ["light", "dark", "auto"]) expect(validField("mode", mode)).toBe(true);
    for (const scheme of ["standard", "contrast", "cvd"]) expect(validField("scheme", scheme)).toBe(true);
    for (const view of ["tiles", "columns"]) expect(validField("view", view)).toBe(true);
    for (const on of [true, false]) {
      expect(validField("weeks", on)).toBe(true);
      expect(validField("align", on)).toBe(true);
      expect(validField("shortcuts", on)).toBe(true);
      expect(validField("recovery", on)).toBe(true);
    }
    expect(validField("halves", halves)).toBe(true);
    expect(validField("halves", DEFAULTS.halves)).toBe(true);
  });

  it.each<[keyof Settings, unknown]>([
    ["language", "fr"],
    ["language", "en-XA"],
    ["language", null],
    ["mode", "toString"],
    ["mode", undefined],
    // A scheme this version doesn't know, such as a later version's own scheme.
    ["scheme", "x-1"],
    ["scheme", null],
    ["scheme", 1],
    ["scheme", undefined],
    ["view", "list"],
    ["view", undefined],
    ["weeks", "true"],
    ["align", 1],
    ["align", undefined],
    ["shortcuts", 0],
    ["shortcuts", undefined],
    ["recovery", "false"],
    ["recovery", undefined],
    ["halves", undefined],
    ["halves", null],
    ["halves", "08:00"],
    ["halves", { morning: halves.morning }],
    ["halves", { morning: null, afternoon: halves.afternoon }],
    ["halves", { ...halves, morning: { from: "420", to: 660 } }],
    ["halves", { ...halves, morning: { from: 420.5, to: 660 } }],
    ["halves", { ...halves, morning: { from: NaN, to: 660 } }],
    ["halves", { ...halves, morning: { from: -1, to: 660 } }],
    ["halves", { ...halves, afternoon: { from: 660, to: 1440 } }],
    ["halves", { ...halves, morning: { from: 660, to: 660 } }],
    ["halves", { ...halves, afternoon: { from: 900, to: 660 } }],
    ["halves", { ...halves, morning: { from: 420, to: 661 } }],
  ])("refuses %s %j", (name, value) => {
    expect(validField(name, value)).toBe(false);
  });
});

describe("load", () => {
  it("starts with the defaults and no answer from the storage", () => {
    const state = new SettingsState();
    expect(state.values).toEqual({
      language: undefined,
      mode: "auto",
      scheme: "standard",
      view: "tiles",
      weeks: true,
      align: false,
      shortcuts: true,
      recovery: true,
      halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
    });
    expect(state.storage).toBe("loading");
    expect(state.unavailable).toBeUndefined();
  });

  it("reads every field", async () => {
    const state = await loaded(storeOf(CHOSEN));
    expect(state.values).toEqual(CHOSEN);
    expect(state.storage).toBe("ready");
    expect(state.unavailable).toBeUndefined();
  });

  it.each(NAMES)("gives an invalid or missing %s its own default and leaves the others", async (name) => {
    const invalid = await loaded(storeOf({ ...CHOSEN, [name]: "nonsense" }));
    expect(invalid.values).toEqual({ ...CHOSEN, [name]: DEFAULTS[name] });
    const store = storeOf(CHOSEN);
    store.records.settings.delete(name);
    const missing = await loaded(store);
    expect(missing.values).toEqual({ ...CHOSEN, [name]: DEFAULTS[name] });
  });

  it("reads a record without its envelope as absent", async () => {
    const store = storeOf();
    store.records.settings.set("mode", "dark");
    expect((await loaded(store)).values.mode).toBe("auto");
  });

  it("reads a newer record as absent and leaves it as it is", async () => {
    const store = storeOf();
    const newer = { app: "9.0.0", schema: 2, value: "dark" };
    store.records.settings.set("mode", newer);
    const state = await loaded(store);
    expect(state.values.mode).toBe("auto");
    state.set("mode", "light");
    await settle();
    expect(state.values.mode).toBe("light");
    expect(store.updates).toEqual([["mode"]]);
    expect(store.records.settings.get("mode")).toBe(newer);
    expect(state.storage).toBe("ready");
  });

  it("ends at the limit while the store doesn't answer", async () => {
    const state = new SettingsState();
    await state.load(new Promise(() => undefined), Promise.resolve());
    expect(state.storage).toBe("loading");
    expect(state.values).toEqual(DEFAULTS);
  });

  it.each(["missing", "newer"] as const)("has no storage when the store is unavailable: %s", async (unavailable) => {
    const state = new SettingsState();
    state.set("mode", "dark");
    await state.load(Promise.resolve({ unavailable }), never);
    expect(state.storage).toBe("none");
    expect(state.unavailable).toBe(unavailable);
    expect(state.values).toEqual({ ...DEFAULTS, mode: "dark" });
  });
});

describe("a read after the limit", () => {
  it("sets the fields this tab hasn't set", async () => {
    const { state, answer } = await waiting(storeOf(CHOSEN));
    expect(state.values).toEqual(DEFAULTS);
    state.set("mode", "light");
    await answer();
    expect(state.values).toEqual({ ...CHOSEN, mode: "light" });
    expect(state.storage).toBe("ready");
  });

  it("sets only the shortcuts and the recovery copies' switch after the first input, and later changes are stored", async () => {
    const store = storeOf(CHOSEN);
    const { state, answer } = await waiting(store);
    state.noteInput();
    await answer();
    expect(state.values).toEqual({ ...DEFAULTS, shortcuts: false, recovery: false });
    expect(state.storage).toBe("ready");
    state.set("weeks", true);
    await settle();
    expect(unwrap(store.records.settings.get("weeks"))).toBe(true);
  });

  it.each(["shortcuts", "recovery"] as const)("keeps the %s this tab has set, before and after the first input", async (name) => {
    for (const input of [false, true]) {
      const { state, answer } = await waiting(storeOf(CHOSEN));
      if (name === "recovery") state.adopt(name, true);
      else state.set(name, true);
      if (input) state.noteInput();
      await answer();
      expect(state.values).toEqual(input ? { ...DEFAULTS, shortcuts: false, recovery: false, [name]: true } : { ...CHOSEN, [name]: true });
    }
  });

  it("sets every field when it answers before the limit, whatever was typed before", async () => {
    const state = new SettingsState();
    state.noteInput();
    await state.load(Promise.resolve(storeOf(CHOSEN)), never);
    expect(state.values).toEqual(CHOSEN);
  });

  it("keeps what another tab has set since the read began", async () => {
    const store = storeOf({ mode: "dark" });
    const { state, answer } = await waiting(store);
    const other = await loaded(storeOf());
    connect(state, other);
    other.set("mode", "light");
    await answer();
    expect(state.values.mode).toBe("light");
  });
});

describe("set", () => {
  it.each(NAMES.filter((name) => name !== "recovery"))("writes only %s", async (name) => {
    const store = storeOf();
    const state = await loaded(store);
    state.set(name, CHOSEN[name]);
    expect(state.values).toEqual({ ...DEFAULTS, [name]: CHOSEN[name] });
    await settle();
    expect([...store.records.settings]).toEqual([[name, wrap(CHOSEN[name])]]);
    expect((await loaded(store)).values).toEqual({ ...DEFAULTS, [name]: CHOSEN[name] });
  });

  it("deletes the record of the browser's language", async () => {
    const store = storeOf({ language: "de" });
    const state = await loaded(store);
    state.set("language", undefined);
    await settle();
    expect(store.records.settings.has("language")).toBe(false);
  });

  it("keeps the changes of two tabs that set different fields at once", async () => {
    const store = storeOf();
    const a = await loaded(store);
    const b = await loaded(store);
    a.set("mode", "dark");
    b.set("view", "columns");
    await settle();
    expect((await loaded(store)).values).toEqual({ ...DEFAULTS, mode: "dark", view: "columns" });
  });

  it("keeps a change made before the store is there and writes it then", async () => {
    let open: (store: Store) => void = () => undefined;
    const opening = new Promise<Store>((resolve) => {
      open = resolve;
    });
    const store = storeOf({ mode: "dark", view: "columns" });
    const state = new SettingsState();
    state.set("align", true);
    await state.load(opening, Promise.resolve());
    state.set("mode", "auto");
    state.set("mode", "light");
    open(store);
    await settle();
    await settle();
    expect(state.values).toEqual({ ...DEFAULTS, mode: "light", view: "columns", align: true });
    expect(store.updates.flat().sort()).toEqual(["align", "mode"]);
    expect(unwrap(store.records.settings.get("mode"))).toBe("light");
    expect(unwrap(store.records.settings.get("align"))).toBe(true);
  });

  it("writes while the read still runs", async () => {
    const store = storeOf();
    const { state } = await waiting(store);
    state.set("mode", "dark");
    await settle();
    expect(unwrap(store.records.settings.get("mode"))).toBe("dark");
  });
});

describe("setAll", () => {
  it("writes several fields in one update, posts each and leaves the others", async () => {
    const store = storeOf({ weeks: false });
    const state = await loaded(store);
    const channel = new FakeChannel();
    state.channel = channel;
    state.setAll({ mode: "dark", view: "columns", shortcuts: false });
    expect(state.values).toEqual({ ...DEFAULTS, weeks: false, mode: "dark", view: "columns", shortcuts: false });
    expect(channel.posted).toEqual([
      { name: "mode", value: "dark" },
      { name: "view", value: "columns" },
      { name: "shortcuts", value: false },
    ]);
    await settle();
    expect(store.updates).toEqual([["mode", "view", "shortcuts"]]);
    expect((await loaded(store)).values).toEqual(state.values);
  });

  it("deletes the record of the browser's language", async () => {
    const store = storeOf({ language: "de", mode: "dark" });
    const state = await loaded(store);
    state.setAll({ language: undefined });
    await settle();
    expect(state.values.language).toBeUndefined();
    expect([...store.records.settings.keys()]).toEqual(["mode"]);
  });

  it("leaves a newer record and writes the others", async () => {
    const store = storeOf();
    const newer = { app: "9.0.0", schema: 2, value: "columns" };
    store.records.settings.set("view", newer);
    const state = await loaded(store);
    state.setAll({ mode: "dark", view: "tiles", weeks: false });
    await settle();
    expect(store.records.settings.get("view")).toBe(newer);
    expect(unwrap(store.records.settings.get("mode"))).toBe("dark");
    expect(unwrap(store.records.settings.get("weeks"))).toBe(false);
    expect(state.storage).toBe("ready");
  });

  it("keeps the values when the update fails", async () => {
    const store = storeOf();
    const state = await loaded(store);
    store.failRun = true;
    state.setAll({ mode: "dark", weeks: false });
    await settle();
    expect(state.storage).toBe("none");
    expect(state.unavailable).toBe("missing");
    expect(state.values).toEqual({ ...DEFAULTS, mode: "dark", weeks: false });
  });

  it("keeps its fields over a read that ends later, and writes them", async () => {
    const store = storeOf(CHOSEN);
    const { state, answer } = await waiting(store);
    state.setAll({ mode: "light", view: "tiles" });
    await answer();
    expect(state.values).toEqual({ ...CHOSEN, mode: "light", view: "tiles" });
    expect((await loaded(store)).values).toEqual(state.values);
  });

  it("writes in one update once the store is there", async () => {
    let open: (store: Store) => void = () => undefined;
    const opening = new Promise<Store>((resolve) => {
      open = resolve;
    });
    const store = storeOf();
    const state = new SettingsState();
    await state.load(opening, Promise.resolve());
    state.setAll({ mode: "light", weeks: false });
    open(store);
    await settle();
    await settle();
    expect(store.updates).toEqual([["mode", "weeks"]]);
  });
});

describe("adopt", () => {
  it("sets the value and tells the other tabs, without a write", async () => {
    const store = storeOf();
    const a = await loaded(store);
    const b = await loaded(storeOf());
    const ends = connect(a, b);
    a.adopt("recovery", false);
    await settle();
    expect(a.values).toEqual({ ...DEFAULTS, recovery: false });
    expect(ends.a.posted).toEqual([{ name: "recovery", value: false }]);
    expect(b.values.recovery).toBe(false);
    expect(store.updates).toEqual([]);
    expect(store.records.settings.size).toBe(0);
  });

  it("stays over a read that ends later, and isn't written once the store is there", async () => {
    const store = storeOf(CHOSEN);
    const { state, answer } = await waiting(store);
    state.adopt("recovery", true);
    await answer();
    expect(state.values).toEqual({ ...CHOSEN, recovery: true });
    expect(store.updates).toEqual([]);
  });

  it("sets the value although the channel throws or is missing", async () => {
    const state = await loaded(storeOf());
    state.adopt("recovery", false);
    expect(state.values.recovery).toBe(false);
    state.channel = {
      onmessage: null,
      postMessage: () => {
        throw new DOMException("The channel is closed.", "InvalidStateError");
      },
    };
    expect(() => state.adopt("recovery", true)).not.toThrow();
    expect(state.values.recovery).toBe(true);
  });
});

describe("follow", () => {
  it("sets the value without a write and without a message, and stays over a late read", async () => {
    const store = storeOf(CHOSEN);
    const { state, answer } = await waiting(store);
    const channel = new FakeChannel();
    state.channel = channel;
    state.follow("recovery", true);
    await answer();
    expect(state.values).toEqual({ ...CHOSEN, recovery: true });
    expect(channel.posted).toEqual([]);
    expect(store.updates).toEqual([]);
  });
});

describe("the recovery copies' switch", () => {
  it("is never set, written or posted by set and setAll, before and after the store is there", async () => {
    const store = storeOf();
    const { state, answer } = await waiting(store);
    const channel = new FakeChannel();
    state.channel = channel;
    const heard: boolean[] = [];
    state.onrecovery = (on) => heard.push(on);
    const values: Partial<Settings> = { weeks: false, recovery: false };
    state.setAll(values);
    await answer();
    state.setAll(values);
    await settle();
    expect(state.values).toEqual({ ...DEFAULTS, weeks: false });
    expect([...store.records.settings.keys()]).toEqual(["weeks"]);
    expect(channel.posted).toEqual([{ name: "weeks", value: false }, { name: "weeks", value: false }]);
    expect(heard).toEqual([]);
  });
});

describe("onrecovery", () => {
  it("hears the switch set here, adopted, and from another tab, and not what was followed", () => {
    const state = new SettingsState();
    const heard: boolean[] = [];
    state.onrecovery = (on) => heard.push(on);
    state.set("weeks", false);
    state.follow("recovery", false);
    expect(heard).toEqual([]);
    state.adopt("recovery", false);
    state.adopt("recovery", true);
    const channel: SettingsChannel = { onmessage: null, postMessage: () => undefined };
    state.channel = channel;
    channel.onmessage!({ data: { name: "recovery", value: false } });
    channel.onmessage!({ data: { name: "mode", value: "dark" } });
    expect(heard).toEqual([false, true, false]);
  });
});

describe("the channel", () => {
  it.each(NAMES)("posts %s and applies only the language, the mode, the colour scheme, the shortcuts, the recovery copies' switch and the half-day times", async (name) => {
    const a = await loaded(storeOf());
    const storeB = storeOf();
    const b = await loaded(storeB);
    const ends = connect(a, b);
    if (name === "recovery") a.adopt(name, false);
    else a.set(name, CHOSEN[name]);
    expect(ends.a.posted).toEqual([{ name, value: CHOSEN[name] }]);
    expect(b.values).toEqual(["language", "mode", "scheme", "shortcuts", "recovery", "halves"].includes(name) ? { ...DEFAULTS, [name]: CHOSEN[name] } : DEFAULTS);
    await settle();
    expect(ends.b.posted).toEqual([]);
    expect(storeB.updates).toEqual([]);
  });

  it("may throw as it posts: the value is set and stored", async () => {
    const store = storeOf();
    const state = await loaded(store);
    state.channel = {
      onmessage: null,
      postMessage: () => {
        throw new DOMException("The channel is closed.", "InvalidStateError");
      },
    };
    expect(() => state.set("mode", "dark")).not.toThrow();
    await settle();
    expect(state.values.mode).toBe("dark");
    expect(unwrap(store.records.settings.get("mode"))).toBe("dark");
  });

  it("applies the browser's language", async () => {
    const a = await loaded(storeOf({ language: "de" }));
    const b = await loaded(storeOf({ language: "de" }));
    connect(a, b);
    a.set("language", undefined);
    expect(b.values.language).toBeUndefined();
  });

  it.each([null, 5, "mode", {}, { name: "mode" }, { name: "mode", value: "blue" }, { name: "scheme", value: "x-1" }, { name: "scheme", value: null }, { name: "language", value: "en-XA" }, { name: "language" }, { name: "shortcuts", value: 1 }, { name: "recovery", value: 0 }, { name: "constructor", value: 1 }, { name: "halves", value: { morning: { from: 720, to: 480 }, afternoon: { from: 750, to: 990 } } }, { name: "halves", value: "08:00" }])(
    "ignores the message %j",
    async (message) => {
      const state = await loaded(storeOf({ language: "de", mode: "dark" }));
      const channel = new FakeChannel();
      state.channel = channel;
      channel.onmessage?.({ data: message });
      expect(state.values).toEqual({ ...DEFAULTS, language: "de", mode: "dark" });
    },
  );
});

describe("a store that fails", () => {
  it("rejects to open", async () => {
    const state = new SettingsState();
    await state.load(Promise.reject(new Error("open")), never);
    expect(state.storage).toBe("none");
    expect(state.unavailable).toBe("missing");
    expect(state.values).toEqual(DEFAULTS);
  });

  it("rejects a read", async () => {
    const store = storeOf(CHOSEN);
    store.failGet = true;
    const state = new SettingsState();
    state.set("mode", "light");
    await state.load(Promise.resolve(store), never);
    expect(state.storage).toBe("none");
    expect(state.unavailable).toBe("missing");
    expect(state.values).toEqual({ ...DEFAULTS, mode: "light" });
  });

  it("fails a write of the settings, which leaves the store open for its other users", async () => {
    const store = storeOf();
    const state = await loaded(store);
    store.failRun = true;
    state.set("mode", "dark");
    await settle();
    expect(state.storage).toBe("none");
    expect(store.closed).toBe(false);
  });

  it("rejects a write, which keeps the value and ends the writing", async () => {
    const store = storeOf({ view: "columns" });
    const state = await loaded(store);
    store.failRun = true;
    state.set("mode", "dark");
    await settle();
    expect(state.storage).toBe("none");
    expect(state.values).toEqual({ ...DEFAULTS, view: "columns", mode: "dark" });
    store.failRun = false;
    state.set("weeks", false);
    await settle();
    expect(state.values.weeks).toBe(false);
    // The one that failed.
    expect(store.updates).toEqual([["mode"]]);
  });

  it.each(["missing", "newer"] as const)("is lost later: %s", async (reason) => {
    const store = storeOf(CHOSEN);
    const state = await loaded(store);
    store.lose(reason);
    expect(state.storage).toBe("none");
    expect(state.unavailable).toBe(reason);
    expect(state.values).toEqual(CHOSEN);
    state.set("mode", "light");
    await settle();
    expect(store.updates).toEqual([]);
  });

  it("was lost before it is loaded", async () => {
    const store = storeOf(CHOSEN);
    store.onlost = (listener) => listener("newer");
    const state = await loaded(store);
    expect(state.storage).toBe("none");
    state.set("mode", "light");
    await settle();
    expect(store.updates).toEqual([]);
  });

  it("stays lost when it goes during the read", async () => {
    const store = storeOf(CHOSEN);
    const { state, answer } = await waiting(store);
    store.lose("newer");
    store.failGet = true;
    await answer();
    expect(state.storage).toBe("none");
    // The read fails because the store is gone; the reason is why it went.
    expect(state.unavailable).toBe("newer");
  });
});
