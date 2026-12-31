import { pose, clamp } from "./engine";
import { assetUrl, type Effect, type Theme } from "./content";
import type { EncounterRun } from "./engine";
export class Sound {
  ctx?: AudioContext;
  master?: GainNode;
  noise?: AudioBuffer;
  samples = new Map<string, AudioBuffer>();
  muted = false;
  last?: EncounterRun;
  since = -1;
  constructor(public theme: Theme) {}
  private paused = false;
  private resumePending = false;
  pause() {
    this.paused = true;
    const c = this.ctx;
    if (c && c.state !== "closed") void c.suspend().catch(() => {});
  }
  restore(fresh = false) {
    this.paused = false;
    if (fresh || this.ctx?.state === "closed") {
      this.unlock(true);
      return;
    }
    this.resume();
  }
  // A resume request outside a gesture can stay pending on mobile. Never
  // block another attempt inside touchend while waiting for its promise.
  private resume() {
    const c = this.ctx;
    if (!c || this.paused || document.hidden || c.state === "closed") return;
    this.resumePending = true;
    void c
      .resume()
      .catch(() => {})
      .finally(() => {
        if (c === this.ctx) this.resumePending = false;
      });
  }
  unlock(fresh = false) {
    if (this.paused || !window.AudioContext) return;
    const old = this.ctx;
    if (old && !fresh && old.state !== "closed") {
      if (old.state !== "running") this.resume();
      return;
    }
    let c: AudioContext;
    try {
      c = new AudioContext();
    } catch {
      this.resume();
      return;
    }
    this.close();
    this.ctx = c;
    this.resumePending = false;
    c.onstatechange = () => {
      if (c === this.ctx && c.state !== "running" && !this.resumePending)
        this.resume();
    };
    if (c.state !== "running") this.resume();
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : this.theme.volume;
    this.master.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    for (const [name, file] of Object.entries({
      ...this.theme.sounds,
      ambient: this.theme.ambient,
      ...(this.theme.bank ? { bank: this.theme.bank.file } : {}),
    })) {
      const attach = (b: AudioBuffer) => {
        if (c !== this.ctx || c.state === "closed") return;
        this.samples.set(name, b);
        if (name === "bank" && this.last && (fresh || this.last.time < 2))
          this.landing(this.last);
        if (name === "ambient") {
          const src = c.createBufferSource();
          src.buffer = b;
          src.loop = true;
          src.connect(this.master!);
          src.start();
        }
      };
      const cached = this.samples.get(name);
      if (cached) {
        attach(cached);
        continue;
      }
      fetch(assetUrl(file))
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then(attach)
        .catch(() => console.warn("Could not decode " + name));
    }
  }
  volume(mute: boolean) {
    this.muted = mute;
    if (this.ctx)
      this.master!.gain.setTargetAtTime(
        mute ? 0 : this.theme.volume,
        this.ctx.currentTime,
        0.018,
      );
  }
  landing(r: EncounterRun) {
    const tone = this.theme.landings[r.room]?.ambience;
    if (tone && r.end > r.time)
      this.play(tone, 0.53, 0, 1, (r.end - r.time) / r.speed);
  }
  play(name: Effect, level = 1, pan = 0, rate = 1, duration = 0) {
    const c = this.ctx;
    if (!c || this.paused || this.muted || c.state === "closed") return;
    const out = c.createStereoPanner();
    out.pan.value = clamp(pan, -1, 1);
    out.connect(this.master!);
    const slice = this.theme.bank?.clips[name];
    const sample =
      this.samples.get(name) ?? (slice ? this.samples.get("bank") : undefined);
    if (sample) {
      const src = c.createBufferSource(),
        g = c.createGain();
      g.gain.value = level;
      src.buffer = sample;
      src.connect(g).connect(out);
      src.playbackRate.value = rate;
      if (slice && sample === this.samples.get("bank")) {
        const len = Math.min(slice[1], duration || Infinity);
        if (duration)
          g.gain.setTargetAtTime(
            0,
            c.currentTime + Math.max(0, len - 0.72),
            0.16,
          );
        src.start(0, slice[0], len);
      } else src.start();
      return;
    }
    function envelope(dur: number, vol: number, delay: number, rise = 0.005) {
      const g = c!.createGain(),
        t = c!.currentTime + delay;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * level, t + rise);
      g.gain.exponentialRampToValueAtTime(0.00001, t + rise + dur);
      g.connect(out);
      return { g, t };
    }
    function hit(
      hz: number,
      end: number,
      dur: number,
      vol: number,
      delay = 0,
      type: OscillatorType = "sine",
    ) {
      const osc = c!.createOscillator(),
        { t, g } = envelope(dur, vol, delay);
      osc.type = type;
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(end, t + dur);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    const air = (
      freq: number,
      dur: number,
      vol: number,
      rise = 0.008,
      delay = 0,
    ) => {
      const src = c.createBufferSource(),
        bp = c.createBiquadFilter(),
        { t, g } = envelope(dur, vol, delay, rise);
      src.buffer = this.noise!;
      bp.type = "bandpass";
      bp.frequency.value = freq;
      bp.Q.value = 1.6;
      src.connect(bp).connect(g);
      src.start(t);
      src.stop(t + dur + rise + 0.016);
    };
    switch (name) {
      case "bell":
      case "safe":
      case "clock": {
        const f = name === "bell" ? 1180 : name === "safe" ? 860 : 430;
        hit(f, f - 2, 2.1, 0.111);
        hit(f * 1.008, f, 1.29, 0.061);
        hit(f * 2.32, f * 2.31, 0.68, 0.031);
        air(3900, 0.055, 0.08);
        break;
      }
      case "phone":
        for (let i = 0; i < 12; i++) {
          hit(985, 975, 0.105, 0.062, i * 0.057);
          hit(1366, 1360, 0.08, 0.065, i * 0.057);
        }
        break;
      case "step":
      case "knock":
        hit(149, 59, 0.245, 0.21);
        air(480, 0.26, 0.31);
        if (name === "knock") hit(244, 120, 0.26, 0.24, 0.24);
        break;
      case "slam":
        air(1700, 0.49, 0.39);
        for (let i = 0; i < 5; i++)
          hit(505 - i * 85, 78, 0.19, 0.13, i * 0.039, "triangle");
        hit(110, 32, 0.69, 0.43, 0.17);
        break;
      case "strike":
      case "hiss":
        air(name === "strike" ? 790 : 3400, 1.48, 0.63, 0.033);
        hit(128, 24, 1.48, 0.3);
        hit(714, 51, 1, 0.105, 0.08, "sawtooth");
        hit(53, 69, 1.8, 0.29);
        break;
      case "lost":
        hit(246, 48, 1.62, 0.18, 0, "triangle");
        air(520, 0.9, 0.18, 0.29);
        break;
      case "breath":
      case "cold":
      case "warp":
        air(750, 1.16, 0.23, 0.42);
        hit(86, 40, 1.4, 0.068);
        break;
      default:
        air(3500, 0.13, 0.12);
        hit(115, 50, 0.36, 0.1);
    }
  }
  sync(r: EncounterRun) {
    if (r !== this.last || r.time < this.since) {
      if (r.time < 0.4) {
        this.landing(r);
        if (r.opening) {
          this.play("release", 0.83);
          this.play("bell", 0.47, 0, 0.97 + (r.room % 5) * 0.015);
        }
      }
      this.last = r;
      this.since = -0.001;
    }
    const from = Math.max(r.time - 0.38, this.since);
    if (!r.failed) {
      if (
        !r.actions.length &&
        from < r.end + 0.4 * r.speed &&
        r.time >= r.end + 0.4 * r.speed
      )
        this.play("slam", 0.63);
      if (from < r.end + 0.57 * r.speed && r.time >= r.end + 0.57 * r.speed)
        this.play("motor", 0.57, 0, 1.05);
    }
    for (const c of r.cues)
      if (c.at > from) this.play(c.effect, c.level, c.pan * r.flip);
    for (const a of r.entry.actors) {
      const now = r.time - a.start,
        position = pose(a, r.time),
        freq = this.theme.assets[position.key].clips[position.clip].fps / 2;
      if (
        now > 0 &&
        now < a.duration &&
        position.clip !== "still" &&
        Math.floor(position.phase * freq) !==
          Math.floor(pose(a, from).phase * freq)
      )
        this.play(
          Math.floor(position.phase * freq) % 2 && this.theme.bank?.clips.heel
            ? "heel"
            : "step",
          0.18 + 0.55 * (now / a.duration) ** 2,
          (position.x * 2 +
            (a.origin === "left" ? -0.74 : a.origin === "right" ? 0.74 : 0) *
              (1 - position.u)) *
            r.flip,
          0.82 + position.depth * 0.23,
        );
    }
    for (const res of r.results)
      if (
        res.at > from ||
        (res.outcome === "killed" && res.at > this.since && this.since >= 0)
      )
        this.play(
          res.outcome === "killed"
            ? this.theme.attacks[res.a.attack].cue
            : res.outcome === "repelled"
              ? this.theme.bank
                ? res.a.attack === "nest"
                  ? "wings"
                  : (["crash", "scrape", "batter", "pound", "wings"] as const)[
                      (r.room + r.entry.actors.indexOf(res.a)) % 5
                    ]
                : "slam"
              : res.outcome,
          res.outcome === "safe" ? 0.5 : 1,
          0,
          0.92 + (r.room % 6) * 0.03,
        );
    this.since = r.time;
  }
  close() {
    const c = this.ctx;
    if (!c) return;
    this.ctx = undefined;
    c.onstatechange = null;
    this.master?.disconnect();
    if (c.state !== "closed") void c.close().catch(() => {});
  }
}
