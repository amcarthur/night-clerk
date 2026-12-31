import { expect, it } from "vitest";
import { Night, gate, EncounterRun, replay, schedule } from "../src/engine";
import { hotel } from "../src/hotel";
import { parse } from "../src/content";
it("reproducible shift", () => {
  expect(schedule(hotel, 77)).toEqual(schedule(hotel, 77));
});
it("stays latched through impact, even when tapped again", () => {
  const r = new EncounterRun(hotel.encounters[0]);
  expect(r.tap(0)).toBe(true);
  expect(r.tap(0.6)).toBe(false);
  expect(gate(r.actions, 0.085)).toBeCloseTo(0.5);
  expect(gate(r.actions, 0.7)).toBe(1);
  expect(gate(r.actions, 1.2)).toBe(1);
  expect(r.tap(1.2)).toBe(false);
  r.seek(r.end + 0.8);
  expect(r.barrier).toBe(1);
  expect(r.results[0].outcome).toBe("repelled");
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
it("opens only at the next sequence, never in the gap after impact", () => {
  const n = new Night(hotel, 17);
  const { e, speed, gap } = n.plan[0];
  const impact = n.run.end / speed;
  n.tap(0.36);
  for (const time of [2, impact, impact + gap - 0.01]) {
    n.update(time);
    expect(n.run.barrier).toBe(1);
    expect(n.index).toBe(0);
  }
  n.update(impact + gap + 0.14);
  expect(n.index).toBe(1);
  expect(n.run.barrier).toBeCloseTo(0.5);
  n.update(impact + gap + 0.3);
  expect(n.run.barrier).toBe(0);
  expect(n.tap(impact + gap + 0.35)).toBe(true);
});
it("starts locked and opens smoothly, including a tap midway", () => {
  const n = new Night(hotel, 82);
  expect(n.run.barrier).toBe(1);
  n.update(0.32);
  expect(n.run.barrier).toBeCloseTo(0.5);
  n.tap(0.32);
  expect(n.run.barrier).toBeCloseTo(0.5);
  n.update(0.42);
  expect(n.run.barrier).toBe(1);
});
