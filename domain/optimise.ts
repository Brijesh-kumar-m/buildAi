import {
  type Building,
  area,
  fmt,
  geometry,
  review,
  buildingSchema,
  exterior,
  endX,
  endY,
} from "./plan";
import { type Learning, type Focus, analyse, quality } from "./choices";
import { reflowWall } from "./edit";

// Bounded neighbourhood search. Move shared internal walls, never the site
// boundary, outdoor spaces or stairwell. Keep every room on its original floor.
export function optimise(seed: Building, focus: Focus, learning?: Learning) {
  const before = analyse(seed);
  const original = { model: seed, metrics: before };
  const seen = new Set([JSON.stringify(seed.floors)]);
  const value = (m: Building, stats: ReturnType<typeof analyse>) => {
    const rooms = m.floors.flat();
    const slender = rooms.reduce(
      (n, r) =>
        n +
        (!["Bedroom", "Living", "Kitchen"].includes(r.type)
          ? 0
          : Math.max(0, Math.max(r.w / r.h, r.h / r.w) - 1.55)),
      0,
    );
    const family = rooms.reduce(
      (n, r) =>
        n +
        (r.type === "Living"
          ? Math.min(180, r.w * r.h)
          : r.type === "Kitchen"
            ? Math.min(90, r.w * r.h)
            : 0),
      0,
    );
    return quality(stats, focus, learning) - 0.16 * slender + family * 0.001;
  };
  let best = original,
    score = value(seed, before);
  if (!before.issues && !geometry(seed)) {
    for (const step of [1, 0.5]) {
      const m = best.model;
      const start = score;
      outer: for (const [f, rooms] of m.floors.entries()) {
        for (const r of rooms) {
          if (exterior(r.type) || r.type === "Stairs") continue;
          for (const side of ["right", "bottom"] as const) {
            if (
              !rooms.some((o) =>
                side === "right"
                  ? endX(r) === o.x &&
                    Math.min(endY(r), endY(o)) > Math.max(r.y, o.y)
                  : endY(r) === o.y &&
                    Math.min(endX(r), endX(o)) > Math.max(r.x, o.x),
              )
            )
              continue;
            for (const sign of [-1, 1]) {
              if (seen.size >= 201) break outer;
              const next = reflowWall(m, f, r.id, side, sign * step);
              const key = JSON.stringify(next.floors);
              if (seen.has(key)) continue;
              seen.add(key);
              if (
                geometry(next) ||
                next.floors.some(
                  (list, i) =>
                    area(list) !== area(seed.floors[i]) ||
                    list.some((x, j) => {
                      const old = seed.floors[i][j];
                      if (exterior(x.type) || x.type === "Stairs")
                        return (
                          x.x !== old.x ||
                          x.y !== old.y ||
                          x.w !== old.w ||
                          x.h !== old.h
                        );
                      return x.w * x.h < old.w * old.h * 0.83;
                    }),
                ) ||
                review(next).length ||
                !buildingSchema.safeParse(next).success
              )
                continue;
              const metrics = analyse(next);
              const trial = value(next, metrics);
              if (trial > score + 0.0001) {
                best = { model: next, metrics };
                score = trial;
              }
            }
          }
        }
      }
      if (start === score && seen.size >= 201) break;
    }
  }
  const changes = best.model.floors.flatMap((list, i) =>
    list.flatMap((r, j) => {
      const old = seed.floors[i][j];
      const delta = fmt(r.w * r.h - old.w * old.h);
      return delta ? [{ floor: i, type: r.type, delta }] : [];
    }),
  );
  return { ...best, before, changes, tried: seen.size - 1 };
}
