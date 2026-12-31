import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("captures", { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 440, height: 540 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await p.goto("http://127.0.0.1:5187/");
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
    window.draw = ([name, at, down, death]) => {
      const run = new EncounterRun(
        hotel.encounters.find((e) => e.name === name),
      );
      if (down) run.input(0, true);
      run.seek(at);
      s.draw(run, at, death);
    };
  });
  const checks = [
    ["All Night Long", 3.6],
    ["Sweethearts", 4.1],
    ["False Alarm", 5.5],
    ["The Long Way", 5.25],
    ["Lamp Service", 4.8, true],
    ["Honeymoon", 5.45],
    ["Coat Check", 4.94],
    ["Clean Towels", 5.45],
    ["Room Service", 6, false, 0.35],
    ["Honeymoon", 6, false, 0.65],
    ["Lamp Service", 5, false, 0.52],
    ["Coat Check", 6, false, 0.65],
  ];
  const items = [];
  for (const [i, item] of checks.entries()) {
    await p.evaluate((x) => window.draw(x), item);
    const input = await sharp(await p.screenshot())
      .resize(248)
      .png()
      .toBuffer();
    items.push({ input, left: (i % 4) * 248, top: Math.floor(i / 4) * 305 });
  }
  await sharp({
    create: { width: 992, height: 916, channels: 3, background: "black" },
  })
    .composite(items)
    .png()
    .toFile("captures/review.png");
} finally {
  await b.close();
}
