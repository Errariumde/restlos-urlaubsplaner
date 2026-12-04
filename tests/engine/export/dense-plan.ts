// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { periodBounds } from "../../../src/engine/counting/plan";
import type { LeaveDay, Part } from "../../../src/engine/counting/types";
import type { PlanFile } from "../../../src/engine/file/types";
import { d, FULL, FULL_TIME } from "../counting/helpers";
import { planFileModel } from "../file/arbitraries";

/** Random plans with much leave, mandatory leave and other plans' leave inside their first weeks. */
export const densePlan: fc.Arbitrary<PlanFile> = planFileModel.chain((file) => {
  const bounds = periodBounds(file.plan.range);
  const at = fc.integer({ min: bounds.from, max: Math.min(bounds.to, bounds.from + 70) });
  const take = fc.oneof(fc.constant(FULL), fc.integer({ min: 1, max: 32 }).map((n) => n * 15));
  const part = fc.constantFrom<Part>("start", "end");
  const days = fc.uniqueArray(at, { maxLength: 50 }).chain((list) =>
    fc.tuple(...list.sort((a, b) => a - b).map((day) => fc.tuple(take, part).map(([t, p]): LeaveDay => (t === FULL ? { day, take: t } : { day, take: t, part: p })))));
  const closures = fc.array(fc.tuple(at, take, part).map(([date, t, p]) => ({ date, take: t, part: p })), { maxLength: 15 });
  const others = fc.array(fc.tuple(at, fc.integer({ min: 0, max: 31 }), fc.integer({ min: 1, max: 32 }))
    .filter(([, from, to]) => from < to)
    .map(([date, from, to]) => ({ date, from: from * 15, to: to * 15, kind: "leave" as const })), { maxLength: 15 });
  const common = { name: "S", color: { slot: "accent-1" }, visible: true };
  return fc.tuple(days, closures, others, fc.boolean()).map(([leave, m, o, fullTime]): PlanFile => ({
    ...file,
    id: "dense",
    contract: fullTime ? { ...file.contract, week: [{ from: d("2000-01-01"), required: FULL_TIME }] } : file.contract,
    sources: [
      ...file.sources,
      { ...common, id: "dense-m", type: "mandatory", entries: m },
      { ...common, id: "dense-o", type: "otherPlan", plan: { id: "o", name: "O", revision: 1 }, entries: o },
    ],
    plan: { ...file.plan, days: leave },
  }));
});
