// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { uidsOf, type IdCrypto } from "../../../src/ui/export/ids.ts";

/** Node's `crypto`, which the project's lib types lack. */
const { crypto } = globalThis as unknown as { readonly crypto: IdCrypto & { readonly subtle: NonNullable<IdCrypto["subtle"]> } };

const UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Keys of a calendar file with the ids that tests/export/ics/write.test.ts pins for them. */
const VECTORS: readonly (readonly [key: string, uid: string])[] = [
  ['["restlos-ics-1","plan-1","leave","20270503T060000Z","20270503T100000Z",["2027-05-03 0 1/2 leave"]]', "ec99124e-1f10-836e-ff96-f90bafcc23ca"],
  ['["restlos-ics-1","plan-1","holiday","ascension","20270506","20270507"]', "94463dc1-0100-bed7-39fd-95b638166657"],
  ['["restlos-ics-1","a\\"�","holiday","ä�","20270506","20270507"]', "334a29c4-96b3-67e9-8e07-ef21a622912a"],
];
const KEYS = VECTORS.map(([key]) => key);
const getRandomValues: IdCrypto["getRandomValues"] = (array) => crypto.getRandomValues(array);

describe("uidsOf", () => {
  it("gives each key the id of its hash, in the order of the keys", async () => {
    expect(await uidsOf(KEYS, crypto)).toEqual({ uids: VECTORS.map(([, uid]) => uid), fixed: true });
    // SHA-256 of "abc" (FIPS 180-4).
    expect((await uidsOf(["abc"], crypto)).uids).toEqual(["ba7816bf-8f01-cfea-4141-40de5dae2223"]);
    expect(await uidsOf([], crypto)).toEqual({ uids: [], fixed: true });
  });

  it("hashes with SHA-256 as a method of subtle, one hash per key", async () => {
    const asked: string[] = [];
    const subtle = {
      digest(this: unknown, algorithm: string, data: Uint8Array<ArrayBuffer>) {
        expect(this).toBe(subtle);
        asked.push(algorithm);
        return crypto.subtle.digest(algorithm, data);
      },
    };
    expect((await uidsOf(KEYS, { subtle, getRandomValues })).fixed).toBe(true);
    expect(asked).toEqual(KEYS.map(() => "SHA-256"));
  });

  let calls = 0;
  it.each<[string, () => IdCrypto]>([
    ["no subtle", () => ({ getRandomValues })],
    ["a subtle that is undefined", () => ({ subtle: undefined, getRandomValues })],
    ["a subtle that throws when it is read", () => ({ get subtle(): never { throw new Error("SecurityError"); }, getRandomValues })],
    ["a digest that rejects", () => ({ subtle: { digest: () => Promise.reject(new Error("OperationError")) }, getRandomValues })],
    ["a digest that throws", () => ({ subtle: { digest: () => { throw new Error("SecurityError"); } }, getRandomValues })],
    ["a digest that rejects for the last key only", () => ({
      subtle: { digest: (algorithm: string, data: Uint8Array<ArrayBuffer>) => (++calls === KEYS.length ? Promise.reject(new Error("OperationError")) : crypto.subtle.digest(algorithm, data)) },
      getRandomValues,
    })],
  ])("gives the whole file random ids of the same form with %s", async (_, made) => {
    calls = 0;
    const first = await uidsOf(KEYS, made());
    calls = 0;
    const second = await uidsOf(KEYS, made());
    expect([first.fixed, second.fixed]).toEqual([false, false]);
    const all = [...first.uids, ...second.uids];
    expect(all).toHaveLength(2 * KEYS.length);
    for (const uid of all) expect(uid).toMatch(UID);
    expect(new Set([...all, ...VECTORS.map(([, uid]) => uid)]).size).toBe(all.length + VECTORS.length);
  });

  it("makes the random ids from getRandomValues", async () => {
    const { uids } = await uidsOf(["a"], { getRandomValues: (array) => array.set(Array.from({ length: 16 }, (_, i) => i)) });
    expect(uids).toEqual(["00010203-0405-0607-0809-0a0b0c0d0e0f"]);
  });
});
