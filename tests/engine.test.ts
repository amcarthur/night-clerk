import { expect, it } from "vitest";
import { Night, gate, EncounterRun, replay, schedule } from "../src/engine";
import { hotel } from "../src/hotel";
import { parse } from "../src/content";
it("reproducible shift", () => {
  expect(schedule(hotel, 77)).toEqual(schedule(hotel, 77));
});
it("reverses mid-travel", () => {
  expect(
    gate(
      [
        { time: 0, down: true },
        { time: 0.11, down: false },
      ],
      0.15,
    ),
  ).toBeCloseTo(0.25);
});
it("rejects invalid content", () => {
  expect(() => parse({ ...hotel, assets: {} })).toThrow();
});
it("accepts an early hold and rejects late holds", () => {
  for (const ms of [0.03, 0.3]) {
    const e = hotel.encounters[0],
      r = new EncounterRun(e);
    r.input(r.end - ms, true);
    r.seek(12);
    expect(r.failed !== undefined).toBe(ms < 0.1);
  }
});
it("replays independent of tick rate", () => {
  const n = new Night(hotel, 78);
  n.press(1, true);
  n.press(2, false);
  for (let i = 0; i <= 100; i++) n.update(i * 0.1);
  const m = replay(hotel, n.tape, 10);
  expect([n.end, n.index, n.totalSaved]).toEqual([
    m.end,
    m.index,
    m.totalSaved,
  ]);
});
