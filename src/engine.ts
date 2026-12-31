import type { Actor, Encounter, Theme, Cue } from "./content";
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(v, b));
export const shut = 0.17,
  raise = 0.28;
export type Action = { time: number };
export function random(seed: number) {
  return () => {
    let n = (seed += 0x6d2b79f5);
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
export const stops = 25;
export const tier = (i: number) => (i < 2 ? 0 : 1 + Math.floor(i / 5));
export function schedule(
  t: Theme,
  seed: number,
  cycle = 0,
  preceding: Encounter[] = [],
) {
  const rng = random(seed + cycle * 714367),
    used = new Set<Encounter>();
  function shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  const byZone = new Map<number, number[]>();
  t.landings.forEach((l, i) =>
    byZone.set(l.zone, [...(byZone.get(l.zone) ?? []), i]),
  );
  for (const set of byZone.values()) shuffle(set);
  const rooms = t.route
    ? t.route.map((z) => byZone.get(z)!.pop()!)
    : shuffle(t.landings.map((_, i) => i));
  // A variable manifest prevents blind tapping while keeping the rescue target comparable.
  const quotas = shuffle([
    2,
    3,
    4,
    1 + Math.floor(rng() * 5),
    2 + Math.floor(rng() * 3),
  ]);
  const choices = quotas.flatMap((n) =>
    shuffle([0, 0, 1, n === 5 ? 2 : +(n >= 3), n >= 4 ? 2 : +(n >= 2)]),
  );
  // Casting has its own random stream so changing a costume never moves a tap in a replay.
  const cast = random((seed + cycle * 714367) ^ 0x9e3779b9);
  const appearances = new Map<string, { count: number; last: number }>();
  // Endless rides renew the quota, but a visitor still has to sit out the intervening floors.
  preceding.forEach((e, i) => {
    for (const a of e.actors)
      if (a.danger)
        appearances.set(a.attack, { count: 0, last: i - preceding.length });
  });
  function assign(a: Actor, stop: number) {
    if (!a.danger) return a;
    const rule = t.casting?.[a.attack],
      prior = appearances.get(a.attack);
    if (
      rule &&
      ((prior?.count ?? 0) >= rule.limit ||
        (prior && stop - prior.last <= rule.spacing))
    ) {
      // Prefer a monster that has been out of sight for longer.
      const options = rule.alternates.filter(
        (v) => stop - (appearances.get(v.attack)?.last ?? -10) > 2,
      );
      const pool = options.length ? options : rule.alternates;
      a = { ...a, ...pool[Math.floor(cast() * pool.length)] };
    }
    appearances.set(a.attack, {
      count: (appearances.get(a.attack)?.count ?? 0) + 1,
      last: stop,
    });
    return a;
  }
  const previous: string[] = [];
  return Array.from({ length: stops }, (_, i) => {
    const level = cycle ? 5 : tier(i);
    const pool = t.encounters.filter((e) => e.weight && e.min <= level);
    const eligible = pool.filter((e) => e.min === level);
    const list = eligible.length ? eligible : pool;
    const category = list.filter(
      (e) => e.actors.filter((a) => !a.danger).length === choices[i],
    );
    const available = category.length ? category : list;
    const unique = available.filter((e) => !used.has(e));
    const set = unique.length ? unique : available;
    let ticket = rng() * set.reduce((n, e) => n + e.weight, 0);
    const source = set.find((e) => (ticket -= e.weight) <= 0) ?? set[0];
    used.add(source);
    const e =
      t.casting || source.actors.some((a) => a.returnGuest)
        ? {
            ...source,
            actors: source.actors.map((original) => {
              const a = assign(original, i);
              if (!a.returnGuest) return a;
              const masks = previous.filter((k) =>
                a.path.every((p) => Object.hasOwn(t.assets[k].clips, p.clip)),
              );
              return { ...a, mask: masks.at(-1) ?? a.mask };
            }),
          }
        : source;
    for (const a of e.actors
      .filter((a) => !a.danger)
      .sort((a, b) => a.start + a.duration - b.start - b.duration))
      previous.push(a.asset);
    const room = rooms[i % rooms.length] ?? 0;
    return {
      e,
      source,
      room,
      speed:
        e.speed *
        ((level === 0 ? 0.97 + 0.07 * rng() : 0.905 + 0.216 * rng()) +
          Math.min(cycle * 0.015, 0.053)),
      gap: 2.04 + rng() * 0.46,
      flip: rng() > 0.5 ? -1 : 1,
    };
  });
}
export function pose(a: Actor, time: number) {
  const elapsed = time - a.start,
    u = clamp(elapsed / a.duration),
    p = a.path;
  let i = 1;
  while (i < p.length - 1 && u >= p[i].at) i++;
  const s = p[i - 1],
    end = p[i],
    v = clamp((u - s.at) / (end.at - s.at)) ** s.ease;
  const progress = s.progress + (end.progress - s.progress) * v;
  const d = 1 + (a.distance - 1) * (1 - progress);
  const reveal = u >= a.reveal;
  const key = !reveal && a.mask ? a.mask : a.asset;
  return {
    elapsed,
    u,
    key,
    progress,
    depth: 1 / Math.max(0.6, d),
    x: s.x + (end.x - s.x) * v,
    clip: u === 1 ? end.clip : s.clip,
    reveal,
    // Use travelled distance for planted walk frames. Idle beats leave feet still.
    phase: a.rate * (s.clip === "walk" ? progress * a.duration : elapsed),
  };
}
export function gate(
  actions: Action[],
  at: number,
  opening = 0,
  openingSeconds = raise,
) {
  const tap = actions[0];
  const lifted = (t: number) => clamp(opening - t / openingSeconds);
  if (!tap || at < tap.time) return lifted(at);
  return clamp(lifted(tap.time) + (at - tap.time) / shut);
}
// The final guest must clear the threshold before the first threat hits it.
export function tapWindow(e: Encounter) {
  const threats = e.actors
    .filter((a) => a.danger)
    .sort((a, b) => a.start + a.duration - b.start - b.duration);
  if (!threats.length) return null;
  const first = threats[0];
  const start = Math.max(
    first.start + first.reveal * first.duration,
    ...e.actors.filter((a) => !a.danger).map((a) => a.start + a.duration),
  );
  const end = first.start + first.duration - shut * 0.85 * e.speed;
  return { first, start, end, seconds: Math.max(0, end - start) / e.speed };
}
export const length = (e: Encounter) =>
  Math.max(...e.actors.map((a) => a.start + a.duration));
export type Outcome = "safe" | "lost" | "repelled" | "killed";
export type Result = { a: Actor; at: number; outcome: Outcome };
export class EncounterRun {
  actions: Action[] = [];
  results: Result[] = [];
  cues: Cue[] = [];
  time = 0;
  failed?: Result;
  nextRoom?: number;
  stop = 0;
  constructor(
    public entry: Encounter,
    public speed = entry.speed,
    public flip = 1,
    public opening = 0,
    public room = 0,
    public gap = 2.1,
  ) {}
  get end() {
    return length(this.entry);
  }
  get barrier() {
    if (
      this.entry.actors.length &&
      !this.failed &&
      this.time >= this.end &&
      !this.actions.length
    )
      return clamp(((this.time - this.end) / this.speed - 0.4) / shut);
    return this.gateAt(this.time);
  }
  private gateAt(time: number) {
    return gate(
      this.actions,
      time / this.speed,
      this.opening,
      this.stop === 0 ? 0.64 : raise,
    );
  }
  tap(time: number) {
    this.seek(time);
    const at = this.time / this.speed;
    if (this.failed || this.actions.length > 0 || this.time >= this.end)
      return false;
    this.actions.push({ time: at });
    return true;
  }
  seek(time: number) {
    this.time = Math.max(0, time);
    const items = this.entry.actors
      .filter((a) => a.start + a.duration <= this.time)
      .sort((a, b) => a.start + a.duration - (b.start + b.duration));
    this.results = [];
    this.failed = undefined;
    for (const a of items) {
      const at = a.start + a.duration;
      const closed = this.gateAt(at) >= 0.85;
      const outcome = a.danger
        ? closed
          ? "repelled"
          : "killed"
        : closed
          ? "lost"
          : "safe";
      const result: Result = { at, a, outcome };
      this.results.push(result);
      if (outcome === "killed") {
        this.failed = result;
        break;
      }
    }
    this.cues = this.entry.events.filter(
      (c) =>
        c.at <= time &&
        (c.when === "always" ||
          (c.when === "closed") === this.gateAt(c.at) >= 0.85),
    );
  }
}
export type Tape = { seed: number; actions: Action[]; endless?: boolean };
export class Night {
  plan: ReturnType<typeof schedule>;
  index = 0;
  saved = 0;
  lastGuest?: string;
  lost = 0;
  start = 0;
  time = 0;
  run: EncounterRun;
  tape: Tape;
  end?: "dawn" | "lost" | "dead";
  constructor(
    private theme: Theme,
    seed: number,
    public endless = false,
  ) {
    this.tape = { seed, actions: [] };
    if (endless) this.tape.endless = true;
    this.plan = schedule(theme, seed);
    this.run = this.next(1);
  }
  get manifest() {
    return this.plan.reduce(
      (n, p) => n + p.e.actors.filter((a) => !a.danger).length,
      0,
    );
  }
  next(opening = 0) {
    if (this.endless && this.index === this.plan.length - 1)
      this.plan.push(
        ...schedule(
          this.theme,
          this.tape.seed,
          this.plan.length / stops,
          this.plan.slice(-stops).map((p) => p.e),
        ),
      );
    const p = this.plan[this.index];
    const guest = this.lastGuest;
    const e = p.source.actors.some((a) => a.returnGuest)
      ? {
          ...p.e,
          actors: p.e.actors.map((a, index) =>
            a.returnGuest &&
            guest &&
            a.path.every((step) =>
              Object.hasOwn(this.theme.assets[guest].clips, step.clip),
            )
              ? { ...a, mask: guest }
              : a.returnGuest
                ? { ...a, mask: p.source.actors[index].mask }
                : a,
          ),
        }
      : p.e;
    const run = new EncounterRun(e, p.speed, p.flip, opening, p.room, p.gap);
    run.stop = this.index % stops;
    run.nextRoom = this.plan[this.index + 1]?.room;
    return run;
  }
  get delta() {
    return this.time - this.start;
  }
  get totalSaved() {
    return this.saved + this.count("safe");
  }
  get totalLost() {
    return this.lost + this.count("lost");
  }
  count(kind: Outcome) {
    return this.run.results.filter((r) => r.outcome === kind).length;
  }
  tap(time: number) {
    this.update(time);
    if (this.end || !this.run.tap(this.delta * this.run.speed)) return false;
    this.tape.actions.push({ time: this.time });
    return true;
  }
  update(time: number) {
    if (this.end) return;
    this.time = Math.max(this.time, time);
    while (!this.end) {
      const r = this.run;
      r.seek(this.delta * r.speed);
      if (r.failed) {
        this.end = "dead";
        return;
      }
      if (this.totalLost >= 2) {
        this.end = "lost";
        return;
      }
      const length = r.end / r.speed + this.plan[this.index].gap;
      if (this.delta < length) return;
      if (this.index === this.plan.length - 1) {
        this.end = "dawn";
        return;
      }
      for (const result of r.results)
        if (result.outcome === "safe") this.lastGuest = result.a.asset;
      this.saved = this.totalSaved;
      this.lost = this.totalLost;
      this.index++;
      this.start += length;
      this.run = this.next(r.barrier);
    }
  }
}
export function replay(t: Theme, tape: Tape, time: number) {
  const night = new Night(t, tape.seed, tape.endless);
  for (const a of tape.actions) {
    if (a.time > time) break;
    night.tap(a.time);
  }
  night.update(time);
  return night;
}
