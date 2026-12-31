import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("captures", { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 760 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await p.goto("http://localhost:5187/");
  await p.waitForSelector("[data-state=ready]", { timeout: 6500 });
  await p.evaluate(async () => {
    const { hotel } = await import("/src/hotel.ts"),
      { Stage } = await import("/src/stage.ts"),
      { EncounterRun } = await import("/src/engine.ts");
    const c = document.createElement("canvas");
    c.style.cssText =
      "position:absolute;z-index:50;inset:0;width:100%;height:100%;image-rendering:pixelated";
    document.body.append(c);
    const s = new Stage(c, hotel);
    await s.load();
    window.draw = ([name, at, room, down, death]) => {
      const run = new EncounterRun(
        hotel.encounters.find((e) => e.name === name),
        1,
        1,
        0,
        room,
      );
      if (down) run.tap(at - 0.22);
      run.seek(at);
      s.draw(run, at, death);
    };
  });
  const checks = [
    ...[4.51, 4.72, 4.94, 5.06, 5.22, 5.46].map((t) => [
      "Ground - Blind Spot",
      t,
      23,
      t === 5.46,
    ]),
    ...[4.45, 4.65, 4.81, 4.97, 5.18, 5.43].map((t) => [
      "Ground - Late Arrival",
      t,
      17,
      t === 5.43,
    ]),
    ["Penthouse - False Alarm", 5.48, 0],
    ["Staff - Impostor", 4.72, 9],
    ["Suites - Return", 5.41, 3],
    ["Service - Last Dance", 4.72, 13],
    ["Ground - Ceiling Guest", 5.75, 4, false, 0.28],
    ["Guests - Impostor", 6.2, 15, false, 0.33],
  ];
  const items = [];
  for (const [i, item] of checks.entries()) {
    await p.evaluate((x) => window.draw(x), item);
    const input = await sharp(await p.screenshot())
      .resize(173)
      .png()
      .toBuffer();
    items.push({ input, left: (i % 6) * 173, top: Math.floor(i / 6) * 338 });
  }
  await sharp({
    create: { width: 1038, height: 1014, channels: 3, background: "black" },
  })
    .composite(items)
    .png()
    .toFile("captures/review.png");
} finally {
  await b.close();
}
