// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

/** The tests in Node are type-checked without the DOM types. */
const { console } = globalThis as unknown as { readonly console: { error(error: unknown): void } };

/** Calls a listener; one that throws is logged and stops nothing here. */
export function told<T>(listener: () => T): T | undefined {
  try {
    return listener();
  } catch (error) {
    console.error(error);
    return undefined;
  }
}
