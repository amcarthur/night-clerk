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
await sharp("art/shaft.png")
  .resize(hd ? 896 : 512)
  .webp({ quality: 88 })
  .toFile(outDir + "shaft.webp");
if (!hd)
  await sharp("art/fascia.png")
    .resize(864)
    .webp({ quality: 91 })
    .toFile(outDir + "fascia.webp");
