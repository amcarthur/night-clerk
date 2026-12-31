import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
const project = `<REAPER_PROJECT 0.1 "7.0/x64" 0
  SAMPLERATE 48000 0 0
  RENDER_FILE "${resolve("art")}"
  RENDER_PATTERN Vesper
  RENDER_RANGE 1 0 22 18 1000
  RENDER_FMT 0 2 0
  <RENDER_CFG
    ZXZhdyEAAA==
  >
${[
  ["The storm", 0, 24, 0, 1, 10, 0],
  ["Under the floor", 0, 22, 6, 0.68, 5, -0.3],
  ["The next hour", 19, 4, 0, 1, 10, 0],
]
  .map(
    ([name, at, len, start, rate, gain, pan], i) => `  <TRACK
    NAME "${name}"
    VOLPAN 1 ${pan} -1 -1 1
    <ITEM
      POSITION ${at}
      LENGTH ${len}
      FADEIN 1 ${i === 2 ? 3 : 1} 0 1 0 0 0
      FADEOUT 1 ${i === 2 ? 0 : 4} 0 1 0 0 0
      VOLPAN ${gain} 0 1 -1
      SOFFS ${start}
      PLAYRATE ${rate} 0 0 -1 0 0.0025
      <SOURCE WAVE
        FILE "room.wav"
      >
    >
  >`,
  )
  .join("\n")}
>`;
writeFileSync("art/Storm.rpp", project);
