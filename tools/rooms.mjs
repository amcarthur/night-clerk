import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";
import { readFileSync } from "node:fs";
const hd = process.argv.includes("--detail");
const outDir = hd ? "public/detail/" : "public/";
mkdirSync(outDir, { recursive: true });
const used = new Set(
  [
    ...readFileSync("src/hotel.ts", "utf8").matchAll(/\[\s*(\d+),\s*"[A-Z]/g),
  ].map((m) => Number(m[1])),
);
for (let i = 0; i < 11; i++) {
  const file = "art/floors" + i + ".png";
  if (!existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  for (let j = 0; j < 4; j++) {
    if (!used.has(i * 4 + j)) continue;
    const w = width >> 1,
      h = height >> 1;
    await sharp(file)
      .extract({
        left: (j % 2) * w + 4,
        top: (j >> 1) * h + 4,
        width: w - 8,
        height: h - 8,
      })
      .resize(hd ? 832 : 480, hd ? 468 : 270)
      .webp({ quality: hd ? 87 : 91 })
      .toFile(outDir + "landing" + (i * 4 + j) + ".webp");
  }
}
for (const key of ["cabin", "liftgate"]) {
  const { data, info } = await sharp("art/" + key + ".png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const x = ((i / 4) % info.width) / info.width,
      y = Math.floor(i / 4 / info.width) / info.height;
    if (
      key === "cabin"
        ? x > 0.256 && x < 0.744 && y > 0.13 && y < 0.908 && data[i] < 18
        : data[i] < 23 && data[i + 1] < 21
    )
      data[i + 3] = 0;
  }
  await sharp(data, { raw: info })
    .resize(key === "cabin" ? (hd ? 1672 : 740) : hd ? 800 : 398)
    .webp({ quality: hd ? 91 : 94 })
    .toFile(outDir + key + ".webp");
}
// The reaching animation shares a fixed wrist pivot, independent of the finger spread.
const cuts = [0, 536, 1056, 1660, 2172],
  wrists = [257, 797, 1351, 1880];
const hands = await Promise.all(
  wrists.map(async (x, i) => ({
    input: await sharp("art/reach.png")
      .extract({
        left: cuts[i],
        top: 0,
        width: cuts[i + 1] - cuts[i],
        height: 724,
      })
      .png()
      .toBuffer(),
    top: 0,
    left: 724 * i + 362 - x + cuts[i],
  })),
);
const sheet = await sharp({
  create: { width: 2896, height: 724, channels: 4, background: "#0000" },
})
  .composite(hands)
  .png()
  .toBuffer();
await sharp(sheet)
  .resize(hd ? 1152 : 576)
  .webp({ quality: 93, alphaQuality: 97 })
  .toFile(outDir + "reach.webp");
