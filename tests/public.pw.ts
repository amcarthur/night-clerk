import { test, expect, type Page } from "@playwright/test";
import { schedule, length } from "../src/engine";
import { hotel } from "../src/hotel";
async function ready(p: Page, seed = 26) {
  await p.goto("./?seed=" + seed);
  await expect(p.locator("#game")).toHaveAttribute("data-state", "ready", {
    timeout: 10000,
  });
}
test("start, sound, gate cycle and keyboard repeat", async ({ page }) => {
  await ready(page);
  await page.locator("#sound").click();
  await expect(page.locator("#sound")).toHaveClass(/muted/);
  await page.reload();
  await expect(page.locator("#sound")).toHaveClass(/muted/);
  await page.locator("#bell").click();
  await page.keyboard.down("Space");
  await expect(page.locator("#label")).toHaveText("Gate shut");
  await page.keyboard.down("Space");
  await expect(page.locator("#label")).toHaveText("Tap to close");
  await page.keyboard.up("Space");
});
test("missing asset yields a retry", async ({ page }) => {
  await page.route("**/grille.webp", (r) => r.abort());
  await page.goto("./");
  await expect(page.locator("#failure")).toContainText("grille");
  await page.unroute("**/grille.webp");
  await page.getByText("Try again").click();
  await expect(page.locator("#game")).toHaveAttribute("data-state", "ready");
});
test("WebGL unavailable", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: () => null,
    }),
  );
  await page.goto("./");
  await expect(page.locator("#failure")).toContainText("WebGL 2");
});
test("mobile tap, rotate and touch release", async ({ browser }) => {
  const p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 740 },
  });
  await ready(p);
  await p.tap("#bell");
  await p.tap("#bell");
  await expect(p.locator("#label")).toHaveText("Gate shut");
  await expect(p.locator("#label")).toHaveText("Tap to close");
  for (const [width, height] of [
    [320, 568],
    [412, 915],
    [844, 390],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    const rect = await p.locator("#bell").boundingBox();
    expect(rect!.y + rect!.height).toBeLessThanOrEqual(height);
    expect(rect!.x).toBeGreaterThan(0);
  }
  await p.close();
});
test("full perfect shift, recorded replay and new shift", async ({ page }) => {
  const seed = 82;
  const before = new Date("2026-10-31T00:00:00Z");
  await page.clock.install({ time: before });
  await ready(page, seed);
  await page.clock.pauseAt(new Date(+before + 60000));
  await page.keyboard.press("Space");
  const plan = schedule(hotel, seed);
  let now = 0,
    at = 0,
    saved = 0;
  async function advance(t: number) {
    const ms = Math.round(t * 1000);
    await page.clock.fastForward(ms - now);
    now = ms;
  }
  for (const { e, speed, gap } of plan) {
    for (const a of e.actors) {
      if (!a.danger) {
        saved++;
        continue;
      }
      const next = e.actors.find(
        (b) => b !== a && b.duration + b.start > a.start + a.duration,
      );
      const lead = next?.danger ? 0.18 : next?.duration ? 0.585 : 0.41;
      await advance(at + (a.start + a.duration) / speed - lead);
      await page.keyboard.press("Space");
    }
    at += length(e) / speed + gap;
    await advance(at + 0.02);
  }
  await expect(page.locator("h2")).toHaveText("All accounted for");
  await expect(page.locator("#stats")).toContainText(saved + " saved");
  await page.evaluate(() => document.getElementById("again")!.click());
  for (let i = 1; i <= Math.ceil(at); i += 2)
    await page.clock.fastForward(2000);
  await page.clock.fastForward(2500);
  await expect(page.locator("h2")).toHaveText("All accounted for");
  await page.keyboard.press("Space");
  await page.clock.fastForward(100);
  await expect(page.locator("#game")).toHaveAttribute("data-state", "play");
});
test("unprotected attack, death, restart", async ({ page }) => {
  await page.clock.install();
  const seed = Array.from({ length: 100 }, (_, i) => i).find(
    (i) => schedule(hotel, i)[0].e.actors[0].danger,
  )!;
  await ready(page, seed);
  await page.locator("#bell").click();
  await page.clock.fastForward(7100);
  await expect(page.locator("#game")).toHaveAttribute("data-state", "death");
  await page.clock.fastForward(2600);
  await expect(page.locator("h2")).toHaveText("You let it in");
  await page.locator("#bell").click();
  await expect(page.locator("#game")).toHaveAttribute("data-state", "play");
});
test("replay links wait for a gesture, play taps and can be exited", async ({
  page,
}) => {
  await page.goto("./?seed=82&watch=%5B0.25%5D");
  await expect(page.locator("#label")).toHaveText("Watch replay");
  await page.keyboard.press("Space");
  await expect(page.locator("#bell")).toHaveClass(/down/);
  await expect(page.locator("#label")).toHaveText("End replay");
  await page.keyboard.press("Space");
  await expect(page.locator("#label")).toHaveText("Tap to close");
});
test("a broken or missing audio device does not block play", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", {
      value: class {
        constructor() {
          throw Error("Device unavailable");
        }
      },
    });
  });
  await ready(page);
  await page.keyboard.press("Space");
  await page.keyboard.press("Space");
  await expect(page.locator("#label")).toHaveText("Gate shut");
});
