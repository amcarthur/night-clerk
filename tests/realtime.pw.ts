import { test, expect } from "@playwright/test";
import { hotel } from "../src/hotel";
import { length, schedule } from "../src/engine";
test("wall-clock mobile campaign", async ({ browser }) => {
  test.skip(!process.env.REAL_TIME, "Opt in to a full real-time session");
  test.setTimeout(140000);
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const seed = 82,
    taps: number[] = [];
  let t = 0;
  for (const { e, speed, gap } of schedule(hotel, seed)) {
    for (const a of e.actors) {
      if (!a.danger) continue;
      const next = e.actors.find(
        (b) => b !== a && b.duration + b.start > a.start + a.duration,
      );
      taps.push(
        (t +
          (a.start + a.duration) / speed -
          (next?.danger ? 0.232 : next?.duration ? 0.585 : 0.46)) *
          1000,
      );
    }
    t += length(e) / speed + gap;
  }
  await page.goto("./?seed=" + seed);
  await page.waitForSelector("[data-state=ready]");
  const stats = await page.evaluate(
    async ({ t, taps }) => {
      function press() {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, code: "Space" }),
        );
      }
      const start = performance.now(),
        frames: number[] = [];
      let last = start;
      press();
      for (const ms of taps) setTimeout(press, ms);
      await new Promise<void>((resolve) => {
        function frame() {
          const now = performance.now();
          frames.push(now - last);
          last = now;
          if (
            now - start > (t + 0.5) * 1000 ||
            document.querySelector("[data-state=end]")
          )
            resolve();
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      const gl = document.querySelector("canvas")!.getContext("webgl2")!;
      const renderer = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        renderer: renderer
          ? gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL)
          : "unknown",
        seconds: (last - start) / 1000,
        fps: (frames.length * 1000) / (last - start),
        p95: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
        kb:
          performance
            .getEntriesByType("resource")
            .reduce(
              (v, e) => v + (e as PerformanceResourceTiming).transferSize,
              0,
            ) / 1024,
      };
    },
    { t, taps },
  );
  console.log(stats);
  await expect(page.locator("h2")).toHaveText("All accounted for");
  await page.close();
});
