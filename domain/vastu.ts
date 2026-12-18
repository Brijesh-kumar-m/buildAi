import {
  box,
  directions,
  fmt,
  minimum,
  prayerChecks,
  review,
  type Brief,
  type Building,
  type Room,
  type Rect,
} from "./plan";

// Match PlanDrawing's compass. On the sheet the road is at the bottom.
export function prayerDirection(b: Brief, r: Rect) {
  if (b.road === "Unspecified") return;
  const site = box(b);
  const x = r.x + r.w / 2 - site.x - site.w / 2,
    y = r.y + r.h / 2 - site.y - site.h / 2;
  if (Math.hypot(x, y) < 0.01) return;
  const bearing =
    (directions.indexOf(b.road) - 1) * 45 + (Math.atan2(-x, y) * 180) / Math.PI;
  return directions[1 + ((Math.round(bearing / 45) + 8) % 8)];
}

// Only change freshly generated rooms. Try a different small room or take
// a strip along a larger room. Each option must retain windows and access.
export function placePrayerRoom(model: Building): Building | undefined {
  if (!model.brief.pooja) return review(model).length ? undefined : model;
  const ground = model.floors[0];
  const original = ground.find((r) => r.type === "Pooja");
  if (!original) return;
  let best: Building | undefined;
  let bestCost = Infinity;
  function consider(rows: Room[], cost: number) {
    const trial = { ...model, floors: [rows, ...model.floors.slice(1)] };
    const check = prayerChecks(trial)[0];
    if (!check || check.near || check.stacked) return;
    const r = check.room;
    const dir = prayerDirection(model.brief, r);
    if (dir)
      cost +=
        dir === "North East" ? 0 : dir === "East" || dir === "North" ? 14 : 32;
    cost +=
      Math.abs(r.w * r.h - 28) * 0.11 +
      Math.max(0, Math.max(r.w / r.h, r.h / r.w) - 2) * 3;
    if (check.gap !== undefined) cost -= Math.min(check.gap, 16) * 0.32;
    if (cost >= bestCost || review(trial).length) return;
    best = trial;
    bestCost = cost;
  }
  consider(ground, 0);
  const base = ground.map((r): Room =>
    r === original ? { ...r, type: r.h >= 4 ? "Store" : "Utility" } : r,
  );
  for (const r of base) {
    if (r.id === original.id) continue;
    if (
      (r.type === "Utility" || r.type === "Store") &&
      r.w >= 3.5 &&
      r.h >= 3.5
    ) {
      consider(
        base.map((v) => (v === r ? { ...v, type: "Pooja" } : v)),
        1,
      );
    }
    if (
      !["Living", "Dining", "Study", "Bedroom", "Store", "Utility"].includes(
        r.type,
      )
    )
      continue;
    for (const axis of ["x", "y"] as const) {
      const size = axis === "x" ? "w" : "h";
      const cross = axis === "x" ? r.h : r.w;
      const spare = fmt(r[size] - minimum[r.type][axis === "x" ? 0 : 1]);
      if (spare < 3.5 || cross < 3.5 || cross > 15) continue;
      const extent = Math.min(
        spare,
        cross >= 11 ? 5 : Math.max(4, Math.round((cross / 2.4) * 4) / 4),
      );
      for (const far of [false, true]) {
        const rem = fmt(r[size] - extent);
        const piece = {
          ...original,
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
          [axis]: fmt(r[axis] + (far ? rem : 0)),
          [size]: extent,
        };
        const smaller = {
          ...r,
          [axis]: fmt(r[axis] + (far ? 0 : extent)),
          [size]: rem,
        };
        const updated = base.map((v) => (v === r ? smaller : v));
        if (cross <= 11 || r.type !== "Living" || axis !== "x")
          consider(
            [...updated, { ...piece, id: "L0Pooja" }],
            4 + (extent / r[size]) * 5,
          );
        // A short entry passage alongside the living room can feed both
        // the prayer room and dining area without blocking the main window.
        if (r.type === "Living" && axis === "x" && cross >= 9) {
          const h = Math.min(5, cross - 4);
          const rest = fmt(cross - h);
          for (const front of [true, false]) {
            consider(
              [
                ...updated,
                {
                  ...piece,
                  id: "L0Pooja",
                  h,
                  y: fmt(piece.y + (front ? rest : 0)),
                },
                {
                  type: "Passage",
                  flow: r.flow,
                  name: "",
                  id: "L0Entry",
                  x: piece.x,
                  w: piece.w,
                  y: fmt(piece.y + (front ? 0 : h)),
                  h: rest,
                },
              ],
              7 + rest * 0.2,
            );
          }
        }
      }
    }
  }
  return best;
}
