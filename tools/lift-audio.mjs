import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
// Each strip is [source, trim, rate, gain, delay, pan, optional duration].
const body = ["crash", 0.59, 0.71, 0.86],
  bolt = ["shut", 0.88, 0.82, 0.66],
  rattles = ["claws", 0.39, 0.89, 0.88],
  thud = ["hinge", 1.09, 0.74, 0.75];
const scenes = {
  slam: [
    0.77,
    ["shut", 0.62, 1.64, 0.85],
    ["claws", 0.38, 1.32, 0.45, 0, 0, 0.3],
    ["hinge", 1.09, 0.88, 0.53, 0.15],
  ],
  release: [0.63, ["shut", 0.62, 0.93, 0.38], ["skitter", 0.6, 1.62, 0.82]],
  crash: [
    1.9,
    body,
    ["crash", 0.59, 1.08, 0.66, 0.048, 0.36],
    thud,
    ["claws", 0.95, 1.17, 0.69, 0.15, -0.5],
  ],
  batter: [
    2.05,
    rattles,
    body,
    ["hinge", 1.09, 0.59, 0.61, 0.34],
    ["shut", 0.88, 0.82, 0.61, 0.74, 0.23],
  ],
  scrape: [
    1.95,
    thud,
    ["claws", 0.4, 0.55, 0.84, 0.03, 0.35],
    ["wail", 0.56, 0.52, 0.2, 0.13, -0.5],
    ["crash", 0.59, 0.91, 0.53],
  ],
  pound: [
    1.83,
    thud,
    bolt,
    ["crash", 0.59, 0.49, 0.91, 0.05],
    ["snarl", 1.32, 0.68, 0.31, 0.18, -0.39],
  ],
  wings: [
    2,
    body,
    ["skitter", 0.3, 0.69, 2, 0.11],
    ["claws", 0.39, 1.3, 0.7, 0.52],
  ],
  strike: [
    1.67,
    thud,
    ["snarl", 0.12, 0.87, 0.88],
    ["wail", 0.25, 0.45, 0.34, 0.07, 0.2],
  ],
  shriek: [
    2.16,
    ["wail", 0.05, 0.79, 0.66, 0.27],
    ["snarl", 0.13, 0.57, 0.55, 0.25],
    ["hinge", 1.08, 0.58, 0.89, 0.28],
  ],
  hiss: [
    2.2,
    ["skitter", 0.24, 1.2, 4],
    ["snarl", 1.12, 0.81, 0.65, 0.24],
    ["wail", 0.32, 1.11, 0.41, 0.08, -0.38],
  ],
  bellow: [
    1.82,
    ["snarl", 0.11, 0.55, 0.85],
    ["crash", 0.59, 0.53, 0.89],
    ["snarl", 1.09, 1.31, 0.26, 0.34, 0.6],
  ],
  static: [
    1.83,
    ["wail", 0.2, 0.54, 0.68, 0.24],
    ["skitter", 0.23, 1.8, 2.4, 0.16],
    ["shut", 0.87, 0.53, 0.86],
  ],
  step: [0.37, ["feet", 0.009, 0.92, 1.21]],
  heel: [0.35, ["feet", 0.85, 1.04, 0.94]],
  hinge: [1.14, ["hinge", 0.81, 0.91, 0.81], ["shut", 0.62, 0.7, 0.32]],
  motor: [
    1.7,
    ["motor", 0.31, 1.4, 0.64],
    ["pipes", 1, 0.72, 0.59],
    ["motor", 2.72, 1.23, 0.51, 0.24],
  ],
  bell: [1.68, ["chime", 0.01, 0.71, 5.5], ["chime", 0.007, 0.47, 2, 0.037]],
  water: [7.8, ["water", 0.02, 1, 5]],
  pipes: [7.8, ["pipes", 0.2, 1, 0.45]],
  jazz: [9.7, ["jazz", 0.02, 0.94, 0.24]],
};
let time = 0.15,
  tracks = "";
const bank = {};
for (const [id, [duration, ...layers]] of Object.entries(scenes)) {
  bank[id] = [+time.toFixed(3), duration];
  for (const [
    key,
    start,
    rate,
    gain,
    delay = 0,
    pan = 0,
    len = duration - delay,
  ] of layers)
    tracks += `
 <TRACK
 NAME "${id} / ${key}"
 VOLPAN 1 ${pan} -1 -1 1
 <ITEM
 POSITION ${time + delay}
 LENGTH ${len}
 FADEIN 1 ${duration > 5 ? 0.28 : 0.003} 0 1 0 0 0
 FADEOUT 1 ${Math.min(len * 0.3, duration > 5 ? 1 : 0.39)} 0 1 0 0 0
 VOLPAN ${gain} 0 1 -1
 SOFFS ${start}
 PLAYRATE ${rate} 0 0 -1 0 0.0025
 <SOURCE WAVE
 FILE "foley/${key}.wav"
 >
 >
 >`;
  time += duration + 0.12;
}
writeFileSync("src/bank.json", JSON.stringify(bank, null, 2) + "\n");
writeFileSync(
  "art/Effects.rpp",
  `<REAPER_PROJECT 0.1 "7.0/x64" 0
 SAMPLERATE 48000 0 0
 RENDER_FILE "${resolve("art")}"
 RENDER_PATTERN Hits
 RENDER_RANGE 1 0 ${time} 18 1000
 RENDER_FMT 0 2 0
 <RENDER_CFG
 ZXZhdyEAAA==
 >
 ${tracks}
>`,
);
