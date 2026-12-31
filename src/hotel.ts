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
export const hotel: Theme = parse({
  name: "Hotel Vesper",
  title: "Night Clerk",
  date: "October 31, 1978",
  background: "vesper.webp",
  barrier: "grille.webp",
  button: "bell.webp",
  ambient: "room.mp3",
  volume: 0.8,
  sounds: {},
  tint: "#fff5e8",
  accent: "#ffd487",
  light: 1,
  grain: 0.19,
  assets: {
    otis: sprite("otis"),
    porter: sprite("porter", 1.08, [0.127, 0.026]),
  },
  attacks: {
    grin: {
      image: "grin.webp",
      mode: "lunge",
      duration: 1.65,
      cue: "strike",
      line: "The bellhop kept a key to every room.",
    },
  },
  encounters: [
    visit(
      "Room Service",
      0,
      [arrival("porter", true, 6)],
      [cue(1, "knock", 0.5, -0.6), cue(3, "flicker")],
    ),
    visit("Jazz Club", 0, [arrival("otis", false, 5)]),
    visit("Last Call", 1, [
      arrival("otis", false, 4, -0.11),
      arrival("porter", true, 4.5, 0.11, 0.75),
    ]),
    visit(
      "Double Booking",
      1,
      [{ ...arrival("porter", true, 5), mask: "otis", reveal: 0.68 }],
      [cue(3.4, "cold")],
    ),
    visit("After Hours", 2, [
      arrival("porter", true, 4, 0.11),
      arrival("otis", false, 4.9, -0.11),
    ]),
    visit("Ballroom", 2, [arrival("otis", false, 4.3)], [cue(2, "phone")]),
  ],
});
