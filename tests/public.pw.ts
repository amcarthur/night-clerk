import { test, expect, type Page } from "@playwright/test";
import { schedule, length, tapWindow } from "../src/engine";
import { hotel } from "../src/hotel";
async function ready(p: Page, seed = 26) {
  await p.goto("./?seed=" + seed);
  await expect(p.locator("#game")).toHaveAttribute("data-state", "ready", {
    timeout: 10000,
  });
}
test("start, sound, gate cycle and keyboard repeat", async ({ page }) => {
  await page.clock.install();
  await ready(page);
  await page.locator("#sound").click();
  await expect(page.locator("#sound")).toHaveClass(/muted/);
  await page.reload();
  await expect(page.locator("#sound")).toHaveClass(/muted/);
  await page.locator("#bell").click();
  await page.keyboard.down("Space");
  await expect(page.locator("#label")).toHaveText("Locked");
  await page.keyboard.down("Space");
  await page.clock.fastForward(2200);
  await expect(page.locator("#label")).toHaveText("Locked");
  await page.keyboard.up("Space");
});
test("missing asset yields a retry", async ({ page }) => {
  await page.route("**/liftgate.webp", (r) => r.abort());
  await page.goto("./");
  await expect(page.locator("#failure")).toContainText("liftgate");
  await page.unroute("**/liftgate.webp");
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
  await p.clock.install();
  const seed = Array.from({ length: 50 }, (_, i) => i).find((i) =>
    schedule(hotel, i)[0].e.actors.every((a) => a.danger),
  )!;
  await ready(p, seed);
  await p.tap("#bell");
  await p.tap("#bell");
  await expect(p.locator("#label")).toHaveText("Locked");
  const first = schedule(hotel, seed)[0],
    impact = length(first.e) / first.speed;
  await p.clock.fastForward(Math.round(impact * 1000));
  await expect(p.locator("#label")).toHaveText("Locked");
  await expect(p.locator("#tip")).toHaveText("Held back");
  await p.clock.fastForward(Math.round(first.gap * 1000 + 500));
  await expect(p.locator("#label")).toHaveText("Close");
  await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await p.clock.fastForward(15000);
  await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await expect(p.locator("#label")).toHaveText("Resume");
  await p.tap("#bell");
  await expect(p.locator("#label")).toHaveText("Close");
  await expect(p.locator("#clock")).toHaveText("Floor 24");
  // A touch can leave :hover on the button until the next interaction.
  await expect(p.locator("#label")).toHaveCSS(
    "background-image",
    /rgb\(245, 231, 196\)/,
  );
  for (const [width, height] of [
    [320, 568],
    [412, 915],
    [844, 390],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    await expect
      .poll(() =>
        p
          .locator("#scene")
          .evaluate((node: HTMLCanvasElement) =>
            Math.abs(
              node.width / node.height - node.clientWidth / node.clientHeight,
            ),
          ),
      )
      .toBeLessThan(0.003);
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
    saved += e.actors.filter((a) => !a.danger).length;
    const window = tapWindow({ ...e, speed });
    if (window) {
      await advance(at + (window.start + window.end) / 2 / speed);
      await page.keyboard.press("Space");
    }
    at += length(e) / speed + gap;
    await advance(at + 0.02);
  }
  await expect(page.locator("h2")).toHaveText("All accounted for");
  await expect(page.locator("#endless")).toBeVisible();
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
  await expect(page.locator("#label")).toHaveText("Close");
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
  await expect(page.locator("#label")).toHaveText("Locked");
});
test("desktop uses detailed plates and falls back to the compact plate", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/detail/cabin.webp", (r) => r.abort());
  const fallback = page.waitForResponse(
    (r) =>
      r.url().endsWith("/cabin.webp") &&
      !r.url().includes("/detail/") &&
      r.ok(),
  );
  const sprite = page.waitForResponse(
    (r) => r.url().endsWith("/detail/porterrun.webp") && r.ok(),
  );
  await ready(page, 82);
  await Promise.all([sprite, fallback]);
  await expect(page.locator("#scene")).toHaveAttribute("height", "900");
});

test("mobile return reconnects the sound output without triggering the gate", async ({
  browser,
}) => {
  const p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  await p.addInitScript(() => {
    if (!window.AudioContext) return;
    const outputs: AnalyserNode[] = [];
    const original = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = original.call(this);
      const meter = this.createAnalyser();
      node.connect(meter);
      outputs.push(meter);
      return node;
    };
    Object.assign(window, {
      output: () => {
        const meter = outputs.at(-1);
        const data = new Float32Array(2048);
        meter?.getFloatTimeDomainData(data);
        return {
          contexts: outputs.length,
          state: meter?.context.state,
          first: outputs[0]?.context.state,
          audible: data.some((v) => Math.abs(v) > 0.00001),
        };
      },
    });
  });
  const output = () =>
    p.evaluate(() =>
      (
        window as Window &
          typeof globalThis & {
            output: () => {
              contexts: number;
              state: string;
              first: string;
              audible: boolean;
            };
          }
      ).output(),
    );
  await p.clock.install();
  await ready(p, 82);
  test.skip(
    !(await p.evaluate(() => !!window.AudioContext)),
    "Browser has no Web Audio API",
  );
  await p.tap("#bell");
  await expect.poll(output).toMatchObject({ contexts: 1, audible: true });
  await p.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
  });
  await p.clock.fastForward(30000);
  await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await expect(p.locator("#label")).toHaveText("Resume");
  await p.clock.fastForward(8000);
  await p.tap("#bell");
  await expect(p.locator("#label")).toHaveText("Close");
  await expect.poll(output).toMatchObject({
    contexts: 2,
    first: "closed",
    state: "running",
    audible: true,
  });
  await expect(p.locator("#clock")).toHaveText("Floor 25");
  await p.tap("#sound");
  await p.evaluate(() => {
    let hidden = true;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.tap("#bell");
  await expect(p.locator("#sound")).toHaveClass(/muted/);
  await expect.poll(output).toMatchObject({ contexts: 3, audible: false });
  await p.tap("#sound");
  await expect.poll(output).toMatchObject({ contexts: 3, audible: true });
  await p.tap("#bell");
  await expect(p.locator("#label")).toHaveText("Locked");
  await p.close();
});
