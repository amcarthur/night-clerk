import { describe, expect, it } from "vitest";
import { hotel } from "../src/hotel";
import {
  pose,
  schedule,
  Night,
  replay,
  EncounterRun,
  length,
  shut,
} from "../src/engine";
import { parse } from "../src/content";
import { existsSync } from "node:fs";
describe("Hotel Vesper", () => {
  it("ships every required asset", () => {
    for (const file of [
      hotel.ambient,
      hotel.background,
      hotel.barrier,
      hotel.button,
      ...Object.values(hotel.assets).map((a) => a.src),
      ...Object.values(hotel.attacks).map((a) => a.image),
    ])
      expect(existsSync("public/" + file), file).toBe(true);
  });
  it("renders masks until the reveal then uses the real actor", () => {
    for (const e of hotel.encounters)
      for (const a of e.actors) {
        expect(pose(a, a.start).key).toBe(a.mask || a.asset);
        expect(pose(a, a.start + a.duration).depth).toBeCloseTo(1);
        expect(pose(a, a.start + a.duration).key).toBe(a.asset);
      }
  });
  it("supports a perfect shift and exact replay across 500 seeds", () => {
    const seen = new Set();
    for (let seed = 0; seed < 500; seed++) {
      const n = new Night(hotel, seed);
      let t = 0,
        count = 0;
      for (const { e, speed, gap } of n.plan) {
        seen.add(e.name);
        for (const a of e.actors) {
          const at = t + (a.start + a.duration) / speed;
          if (!a.danger) {
            count++;
            continue;
          }
          const following = e.actors.find(
            (b) => b !== a && b.duration + b.start > a.start + a.duration,
          );
          const ahead = following?.danger
            ? 0.18
            : following?.duration
              ? 0.585
              : 0.41;
          n.tap(at - ahead);
        }
        t += length(e) / speed + gap;
      }
      n.update(t + 0.1);
      expect(n.end).toBe("dawn");
      expect(n.totalSaved, String(seed)).toBe(count);
      const back = replay(hotel, n.tape, t + 0.1);
      expect(back.end).toBe(n.end);
      expect(back.totalSaved).toBe(count);
    }
    expect(seen.size).toBe(hotel.encounters.length);
  });
  it("includes no impossible reveal", () => {
    for (const e of hotel.encounters)
      for (const a of e.actors)
        if (a.danger)
          expect(
            ((1 - a.reveal) * a.duration) / (1.32 * e.speed) - shut,
          ).toBeGreaterThan(0.35);
  });
  it("records the correct first failure under an arbitrarily slow frame", () => {
    for (const e of hotel.encounters) {
      const r = new EncounterRun(e);
      r.seek(60);
      const first = e.actors
        .filter((a) => a.danger)
        .sort((a, b) => a.duration + a.start - b.duration - b.start)[0];
      expect(r.failed?.a).toBe(first);
      r.seek(0);
      expect(r.results.length).toBe(0);
    }
  });
  it("cannot be beaten by constant input", () => {
    for (let i = 0; i < 100; i++) {
      const n = new Night(hotel, i);
      for (let s = 0; s < 120; s += 0.1) n.tap(s);
      n.update(200);
      expect(n.end).not.toBe("dawn");
      const no = new Night(hotel, i);
      no.update(200);
      expect(no.end).toBe("dead");
    }
  });
  it("checks nested references and timing", () => {
    for (const field of ["clip", "at"]) {
      const t = structuredClone(hotel);
      Object.assign(t.encounters[0].actors[0].path[0], {
        [field]: field === "clip" ? "absent" : 0.6,
      });
      expect(() => parse(t)).toThrow();
    }
  });
  it("has distinct, weighted schedules", () => {
    const seeds = new Set(
      Array.from({ length: 50 }, (_, seed) =>
        schedule(hotel, seed)
          .map((s) => s.e.name)
          .join(),
      ),
    );
    expect(seeds.size).toBe(50);
  });
});
