import sharp from "sharp";
import { existsSync, mkdirSync } from "node:fs";
const hd = process.argv.includes("--detail");
const outDir = hd ? "public/detail/" : "public/";
const scale = hd ? 2 : 1;
mkdirSync(outDir, { recursive: true });
// Clean light matte pixels if the exporter baked a preview grid into the grille.
async function plate(name, width, matte = false) {
  const raw = await sharp("art/" + name + ".png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = raw;
  if (matte)
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 2] > 162 && data[i] > 160) data[i + 3] = 0;
  const file = outDir + name + ".webp";
  const out = await sharp(data, { raw: info })
    .resize(width)
    .webp({ quality: 95, alphaQuality: 96 })
    .toFile(file);
  console.log(file, out.width, out.height, out.size);
}
for (const [key, w] of Object.entries({
  vesper: 864,
  bell: 72,
  grille: 288,
  grin: 480,
  veil: 480,
  nest: 480,
  endlong: 480,
  crawlend: 480,
  endlamp: 480,
}))
  if ((!hd || w === 480) && existsSync("art/" + key + ".png"))
    await plate(key, w * scale, key === "grille");
if (existsSync("art/moth.png"))
  await sharp("art/moth.png")
    .resize(192)
    .png({ palette: true })
    .toFile("art/wing.png");
const sheets = process.argv.slice(2).filter((v) => v !== "--detail");
for (const name of sheets.length
  ? sheets
  : [
      "porter",
      "porterrun",
      "finnrun",
      "climber",
      "june",
      "ada",
      "iris",
      "otis",
      "finn",
      "long",
      "lamp",
      "nestwalk",
      "veilwalk",
    ].filter((n) => existsSync("art/" + n + ".png"))) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp("art/" + name + ".png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const cols = Array(w).fill(0);
  for (let i = 0; i < w * h; i++) if (data[4 * i + 3] > 80) cols[i % w]++;
  const cuts = [0];
  for (let j = 1; j < 4; j++) {
    const x = (j * w) / 4;
    let best = 1e6,
      c = 0;
    for (let p = Math.floor(x - w * 0.06); p <= x + w * 0.06; p++) {
      const cost = cols[p] + Math.abs(p - x) / w;
      if (cost < best) {
        best = cost;
        c = p;
      }
    }
    if (best >= 3) console.warn(name, "Check separation", j, Math.floor(best));
    cuts.push(c);
  }
  cuts.push(w);
  const layers = [];
  for (let j = 0; j < 4; j++) {
    let left = w,
      top = h,
      right = 0,
      bottom = 0;
    for (let y = 0; y < h; y++)
      for (let x = cuts[j]; x < cuts[j + 1]; x++)
        if (data[(y * w + x) * 4 + 3] > 98) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    if (right <= left) throw Error(name + " needs four solid frames");
    const { data: input, info } = await sharp(data, {
      raw: { width: w, height: h, channels: 4 },
    })
      .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
      .resize({ width: 140 * scale, height: 190 * scale, fit: "inside" })
      .modulate({ saturation: 1.28, brightness: 1.14 })
      .png()
      .toBuffer({ resolveWithObject: true });
    layers.push({
      input,
      left: 144 * scale * j + Math.floor((144 * scale - info.width) / 2),
      top: 191 * scale - info.height,
    });
  }
  // On contact, the grasp takes over at the wrist. Trim just the forward
  // hand from frame two so its fingers cannot show through the separate atlas.
  if (name === "porterrun") {
    const pose = layers[1];
    const { data, info } = await sharp(pose.input)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++) {
        const u = (2 * (x + pose.left)) / scale - 288,
          v = (2 * (y + pose.top)) / scale;
        if (
          u >= 170 &&
          v >= 146 &&
          v <= 230 &&
          v >= 146 + Math.max(0, u - 223) * 0.61 &&
          (v < 190 || u > 195)
        )
          data[(y * info.width + x) * 4 + 3] = 0;
      }
    layers.push({
      ...pose,
      left: pose.left + 432 * scale,
      input: await sharp(data, { raw: info }).png().toBuffer(),
    });
  }
  const { data: buf, info } = await sharp({
    create: {
      width: 144 * layers.length * scale,
      height: 192 * scale,
      channels: 4,
      background: "#0000",
    },
  })
    .composite(layers)
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (!hd)
    for (let i = 0; i < buf.length; i += 4) {
      buf[i + 3] = buf[i + 3] < 110 ? 0 : 255;
      for (let k = 0; k < 3; k++)
        buf[i + k] = Math.min(255, Math.round(buf[i + k] / 10) * 10);
    }
  await sharp(buf, { raw: info })
    .webp(hd ? { quality: 92, alphaQuality: 92 } : { lossless: true })
    .toFile(outDir + name + ".webp");
  console.log(name, cuts);
}
