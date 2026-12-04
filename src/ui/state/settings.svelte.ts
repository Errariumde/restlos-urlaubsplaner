// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The settings this device remembers, each field in a record of its own.
import { DEFAULT_HALVES, type IcsHalves, type IcsTimes } from "../../engine/file/ics.ts";
import { halfMinutes, orderErrors } from "../half-days/half-times.ts";
import { unwrap, wrap } from "../storage/records.ts";
import type { Store, Unavailable } from "../storage/store.ts";
import { SCHEMES, type Scheme } from "./schemes.ts";

export { SCHEMES, type Scheme };

export interface Settings {
  /** `undefined` is the browser's language. */
  readonly language: "de" | "en" | undefined;
  readonly mode: "light" | "dark" | "auto";
  /** The colour scheme: `data-scheme` on `<html>`, none for "standard" (docs/dev/en/reference/colors.md, "Colour schemes"). */
  readonly scheme: Scheme;
  readonly view: "tiles" | "columns";
  /** Calendar weeks. */
  readonly weeks: boolean;
  /** Align the month columns by weekday. */
  readonly align: boolean;
  /** The single-key shortcuts: V, W, K and `?`. */
  readonly shortcuts: boolean;
  /** Recovery copies are kept. */
  readonly recovery: boolean;
  readonly halves: IcsHalves;
}

export const DEFAULTS: Settings = {
  language: undefined,
  mode: "auto",
  scheme: "standard",
  view: "tiles",
  weeks: true,
  align: false,
  shortcuts: true,
  recovery: true,
  halves: DEFAULT_HALVES,
};

const NAMES = Object.keys(DEFAULTS) as readonly (keyof Settings)[];

/** The fields that follow another tab's change at once: none of them moves the page. */
const FOLLOWED = ["language", "mode", "scheme", "shortcuts", "recovery", "halves"] as const satisfies readonly (keyof Settings)[];

function isFollowed(name: unknown): name is (typeof FOLLOWED)[number] {
  return FOLLOWED.some((field) => field === name);
}

const MINUTES_PER_DAY = 1440;

function isTimes(value: unknown): value is IcsTimes {
  if (typeof value !== "object" || value === null || !("from" in value && "to" in value)) return false;
  return [value.from, value.to].every((minutes) => Number.isInteger(minutes) && (minutes as number) >= 0 && (minutes as number) < MINUTES_PER_DAY);
}

/** Four times that the time fields can show, in their order. */
function isHalves(value: unknown): value is IcsHalves {
  if (typeof value !== "object" || value === null || !("morning" in value && "afternoon" in value)) return false;
  const { morning, afternoon } = value;
  return isTimes(morning) && isTimes(afternoon) && Object.keys(orderErrors(halfMinutes({ morning, afternoon }))).length === 0;
}

const VALID: Readonly<Record<keyof Settings, (value: unknown) => boolean>> = {
  language: (value) => value === undefined || value === "de" || value === "en",
  mode: (value) => value === "light" || value === "dark" || value === "auto",
  // A scheme this version doesn't know, such as a later version's own scheme, is invalid and reads as the default.
  scheme: (value) => SCHEMES.some((scheme) => scheme === value),
  view: (value) => value === "tiles" || value === "columns",
  weeks: (value) => typeof value === "boolean",
  align: (value) => typeof value === "boolean",
  shortcuts: (value) => typeof value === "boolean",
  recovery: (value) => typeof value === "boolean",
  halves: isHalves,
};

/** Whether `value` is one the field `name` can have. */
export function validField<K extends keyof Settings>(name: K, value: unknown): value is Settings[K] {
  return VALID[name](value);
}

/** The part of a `BroadcastChannel` the settings use. */
export interface SettingsChannel {
  // A method, so that a BroadcastChannel, whose handler takes a whole MessageEvent, fits.
  onmessage: { handle(event: { readonly data: unknown }): void }["handle"] | null;
  postMessage(message: unknown): void;
}

export class SettingsState {
  #values = $state.raw<Settings>(DEFAULTS);
  #storage = $state<"loading" | "ready" | "none">("loading");
  #unavailable = $state<Unavailable>();
  #store: Store | undefined;
  #channel: SettingsChannel | undefined;
  /** The fields this tab set or took over from another tab: a read that ends later has an older value. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  readonly #touched = new Set<keyof Settings>();
  /** The fields set before the store was there. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  readonly #unwritten = new Set<keyof Settings>();
  #input = false;
  /** Hears that this tab or another one changed the recovery copies' switch; not what was read or found (`follow`). */
  onrecovery: (on: boolean) => void = () => undefined;

  get values(): Settings {
    return this.#values;
  }

  /** "loading" until the store has answered; "none" when there is none or it failed, and then nothing is written. */
  get storage(): "loading" | "ready" | "none" {
    return this.#storage;
  }

  /** Why `storage` is "none"; `undefined` while it isn't. */
  get unavailable(): Unavailable | undefined {
    return this.#unavailable;
  }

  /** The other tabs of the app. */
  get channel(): SettingsChannel | undefined {
    return this.#channel;
  }

  set channel(channel: SettingsChannel | undefined) {
    if (this.#channel !== undefined) this.#channel.onmessage = null;
    this.#channel = channel;
    if (channel === undefined) return;
    channel.onmessage = (event) => {
      this.#receive(event.data);
    };
  }

  /**
   * Reads the settings. Ends with the read or at `limit`, whichever comes first. A read that ends after `limit` sets
   * the fields this tab hasn't touched, and after the first input only the shortcuts and the recovery copies' switch of
   * them, which change nothing on screen.
   */
  async load(store: Promise<Store | { readonly unavailable: Unavailable }>, limit: Promise<void>): Promise<void> {
    let late = false;
    const passed = limit.then(() => {
      late = true;
    });
    await Promise.race([this.#read(store, () => late), passed]);
  }

  /** Changes one field, writes it and tells the other tabs; not the recovery copies' switch (`setAll`). */
  set<K extends Exclude<keyof Settings, "recovery">>(name: K, value: Settings[K]): void {
    this.setAll({ [name]: value });
  }

  /**
   * Changes the fields of `values` at once, writes them together and tells the other tabs. The recovery copies' switch
   * is left out: `Copies` stores it, in a transaction with the copies, and then it is adopted.
   */
  setAll(values: Partial<Omit<Settings, "recovery">>): void {
    const names = NAMES.filter((name) => name !== "recovery" && name in values);
    for (const name of names) this.#touched.add(name);
    this.#values = { ...this.#values, ...values, recovery: this.#values.recovery };
    if (this.#store !== undefined) void this.#write(this.#store, names);
    else if (this.#storage === "loading") for (const name of names) this.#unwritten.add(name);
    this.#post(names);
  }

  /** Takes over a value that this tab stored in a transaction of its own, and tells the other tabs. */
  adopt<K extends keyof Settings>(name: K, value: Settings[K]): void {
    this.follow(name, value);
    this.#post([name]);
    if (name === "recovery") this.onrecovery(value as boolean);
  }

  /** Takes over a value another tab stored: no write, and nothing for the other tabs, which that tab tells. */
  follow<K extends keyof Settings>(name: K, value: Settings[K]): void {
    this.#touched.add(name);
    this.#unwritten.delete(name);
    this.#put(name, value);
  }

  /** The user used the page: a read that ends after the limit no longer changes what is on screen. */
  noteInput(): void {
    this.#input = true;
  }

  async #read(opening: Promise<Store | { readonly unavailable: Unavailable }>, late: () => boolean): Promise<void> {
    try {
      const store = await opening;
      if ("unavailable" in store) {
        this.#lose(store.unavailable);
        return;
      }
      this.#store = store;
      store.onlost((reason) => {
        this.#lose(reason);
      });
      if (this.#unwritten.size > 0) void this.#write(store, [...this.#unwritten]);
      this.#unwritten.clear();
      const found = await Promise.all(NAMES.map(async (name) => [name, unwrap(await store.get("settings", name))] as const));
      const onlyUnseen = late() && this.#input;
      for (const [name, value] of found) {
        if (onlyUnseen && name !== "shortcuts" && name !== "recovery") continue;
        if (!this.#touched.has(name) && validField(name, value)) this.#put(name, value);
      }
      // It may be lost since.
      if (this.#storage === "loading") this.#storage = "ready";
    } catch {
      this.#lose("missing");
    }
  }

  async #write(store: Store, names: readonly (keyof Settings)[]): Promise<void> {
    const values = this.#values;
    // The browser's language is the absence of a choice.
    const change = (value: unknown) => () => (value === undefined ? undefined : wrap(value));
    try {
      // eslint-disable-next-line svelte/prefer-svelte-reactivity
      await store.update("settings", new Map(names.map((name) => [name, change(values[name])])));
    } catch {
      this.#lose("missing");
    }
  }

  /**
   * The app goes on without storage, with the values it has. The store stays open: a write of the settings that failed
   * says nothing about the records of its other users. A store that is gone makes what still runs on it fail, so the
   * first reason holds.
   */
  #lose(reason: Unavailable): void {
    this.#storage = "none";
    this.#unavailable ??= reason;
    this.#store = undefined;
    this.#unwritten.clear();
  }

  /**
   * Another tab's change of a field of `FOLLOWED`. The other fields apply at the next start, so a change there doesn't
   * move this tab's page.
   */
  #receive(message: unknown): void {
    if (typeof message !== "object" || message === null || !("name" in message && "value" in message)) return;
    const { name, value } = message;
    if (!isFollowed(name) || !validField(name, value)) return;
    this.#touched.add(name);
    this.#put(name, value);
    if (name === "recovery") this.onrecovery(value as boolean);
  }

  #post(names: readonly (keyof Settings)[]): void {
    try {
      for (const name of names) this.#channel?.postMessage({ name, value: this.#values[name] });
    } catch {
      // A closed channel: the other tabs read the change at their next start.
    }
  }

  #put<K extends keyof Settings>(name: K, value: Settings[K]): void {
    this.#values = { ...this.#values, [name]: value };
  }
}

/** The settings of this page; `main.ts` loads them. */
export const settings = new SettingsState();
