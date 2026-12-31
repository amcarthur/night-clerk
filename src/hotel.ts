import clips from "./bank.json" with { type: "json" };
import {
  parse,
  type Actor,
  type Asset,
  type Theme,
  type Cue,
  type Encounter,
} from "./content";
export const sprite = (
  name: string,
  height = 1,
  eyes: [number, number] = [0.125, 0.031],
): Asset => ({
  src: name + ".webp",
  kind: "sprite",
  columns: 4,
  rows: 1,
  height,
  eyes,
  clips: {
    walk: { frames: [0, 1, 2, 3], fps: 4.4 },
    still: { frames: [1], fps: 1 },
    rush: { frames: [0, 1, 2, 3], fps: 7 },
    stutter: { frames: [0, 2, 1, 1, 3], fps: 7 },
  },
});
export const arrival = (
  asset: string,
  danger: boolean,
  duration: number,
  x = 0,
  start = 0,
): Actor => ({
  asset,
  danger,
  start,
  attack: "grin",
  distance: 6,
  rate: 1,
  reveal: 0.5,
  duration,
  path: [
    { at: 0, x, progress: 0, clip: "walk", ease: 0.76 },
    { at: 1, x, progress: 1, clip: "still", ease: 1 },
  ],
});
export const cue = (
  at: number,
  effect: Cue["effect"],
  duration = 0.5,
  pan = 0,
  level = 0.7,
  when: Cue["when"] = "always",
): Cue => ({ at, effect, pan, level, when, duration });
export const visit = (
  name: string,
  min: number,
  actors: Actor[],
  events: Cue[] = [],
  weight = 5,
): Encounter => ({ name, min, actors, events, weight, speed: 1 });
const guest = (id: string, duration = 5, x = 0, start = 0) =>
  arrival(id, false, duration, x, start);
const shade = (
  id: string,
  duration = 5,
  x = 0,
  start = 0,
  reveal = 0.49,
  mask?: string,
): Actor => ({
  ...arrival(id, true, duration, x, start),
  reveal,
  mask,
  attack: (
    {
      porter: "grin",
      porterrun: "grin",
      long: "button",
      climber: "crawl",
      veilwalk: "veil",
      lamp: "light",
      nestwalk: "nest",
    } as Record<string, string>
  )[id],
});
const linger = (a: Actor, retreat = false): Actor => ({
  ...a,
  path: [
    { ...a.path[0], ease: 0.9 },
    {
      at: 0.4,
      x: a.path[0].x,
      progress: 0.65,
      clip: retreat ? "stutter" : "still",
      ease: 1,
    },
    {
      at: 0.66,
      x: a.path[0].x,
      progress: retreat ? 0.38 : 0.65,
      clip: a.danger ? "rush" : "walk",
      ease: retreat ? 1.13 : 0.86,
    },
    a.path.at(-1)!,
  ],
});
// Zone order follows the lift shaft. A shuffled wing cannot move a ballroom into the guest tower.
const zones: [number, string, Cue["effect"]?][][] = [
  [
    [20, "Roof Garden", "water"],
    [31, "Sky Bar", "jazz"],
  ],
  [
    [28, "Penthouse"],
    [29, "Executive Club", "jazz"],
    [30, "Sky Restaurant", "jazz"],
    [12, "Royal Suite"],
  ],
  [
    [0, "Grand Suites"],
    [32, "Peacock Wing"],
    [33, "West Wing"],
    [34, "Regency Suites"],
    [35, "Blue Suites"],
    [36, "Garden Wing"],
    [37, "Honeymoon Suites"],
    [38, "Fire Damaged Wing", "pipes"],
    [39, "Mirror Suites"],
  ],
  [
    [24, "Skybridge", "water"],
    [13, "Winter Garden", "water"],
  ],
  [
    [1, "Indoor Pool", "water"],
    [17, "Steam Baths", "water"],
    [42, "Health Club", "pipes"],
  ],
  [
    [2, "Laundry", "pipes"],
    [40, "Linen Service", "pipes"],
  ],
  [
    [3, "Ballroom", "jazz"],
    [4, "Wedding Banquet", "jazz"],
    [5, "Banquet Kitchen", "pipes"],
    [9, "Cocktail Lounge", "jazz"],
    [41, "Conference Hall"],
  ],
  [
    [25, "Bell Service"],
    [43, "Mezzanine"],
  ],
  [[7, "Grand Lobby"]],
];
const route = [1, 3, 9, 1, 3, 2, 4, 1, 1].flatMap((count, zone) =>
  Array<number>(count).fill(zone),
);
// Seconds of headroom after identity and the last boarding, before travel time is deducted.
const tiers = [
  ["Penthouse", 1.98, "ada", "porter", "finn", "veilwalk"],
  ["Suites", 1.37, "iris", "porterrun", "june", "long"],
  ["Guests", 1.08, "otis", "long", "ada", "nestwalk"],
  ["Staff", 0.86, "june", "nestwalk", "iris", "lamp"],
  ["Service", 0.71, "ada", "lamp", "otis", "porterrun"],
  ["Ground", 0.595, "iris", "veilwalk", "finn", "long"],
] as const;
function chapter(
  [wing, margin, lead, hunter, second, shadow]: (typeof tiers)[number],
  level: number,
) {
  const impact = 6.15 - level * 0.135;
  const board = impact - margin;
  const save = (id = lead as string, x = -0.135, at = board, delay = 0.37) =>
    guest(id, at - delay, x, delay);
  function charge(
    id: string,
    x: number,
    mask: string,
    at = impact,
    slack: number = margin,
    delay = 0.38,
  ) {
    const duration = at - delay;
    const a = shade(id, duration, x, delay, 1 - slack / duration, mask);
    a.distance = 5;
    a.path = [
      { ...a.path[0], ease: 0.91 },
      { at: a.reveal, x: x + 0.048, progress: 0.67, clip: "rush", ease: 1.35 },
      { ...a.path[1], clip: "rush" },
    ];
    return a;
  }
  function side(
    id: string,
    x: number,
    at = impact,
    hostile = true,
    slack: number = margin,
  ) {
    const duration = slack + 0.34;
    const a = hostile
      ? shade(id, duration, x, at - duration, 0.34 / duration)
      : guest(id, duration, x, at - duration);
    a.origin = x < 0 ? "left" : "right";
    a.distance = 2.42;
    a.path[0] = { ...a.path[0], ease: 1.26, clip: "rush" };
    return a;
  }
  const hinge = (a: Actor) =>
    cue(a.start - 0.22, "hinge", 0.5, a.origin === "left" ? -0.9 : 0.9, 0.71);
  const door = side("porterrun", 0.115);
  const breakIn = side(hunter, -0.09, impact, true, margin + 0.07);
  const runner = side(
    "finnrun",
    0.08,
    impact - 0.46,
    false,
    Math.max(1, margin),
  );
  const ceiling: Actor = {
    ...shade(
      "climber",
      margin + 0.18,
      0.12,
      board - 0.18,
      0.18 / (margin + 0.18),
    ),
    distance: 2.67,
    origin: "ceiling",
  };
  const mimic = charge(shadow, 0.13, second);
  const jitter = cue(board - 0.11, "flicker", 0.23, 0, 0.63);
  const falseAlarm = save("finnrun", 0, impact - 0.19, 1.23);
  falseAlarm.path[0].clip = "rush";
  const listener = linger(charge(hunter, 0, second), level % 2 === 0);
  listener.path[2].at = listener.reveal;
  listener.path[1].at = listener.reveal * 0.62;
  const turncoat = charge(shadow, 0, lead, impact, margin + 0.1, 0.93);
  const interruption = side(
    "climber",
    0.08,
    impact + 0.61,
    true,
    margin + 0.21,
  );
  const make = (
    name: string,
    actors: Actor[],
    events: Cue[] = [],
    weight = 5,
  ) => visit(wing + " - " + name, level, actors, events, weight);
  return [
    make("Sprinter", [charge("porterrun", 0, "finn")], [jitter]),
    make(
      "Listener",
      [listener],
      [cue(2, "knock", 0.56, -0.5), cue(2.8, "blackout", 0.42)],
    ),
    make(
      "Return",
      [{ ...turncoat, returnGuest: true }],
      [cue(1.7, "breath", 1, 0.48), jitter],
      3,
    ),
    make(
      "Interruption",
      [breakIn, interruption],
      [hinge(breakIn), cue(2.3, "phone", 0.8, 0.6)],
      level ? 5 : 1,
    ),
    make(
      "Ceiling Guest",
      [ceiling],
      [
        cue(ceiling.start - 0.1, "knock", 0.48),
        cue(board - 0.21, "warp", 0.45),
      ],
      2,
    ),
    make(
      "Lights Out",
      [charge("lamp", 0, "june", impact - 0.4, margin + 0.02, 0.27)],
      [cue(board - 1.37, "blackout", 0.78), cue(board - 0.43, "flash", 0.25)],
      1,
    ),
    make("Late Arrival", [save(), door], [hinge(door)]),
    make("False Alarm", [falseAlarm], [jitter, cue(2, "breath", 1, 0.47)]),
    make("Impostor", [save(), mimic], [cue(1.9, "cold", 1.8)]),
    make("Escape Route", [runner], [hinge(runner), cue(1.7, "phone")], 3),
    make(
      "Mimic",
      [save(second), charge(hunter, 0.13, second, impact, margin + 0.13, 0.48)],
      [jitter],
    ),
    make(
      "Wake Up Call",
      [linger(save(lead, 0, impact - 0.27))],
      [cue(1.52, "phone"), cue(2.1, "knock")],
      4,
    ),
    make(
      "Blind Spot",
      [save(), ceiling],
      [cue(ceiling.start, "knock", 0.35, -0.3)],
      2,
    ),
    make(
      "Hitchhiker",
      [save(), charge("nestwalk", 0.127, second), interruption],
      [cue(1, "moths", 3), hinge(interruption)],
      2,
    ),
    make(
      "Overtime",
      [
        save(),
        save(second, 0.134, board - 0.72, 0.12),
        charge("porterrun", 0, "otis", impact, margin, 0.8),
      ],
      [cue(1.1, "clock"), jitter],
    ),
    make(
      "Honeymoon",
      [save(second, 0.137, impact - 0.24), save(lead, -0.135, board - 0.26)],
      [cue(1.26, "cold", 1)],
    ),
    make(
      "Last Dance",
      [save(lead, 0.13, board - 0.82, 0.16), save(second, -0.13), door],
      [hinge(door), cue(1.9, "moths", 2)],
      3,
    ),
  ];
}
export const hotel: Theme = parse({
  name: "Hotel Vesper",
  swarm: "emperor",
  title: "The Night Porter",
  date: "October 31, 1978",
  background: "landing0.webp",
  cabin: "cabin.webp",
  dial: true,
  barrier: "liftgate.webp",
  button: "bell.webp",
  threshold: 0.9,
  bank: { file: "lift.mp3", clips },
  cover: [
    "Let guests board. Watch for impostors.",
    "Tap once to ",
    "close the gate.",
  ],
  opening: "The gate locks until the next floor.",
  control: "Close",
  route,
  landings: zones.flatMap((ls, zone) =>
    ls.map(([i, name, ambience]) => ({
      zone,
      name,
      image: "landing" + i + ".webp",
      ambience,
    })),
  ),
  ambient: "room.mp3",
  volume: 0.8,
  sounds: {},
  tint: "#fff5e8",
  accent: "#ffd487",
  light: 1,
  grain: 0.19,
  assets: {
    climber: sprite("climber", 0.85),
    porterrun: sprite("porterrun", 0.94),
    finnrun: sprite("finnrun", 0.9),
    otis: sprite("otis"),
    ada: sprite("ada", 0.93),
    iris: sprite("iris", 0.93),
    june: sprite("june", 0.97),
    finn: sprite("finn", 1.02),
    veilwalk: sprite("veilwalk", 1.05, [0.166, 0.022]),
    nestwalk: sprite("nestwalk", 1.08, [0.127, 0.024]),
    long: sprite("long", 1.14, [0.06, 0.019]),
    lamp: sprite("lamp", 1.07, [0.156, 0.018]),
    emperor: {
      src: "emperor.glb",
      kind: "glb",
      height: 0.27,
      eyes: [0.5, 0.02],
      columns: 1,
      rows: 1,
      clips: { flight: { frames: [0], fps: 24 } },
    },
    porter: sprite("porter", 1.08, [0.127, 0.026]),
  },
  attacks: {
    crawl: {
      image: "crawlend.webp",
      mode: "lunge",
      duration: 1.9,
      cue: "bellow",
      line: "You forgot to look up.",
    },
    nest: {
      image: "nest.webp",
      mode: "swarm",
      duration: 2.1,
      cue: "hiss",
      line: "By morning the moths had eaten through the cables.",
    },
    veil: {
      image: "veil.webp",
      mode: "blink",
      duration: 2.35,
      cue: "shriek",
      line: "She had been waiting for someone to lift the veil.",
    },
    button: {
      image: "endlong.webp",
      mode: "lunge",
      duration: 1.75,
      cue: "bellow",
      line: "He found two more buttons for his coat.",
    },
    light: {
      image: "endlamp.webp",
      mode: "blink",
      duration: 1.91,
      cue: "static",
      line: "Another light came on in the east wing.",
    },
    grin: {
      image: "grin.webp",
      mode: "lunge",
      duration: 1.65,
      cue: "strike",
      line: "The bellhop kept a key to every room.",
    },
  },
  encounters: tiers.flatMap(chapter),
});
