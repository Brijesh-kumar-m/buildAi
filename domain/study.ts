import { of, line, sum, type Project } from "./model";
import { openings, review, type Building } from "./plan";
import { analyse, quality, type Learning } from "./choices";
import { takeoff } from "./scope";
import { stairFrame } from "./stair";
import { wallParts } from "./walls";

export function study(p: Project, m: Building, learning?: Learning) {
  const rates = of(p, "design")[0]?.prices ?? [];
  const items = takeoff(m).map((t) => {
    const rate =
      rates.find((x) => x.code === t.code)?.rate ??
      of(p, "boq").find(
        (x) => [t.en, t.hi].includes(x.name) && x.unit === t.unit,
      )?.rate;
    return { ...t, rate: rate ?? t.rate, local: rate !== undefined };
  });
  const cost = sum(items, line),
    gap = p.budget ? cost - p.budget : 0;
  let lit = 0,
    total = 0,
    air = 0;
  for (const [i, f] of m.floors.entries()) {
    const graph = openings(m.brief, f, i).result;
    for (const room of f.filter((r) =>
      ["Bedroom", "Living", "Lounge", "Study", "Kitchen"].includes(r.type),
    )) {
      total++;
      const a = graph.get(room.id);
      if (!a?.window) continue;
      lit++;
      const next = a.door?.to && graph.get(a.door.to);
      if (next && next.window && next.window.side !== a.window.side) air++;
    }
  }
  const metrics = analyse(m);
  const score =
    quality(metrics, "balanced", learning) +
    ((lit + air) * 0.2) / Math.max(total, 1) -
    metrics.corridor / Math.max(metrics.inside, 1) -
    (Math.max(gap, 0) / Math.max(1, p.budget)) * 2 -
    review(m).length * 10;
  return { score, items, cost, gap, lit, air, total };
}
export function canWalk(m: Building, f: number, x: number, z: number, walls=wallParts(m,f)) {
  return (
    m.floors[f].some((r) => {
      if (x < r.x || x > r.x + r.w || z < r.y || z > r.y + r.h) return false;
      if (r.type !== "Stairs" || !r.landing) return true;
      const frame = stairFrame(r);
      return z >= frame.z + frame.d + 0.12;
    }) &&
    !walls.some((w) => {
      if (w.kind === "door" && !w.outside) return false;
      const a = Math.abs(w.x - x),
        b = Math.abs(w.z - z);
      return (
        (w.alongX ? b : a) < 0.36 && (w.alongX ? a : b) < w.length / 2 + 0.24
      );
    })
  );
}
