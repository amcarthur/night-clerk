import { clamp, type pose } from "./engine";
import type { Actor, Theme } from "./content";
type Door = NonNullable<Theme["landings"][number]["portal"]>;
export function doorway(portal: Door, width: number) {
  return {
    x: (portal.x - 0.5) * width,
    sill: 0.1255 + 0.789 * portal.y,
    width: portal.width * width,
    height: portal.height * 0.789,
  };
}
// The character walks behind a jamb, crosses the sill and turns into their lane.
// Once clear, return to the actor's authored depth so the final rush stays intact.
export function approach(
  a: Actor,
  p: ReturnType<typeof pose>,
  door: ReturnType<typeof doorway>,
  flip: number,
  threshold: number,
) {
  const cross = 0.23,
    inside = clamp(p.progress / cross);
  const z = 1 / (1 + (a.distance - 1) * (1 - cross));
  const doorDepth = clamp((door.height * 0.8) / 0.685, 0.14, 0.3);
  const d = clamp((p.depth - z) / (Math.max(0.52, z + 0.001) - z));
  const depth =
    p.progress < cross
      ? doorDepth * (0.62 + 0.38 * inside)
      : p.depth + (doorDepth - z) * (1 - d);
  const progress = clamp((depth - doorDepth) / (1 - doorDepth));
  const foot =
    door.sill -
    0.15 * door.height * (1 - inside) +
    (threshold - door.sill) * progress;
  const lane = clamp((p.progress - cross) / 0.27);
  const dir = (Math.sign(a.path[0].x) || 1) * flip;
  const offset = door.width * 0.62 + 0.11 * doorDepth;
  const x =
    door.x * (1 - lane) +
    dir * offset * (1 - inside) ** 1.4 +
    p.x * depth * flip * (lane + (1 - lane) * inside * 0.29);
  const light = clamp((p.progress - 0.04) / 0.4);
  return {
    x,
    depth,
    foot,
    light: 0.045 + 0.955 * light * light * (3 - 2 * light),
    opening: inside,
  };
}
