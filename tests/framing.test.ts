import { expect, it } from "vitest";
import { descent, framing, landingHeight } from "../src/framing";
it("preserves the same scale on both axes and a 16:9 landing", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [844, 390],
    [1440, 900],
  ]) {
    const frame = framing(w / h);
    expect(frame.span / w).toBeCloseTo(frame.height / h, 9);
    expect(frame.roomWidth / landingHeight).toBeCloseTo(16 / 9);
    expect(frame.aperture).toBeLessThan(frame.roomWidth);
    expect(frame.aperture).toBeLessThan(1.12);
  }
});
it("keeps the shaft flush against both moving floors", () => {
  for (const reduced of [false, true]) {
    let last = 0;
    for (let i = 0; i <= 120; i++) {
      const { rise, shaftY, nextY } = descent(i / 120, 1.12, reduced);
      expect(rise).toBeGreaterThanOrEqual(last);
      expect(0.52 - rise + landingHeight / 2).toBeCloseTo(shaftY - 0.56);
      expect(nextY - landingHeight / 2).toBeCloseTo(shaftY + 0.56);
      last = rise;
    }
    expect(descent(0, 1.12, reduced).rise).toBe(0);
    expect(descent(0.5, 1.12, reduced).shaftY).toBeCloseTo(0.52);
    expect(descent(1, 1.12, reduced).nextY).toBeCloseTo(0.52);
  }
});
