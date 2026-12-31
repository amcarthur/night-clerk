import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("captures", { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log(e));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto("http://127.0.0.1:5187/?seed=17");
  await p.waitForTimeout(1200);
  console.log(await p.locator("body").innerText());
  const shot = (name) => p.screenshot({ path: "captures/" + name + ".png" });
  await shot("wide");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await shot("phone");
  await p.locator("#bell").click({ timeout: 3000 });
  const frames = [];
  const start = Date.now();
  for (const ms of [1000, 2600, 3900, 4750, 5400, 5650, 5900, 6150]) {
    await p.waitForTimeout(Math.max(1, start + ms - Date.now()));
    const input = await sharp(await p.screenshot())
      .resize(215)
      .png()
      .toBuffer();
    frames.push({
      input,
      left: (frames.length % 4) * 215,
      top: Math.floor(frames.length / 4) * 465,
    });
  }
  await sharp({
    create: { width: 860, height: 932, channels: 3, background: "black" },
  })
    .composite(frames)
    .png()
    .toFile("captures/cycle.png");
} finally {
  await b.close();
}
