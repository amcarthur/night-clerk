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
  unlock() {
    if (this.ctx) {
      void this.ctx.resume().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : this.theme.volume;
    this.master.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    for (const [name, file] of Object.entries({
      ...this.theme.sounds,
      ambient: this.theme.ambient,
    })) {
      fetch(assetUrl(file))
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then((b) => {
          if (c.state === "closed") return;
          this.samples.set(name, b);
          if (name === "ambient") {
            const src = c.createBufferSource();
            src.buffer = b;
            src.loop = true;
            src.connect(this.master!);
            src.start();
          }
        })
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
  play(name: Effect, level = 1, pan = 0) {
    const c = this.ctx;
    if (!c || this.muted || c.state === "closed") return;
    const out = c.createStereoPanner();
    out.pan.value = clamp(pan, -1, 1);
    out.connect(this.master!);
    const sample = this.samples.get(name);
    if (sample) {
      const src = c.createBufferSource(),
        g = c.createGain();
      g.gain.value = level;
      src.buffer = sample;
      src.connect(g).connect(out);
      src.start();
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
      if (r !== this.last && r.opening && r.time < 0.4)
        this.play("knock", 0.32);
      this.last = r;
      this.since = -0.001;
    }
    const from = Math.max(r.time - 0.38, this.since);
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
          "step",
          0.13 + 0.58 * (now / a.duration) ** 2,
          position.x * 2 * r.flip,
        );
    }
    for (const res of r.results)
      if (res.at > from)
        this.play(
          res.outcome === "killed"
            ? this.theme.attacks[res.a.attack].cue
            : res.outcome === "repelled"
              ? "slam"
              : res.outcome,
        );
    this.since = r.time;
  }
  close() {
    void this.ctx?.close();
  }
}
