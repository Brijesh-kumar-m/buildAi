import type { Building, Room } from "./plan";
import { levelHeight } from "./walls";

export function stairPair(m: Building, from: number, to: number) {
  const stairs = (f: number) =>
    m.floors[f]?.filter((r) => r.type === "Stairs") ?? [];
  const a = stairs(from),
    b = stairs(to);
  if (
    Math.abs(from - to) !== 1 ||
    a.length !== 1 ||
    b.length !== 1 ||
    a[0].h < 8 ||
    a[0].w < 5
  )
    return;
  if ((["x", "y", "w", "h"] as const).some((k) => a[0][k] !== b[0][k])) return;
  return { start: a[0], end: b[0] };
}
export function stairFrame(r: Room) {
  const w = r.w - 0.76,
    d = r.h - 0.68 - 1.8,
    x = r.x + 0.38,
    z = r.y + 0.34;
  return { w, d, x, z, run: (d - 2.45) / 9, riser: levelHeight / 18 };
}
// 9 steps, 4 beats around the half landing, then 9 steps.
export function stairPose(r: Room, fraction: number, down = false) {
  const { w, d, x, z, run, riser } = stairFrame(r);
  const t = Math.max(0, Math.min(1, down ? 1 - fraction : fraction)) * 24;
  const u = Math.max(0, Math.min(1, (t - 10) / 4));
  const turn = u * u * (3 - 2 * u);
  const along =
    t <= 10 ? Math.max(0, t - 1) : t >= 14 ? Math.max(0, 23 - t) : 9;
  const steps =
    t <= 10 ? Math.max(0, t - 1) : t >= 14 ? 9 + Math.min(9, t - 14) : 9;
  const px = x + w * (0.25 + 0.5 * turn);
  const pz =
    z +
    d -
    along * run +
    Math.max(0, 1 - t, t - 23) * 0.95 -
    Math.sin(Math.PI * u) * 1.35;
  const height = steps * riser + 0.035 * Math.sin(2 * Math.PI * steps);
  // Look toward the landing before the feet reach the end of the flight.
  const look = Math.max(0, Math.min(1, (fraction - 0.29) / 0.32));
  const heading = look * look * (3 - 2 * look);
  const tilt = down ? 0.88 : 0.48;
  const glance = Math.sin(Math.PI * look);
  // Turn across the final landing before the front wall fills the view.
  const finalTurn = Math.max(0, Math.min(1, (fraction - 0.89) / 0.11));
  const ease = finalTurn * finalTurn * (3 - 2 * finalTurn);
  return {
    x: px,
    z: pz,
    height,
    yaw: (down ? 1 : -1) * (Math.PI * heading + (Math.PI - 1.2) * ease),
    pitch: -(tilt + (0.94 - tilt) * glance) * (1 - ease) - 0.2 * ease,
  };
}
