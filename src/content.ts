import { z } from "zod";

const ratio = z.number().min(0).max(1);
const id = z
  .string()
  .regex(/^[\w -]+$/)
  .min(1)
  .max(64);
const path = z
  .string()
  .min(1)
  .refine(
    (s) =>
      /^(https:\/\/|blob:|data:(image|model|audio|application)\/|[.\w-]+(\/|$))/.test(
        s,
      ) && !s.includes(".."),
    "Use a local asset or HTTPS URL",
  );
const clip = z.object({
  frames: z.array(z.int().min(0)).min(1),
  fps: z.number().positive().max(120),
});
export const assetSchema = z.object({
  src: path,
  kind: z.enum(["sprite", "glb"]),
  throughGate: z
    .object({
      frame: z.int().nonnegative(),
      outline: z
        .array(z.tuple([ratio, ratio]))
        .min(3)
        .max(128),
    })
    .optional(),
  columns: z.int().min(1).max(64),
  rows: z.int().min(1).max(64),
  clips: z
    .record(id, clip)
    .refine((v) => Object.keys(v).length > 0, "At least one clip is required"),
  eyes: z.tuple([ratio, ratio]),
  height: z.number().min(0.1).max(3),
});
const step = z.object({
  at: ratio,
  x: z.number().min(-2).max(2),
  progress: z.number().min(-1).max(1.5),
  ease: z.number().min(0.15).max(6),
  clip: id,
});
const actor = z
  .object({
    asset: id,
    mask: id.optional(),
    origin: z.enum(["hall", "left", "right", "ceiling"]).optional(),
    returnGuest: z.boolean().optional(),
    danger: z.boolean(),
    start: z.number().min(0).max(60),
    duration: z.number().min(0.6).max(60),
    distance: z.number().min(1.1).max(40),
    rate: z.number().min(0).max(10),
    reveal: ratio,
    attack: id,
    path: z.array(step).min(2).max(60),
  })
  .superRefine((a, ctx) => {
    if (
      a.path[0].at !== 0 ||
      a.path.at(-1)?.at !== 1 ||
      a.path.some((p, i) => i > 0 && p.at <= a.path[i - 1].at)
    )
      ctx.addIssue({
        code: "custom",
        message: "Path must increase strictly from 0 to 1",
      });
  });
export const effects = [
  "moths",
  "flicker",
  "blackout",
  "phone",
  "knock",
  "breath",
  "warp",
  "flash",
  "cold",
  "bell",
  "step",
  "slam",
  "safe",
  "lost",
  "strike",
  "hiss",
  "clock",
  "crash",
  "batter",
  "pound",
  "scrape",
  "wings",
  "release",
  "motor",
  "heel",
  "hinge",
  "shriek",
  "bellow",
  "static",
  "water",
  "pipes",
  "jazz",
] as const;
const event = z.object({
  at: z.number().min(0).max(120),
  effect: z.enum(effects),
  when: z.enum(["always", "open", "closed"]),
  pan: z.number().min(-1).max(1),
  level: ratio,
  duration: z.number().positive().max(20),
});
const entry = z.object({
  name: id,
  weight: z.number().min(0).max(100),
  min: z.int().min(0).max(5),
  speed: z.number().min(0.25).max(3),
  actors: z.array(actor).min(1).max(8),
  events: z.array(event).max(100),
});
const attack = z.object({
  image: path,
  mode: z.enum(["lunge", "blink", "swarm"]),
  duration: z.number().min(0.4).max(8),
  cue: z.enum(effects),
  line: z.string().max(140),
});
export const themeSchema = z
  .object({
    name: id,
    title: z.string().min(1).max(28),
    date: z.string().max(40),
    background: path,
    cabin: path.optional(),
    shaft: path.optional(),
    fascia: path.optional(),
    detail: z.record(z.string(), path).optional(),
    dial: z.boolean().optional(),
    route: z.array(z.number().int().min(0).max(24)).length(25).optional(),
    landings: z
      .array(
        z.object({
          name: id,
          image: path,
          zone: z.number().int().min(0).max(24).default(0),
          ambience: z.enum(effects).optional(),
          portal: z
            .object({
              x: ratio,
              y: ratio,
              width: ratio,
              height: ratio,
              leaves: z.boolean().optional(),
              glass: z.boolean().optional(),
            })
            .refine(
              (p) =>
                p.width > 0 &&
                p.height > 0 &&
                p.x >= p.width * 0.5 &&
                p.x + p.width * 0.5 <= 1 &&
                p.y >= p.height,
              "Door must fit the image",
            )
            .optional(),
        }),
      )
      .max(80)
      .default([]),
    bank: z
      .object({
        file: path,
        clips: z.partialRecord(
          z.enum(effects),
          z.tuple([z.number().nonnegative(), z.number().positive()]),
        ),
      })
      .optional(),
    barrier: path,
    button: path,
    ambient: path,
    light: z.number().min(0.1).max(2),
    grain: ratio,
    tint: z.string().regex(/^#[a-f\d]{6}$/i),
    accent: z.string().regex(/^#[a-f\d]{6}$/i),
    volume: ratio,
    phone: z.tuple([z.number(), z.number(), ratio, ratio]).optional(),
    lights: z
      .array(z.tuple([z.number(), z.number(), ratio]))
      .max(32)
      .default([]),
    threshold: z.number().min(0.45).max(0.95).default(0.746),
    swarm: id.optional(),
    cover: z
      .tuple([z.string().max(64), z.string().max(48), z.string().max(48)])
      .default(["Let the living in.", "Close the gate to ", "bar the dead."]),
    opening: z
      .string()
      .max(54)
      .default("Let guests board. Watch for impostors."),
    control: z.string().max(24).default("Tap to close"),
    sounds: z.partialRecord(z.enum(effects), path),
    assets: z.record(id, assetSchema),
    attacks: z.record(id, attack),
    casting: z
      .record(
        id,
        z.object({
          limit: z.int().min(0).max(25),
          spacing: z.int().min(0).max(24),
          alternates: z.array(z.object({ asset: id, attack: id })).min(1),
        }),
      )
      .optional(),
    encounters: z.array(entry).min(1).max(500),
  })
  .superRefine((t, c) => {
    const bad = (message: string) => c.addIssue({ code: "custom", message });
    if (!t.encounters.some((e) => !e.min && e.weight))
      bad("No opening encounter");
    if (t.route)
      for (const zone of new Set(t.route)) {
        if (
          t.route.filter((z) => z === zone).length >
          t.landings.filter((l) => l.zone === zone).length
        )
          bad("Missing landing in zone " + zone);
      }
    if (t.swarm && t.assets[t.swarm]?.kind !== "glb")
      bad("Swarm needs a rigged model");
    if (!Object.keys(t.assets).length) bad("Missing cast");
    for (const [n, a] of Object.entries(t.assets))
      for (const clip of Object.values(a.clips))
        if (clip.frames.some((f) => f >= a.columns * a.rows))
          bad(n + ": frame outside atlas");
    for (const [key, rule] of Object.entries(t.casting ?? {})) {
      if (!Object.hasOwn(t.attacks, key)) bad("Unknown casting group " + key);
      for (const alt of rule.alternates) {
        if (
          !Object.hasOwn(t.assets, alt.asset) ||
          !Object.hasOwn(t.attacks, alt.attack)
        )
          bad("Unknown alternate " + alt.asset + " / " + alt.attack);
        if (Object.hasOwn(t.casting!, alt.attack))
          bad("Alternate must have an unrestricted attack");
      }
    }
    for (const e of t.encounters)
      for (const a of e.actors) {
        if (!Object.hasOwn(t.attacks, a.attack))
          bad(e.name + ": unknown attack " + a.attack);
        const alternates = a.danger
          ? (t.casting?.[a.attack]?.alternates ?? [])
          : [];
        for (const key of [
          a.asset,
          ...(a.mask ? [a.mask] : []),
          ...alternates.map((v) => v.asset),
        ]) {
          if (!Object.hasOwn(t.assets, key)) {
            bad(e.name + ": missing asset " + key);
            continue;
          }
          for (const p of a.path)
            if (!Object.hasOwn(t.assets[key].clips, p.clip))
              bad(key + ": missing clip " + p.clip);
        }
      }
  });
export type Theme = z.infer<typeof themeSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Encounter = z.infer<typeof entry>;
export type Actor = z.infer<typeof actor>;
export type Cue = z.infer<typeof event>;
export type Effect = Cue["effect"];
export const parse = (json: unknown) => themeSchema.parse(json);
export function assetUrl(path: string) {
  if (/^(https:|blob:|data:)/.test(path)) return path;
  const base = import.meta.env.VITE_ASSET_BASE || import.meta.env.BASE_URL;
  return base.replace(/\/?$/, "/") + path;
}
