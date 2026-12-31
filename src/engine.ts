import type { Actor, Encounter, Theme, Cue } from "./content";
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(v, b));
export const shut = 0.22,
  raise = 0.16;
export type Action = { time: number; down: boolean };
export function random(seed: number) {
  return () => {
    let n = (seed += 0x6d2b79f5);
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
export function schedule(t: Theme, seed: number) {
  const rng = random(seed),
    used = new Set<Encounter>();
  return Array.from({ length: 12 }, (_, i) => {
    const hour = Math.floor(i / 2);
    const pool = t.encounters.filter((e) => e.min <= hour && e.weight);
    let set = pool.filter((e) => !used.has(e));
    if (!set.length) {
      used.clear();
      set = pool;
    }
    let ticket = rng() * set.reduce((n, e) => n + e.weight, 0);
    const e = set.find((e) => (ticket -= e.weight) <= 0) ?? set[0];
    used.add(e);
    return {
      e,
      speed: e.speed * (0.95 + hour * 0.055 + rng() * 0.09),
      gap: 0.75 + rng() * 1.1,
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
export function gate(actions: Action[], at: number) {
  let value = 0,
    down = false,
    prev = 0;
  for (const act of actions) {
    if (act.time > at) break;
    value = clamp(value + (act.time - prev) * (down ? 1 / shut : -1 / raise));
    down = act.down;
    prev = act.time;
  }
  return clamp(value + (at - prev) * (down ? 1 / shut : -1 / raise));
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
  constructor(
    public entry: Encounter,
    public speed = entry.speed,
    public flip = 1,
  ) {}
  get end() {
    return length(this.entry);
  }
  get barrier() {
    return gate(this.actions, this.time / this.speed);
  }
  input(time: number, down: boolean) {
    this.seek(time);
    if (!this.failed && (this.actions.at(-1)?.down ?? false) !== down)
      this.actions.push({ time: this.time / this.speed, down });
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
      const closed = gate(this.actions, at / this.speed) >= 0.85;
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
          (c.when === "closed") ===
            gate(this.actions, c.at / this.speed) >= 0.85),
    );
  }
}
export type Tape = { seed: number; actions: Action[] };
export class Night {
  plan: ReturnType<typeof schedule>;
  index = 0;
  saved = 0;
  lost = 0;
  start = 0;
  time = 0;
  down = false;
  run: EncounterRun;
  tape: Tape;
  end?: "dawn" | "lost" | "dead";
  constructor(theme: Theme, seed: number) {
    this.tape = { seed, actions: [] };
    this.plan = schedule(theme, seed);
    this.run = this.next();
  }
  next() {
    const p = this.plan[this.index];
    const run = new EncounterRun(p.e, p.speed, p.flip);
    if (this.down) run.actions.push({ time: -1, down: true });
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
  press(time: number, down: boolean) {
    this.update(time);
    if (this.end || down === this.down) return;
    this.tape.actions.push({ time, down });
    this.down = down;
    this.run.input(this.delta * this.run.speed, down);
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
      this.saved = this.totalSaved;
      this.lost = this.totalLost;
      this.index++;
      this.start += length;
      this.run = this.next();
    }
  }
}
export function replay(t: Theme, tape: Tape, time: number) {
  const night = new Night(t, tape.seed);
  for (const a of tape.actions) {
    if (a.time > time) break;
    night.press(a.time, a.down);
  }
  night.update(time);
  return night;
}
