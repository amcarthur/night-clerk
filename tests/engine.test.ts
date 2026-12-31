import { expect, it } from "vitest";
import { Night, gate, EncounterRun, replay, schedule } from "../src/engine";
import { hotel } from "../src/hotel";
import { parse } from "../src/content";
it("reproducible shift", () => {
  expect(schedule(hotel, 77)).toEqual(schedule(hotel, 77));
});
it("drops from one tap and reopens without another input", () => {
  const r = new EncounterRun(hotel.encounters[0]);
  expect(r.tap(0)).toBe(true);
  expect(r.tap(0.6)).toBe(false);
  expect(gate(r.actions, 0.085)).toBeCloseTo(0.5);
  expect(gate(r.actions, 0.7)).toBe(1);
  expect(gate(r.actions, 1.2)).toBe(0);
  expect(r.tap(1.2)).toBe(true);
});
it("rejects invalid content", () => {
  expect(() => parse({ ...hotel, assets: {} })).toThrow();
});
it("accepts a timely tap and rejects late taps", () => {
  for (const ms of [0.03, 0.3]) {
    const e = hotel.encounters[0],
      r = new EncounterRun(e);
    r.tap(r.end - ms);
    r.seek(12);
    expect(r.failed !== undefined).toBe(ms < 0.1);
  }
});
it("replays independent of tick rate", () => {
  const n = new Night(hotel, 78);
  n.tap(1);
  n.tap(2.3);
  for (let i = 0; i <= 100; i++) n.update(i * 0.1);
  const m = replay(hotel, n.tape, 10);
  expect([n.end, n.index, n.totalSaved]).toEqual([
    m.end,
    m.index,
    m.totalSaved,
  ]);
});
