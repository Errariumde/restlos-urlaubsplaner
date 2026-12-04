// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import "./styles/layers.css";
import "./styles/reset.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { Copies } from "./recovery/copies.ts";
import { webLocks } from "./recovery/locks.ts";
import { Recovery } from "./recovery/recovery.svelte.ts";
import { restoreList } from "./recovery/start-list.ts";
import { app } from "./state/app.svelte.ts";
import { Revisions } from "./state/revisions.ts";
import { settings } from "./state/settings.svelte.ts";
import { today } from "./state/today.ts";
import { openStore } from "./storage/db.ts";

/** How long the page waits for the stored settings and the recovery copies before it shows the app, in milliseconds. */
const READ_LIMIT_MS = 300;

const target = document.getElementById("app");
if (!target) throw new Error("The page has no #app element.");

/** The channel between the tabs of the app; without it they don't follow each other. */
function openChannel(name: string): BroadcastChannel | undefined {
  try {
    return new BroadcastChannel(name);
  } catch {
    return undefined;
  }
}

// The page owns the store and never closes it: every part of the app that stores something shares it.
const store = openStore();
const limit = new Promise<void>((resolve) => {
  setTimeout(resolve, READ_LIMIT_MS);
});

app.revisions = new Revisions(store, today);

const copies = new Copies(store);
app.recovery = new Recovery({
  copies,
  locks: webLocks(navigator.locks),
  frame: (run) => requestAnimationFrame(run),
  hidden: () => document.hidden,
  now: () => Date.now(),
  newId: () => crypto.randomUUID(),
  channel: openChannel("urlaubsplaner-copies"),
  follow: (on) => {
    if (settings.values.recovery !== on) settings.follow("recovery", on);
  },
});
settings.onrecovery = (on) => copies.switched(on);

// Before the read, so a change in another tab meanwhile isn't missed.
settings.channel = openChannel("urlaubsplaner-settings");
// Without its recovery copies the app starts all the same.
const firstLook = restoreList.show().catch((error: unknown) => console.error(error));
void Promise.all([settings.load(store, limit), Promise.race([firstLook, limit])]).then(() => mount(App, { target }));
