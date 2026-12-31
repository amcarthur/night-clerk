import { clamp } from "./engine";

export const landingHeight = 0.789;
const nativeWidth = 16 / 9;
export const nativeDoor = nativeWidth * 0.488;

// Keep the world isotropic. A tall phone reveals more of the lift above
// and below the opening. Only the unpainted space between jambs changes.
export function framing(aspect: number) {
  const span = Math.max(0.68, aspect);
  const height = span / aspect;
  const aperture = Math.min(span * 0.91, 1.07);
  return {
    span,
    height,
    aperture,
    cabin: nativeWidth + aperture - nativeDoor,
    roomWidth: landingHeight * nativeWidth,
  };
}

// Offset the entire stack of landing, shaft wall and next landing together.
// Accelerate for the first fifth and coast before braking at the next sill.
export function descent(t: number, shaftHeight: number, reduced: boolean) {
  const a = 0.2;
  const distance = landingHeight + shaftHeight;
  const ramp = (x: number) => (x * x) / (2 * a * (1 - a));
  const progress = reduced
    ? t < 0.32
      ? 0
      : t < 0.68
        ? 0.5
        : 1
    : t < a
      ? ramp(t)
      : t > 1 - a
        ? 1 - ramp(1 - t)
        : (t - a * 0.5) / (1 - a);
  const rise = clamp(progress) * distance;
  return {
    rise,
    shaftY: 0.52 + distance * 0.5 - rise,
    nextY: 0.52 + distance - rise,
  };
}
