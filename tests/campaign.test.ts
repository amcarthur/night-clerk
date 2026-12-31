import { approach, doorway } from "../src/entrance";
import { tapWindow } from "../src/engine";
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
      ...Object.values(hotel.detail!),
      hotel.bank!.file,
      hotel.cabin!,
      hotel.shaft!,
      hotel.fascia!,
      ...hotel.landings.map((l) => l.image),
      hotel.background,
      hotel.barrier,
      hotel.button,
      ...Object.values(hotel.assets).map((a) => a.src),
      ...Object.values(hotel.attacks).map((a) => a.image),
    ])
      expect(existsSync("public/" + file), file).toBe(true);
  });
  it("stages every rear approach inside its doorway before the feet cross the sill", () => {
    const a = hotel.encounters[0].actors[0];
    for (const landing of hotel.landings)
      for (const width of [0.795, 1.1]) {
        const door = doorway(landing.portal!, width);
        const start = approach(a, pose(a, a.start), door, 1, 0.9);
        const sill = approach(
          a,
          {
            ...pose(a, a.start),
            progress: 0.23,
            depth: 1 / (1 + (a.distance - 1) * 0.77),
          },
          door,
          1,
          0.9,
        );
        const end = approach(a, pose(a, a.start + a.duration), door, 1, 0.9);
        expect(start.foot).toBeLessThan(door.sill);
        expect(sill.foot).toBeCloseTo(door.sill);
        expect(sill.x).toBeCloseTo(door.x);
        expect(sill.depth * 0.685).toBeLessThan(door.height);
        expect(end.foot).toBeCloseTo(0.9);
        expect(start.light).toBeLessThan(sill.light);
        expect(end.light).toBe(1);
      }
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
        count += e.actors.filter((a) => !a.danger).length;
        const window = tapWindow({ ...e, speed });
        if (window) {
          expect(window.seconds, e.name).toBeGreaterThan(0.27);
          n.tap(t + (window.start + window.end) / 2 / speed);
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
  it("keeps disguises to the last step, even in the slowest opening", () => {
    for (const e of hotel.encounters) {
      for (const a of e.actors.filter((a) => a.mask)) {
        const reveal = a.start + a.duration * a.reveal;
        const before = pose(a, reveal - 0.0001);
        expect(before.key).toBe(a.mask);
        expect(before.depth, e.name).toBeGreaterThan(0.69);
        expect(pose(a, reveal + 0.0001).key).toBe(a.asset);
        const slowest = e.speed * (e.min === 0 ? 0.97 : 0.905);
        expect((a.start + a.duration - reveal) / slowest, e.name).toBeLessThan(
          0.86,
        );
      }
    }
  });
  it("includes no impossible reveal", () => {
    for (const e of hotel.encounters)
      for (const a of e.actors)
        if (a.danger)
          expect(
            ((1 - a.reveal) * a.duration) / (1.121 * e.speed) - shut * 0.85,
          ).toBeGreaterThan(0.27);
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
  it("keeps the service lift on a hotel route with a fair, tightening window", () => {
    const counts = new Set<number>();
    for (let seed = 0; seed < 150; seed++) {
      const n = new Night(hotel, seed);
      expect(n.plan).toHaveLength(25);
      expect(new Set(n.plan.map((p) => p.room)).size).toBe(25);
      expect(n.plan.map((p) => hotel.landings[p.room].zone)).toEqual(
        hotel.route,
      );
      expect(hotel.landings[n.plan[24].room].name).toBe("Grand Lobby");
      expect(
        n.plan.some((p) =>
          p.e.actors.some(
            (a) => a.danger && ["left", "right"].includes(a.origin ?? ""),
          ),
        ),
      ).toBe(true);
      counts.add(n.manifest);
      expect(n.manifest).toBeGreaterThanOrEqual(12);
      expect(n.manifest).toBeLessThanOrEqual(18);
      const duration = n.plan.reduce(
        (sum, p) => sum + length(p.e) / p.speed + p.gap,
        0,
      );
      expect(duration).toBeGreaterThan(180);
      expect(duration).toBeLessThan(240);
      for (const p of n.plan.slice(-5)) {
        const window = tapWindow({ ...p.e, speed: p.speed });
        if (window) expect(window.seconds).toBeLessThan(0.46);
      }
    }
    expect(counts.size).toBeGreaterThan(4);
  });
  it("unlocks another descent and reproduces it", () => {
    const n = new Night(hotel, 33, true);
    let t = 0;
    for (let i = 0; i < 55; i++) {
      const { e, speed, gap } = n.plan[i];
      const w = tapWindow({ ...e, speed });
      if (w) n.tap(t + (w.start + w.end) / 2 / speed);
      t += length(e) / speed + gap;
      n.update(t + 0.001);
    }
    expect(n.index).toBe(55);
    expect(replay(hotel, n.tape, t + 0.001).index).toBe(55);
  });
  it("limits both porter costumes together without changing seeded timing", () => {
    const uncast = { ...hotel, casting: undefined };
    for (let seed = 0; seed < 250; seed++) {
      const plan = schedule(hotel, seed);
      const before = schedule(uncast, seed);
      const visits: number[] = [];
      for (const [i, p] of plan.entries()) {
        if (
          p.e.actors.some(
            (a) => a.danger && ["porter", "porterrun"].includes(a.asset),
          )
        ) {
          expect(i - (visits.at(-1) ?? -6)).toBeGreaterThan(5);
          visits.push(i);
        }
        expect(p.source).toBe(before[i].source);
        const current = tapWindow(p.e),
          old = tapWindow(before[i].e);
        expect(current?.start).toBe(old?.start);
        expect(current?.end).toBe(old?.end);
        expect(p.speed).toBe(before[i].speed);
      }
      expect(visits.length).toBeLessThanOrEqual(3);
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
